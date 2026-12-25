import { randomUUID } from 'node:crypto'

export const name = 'dsh-auto-continue-after-failure'
export const inject = ['agents', 'connection', 'configEditor']

const TRANSIENT_CODES = new Set(['TIMEOUT', 'TRANSPORT', 'SERVER', 'RATE_LIMIT', 'EMPTY_RESPONSE'])
const PROGRESS_EVENTS = new Set(['assistant/message', 'tool/call', 'tool/result'])

export const DEFAULT_OPTIONS = Object.freeze({
  enabled: true,
  message: '继续',
  initialDelayMs: 3000,
  backoffFactor: 2,
  maxDelayMs: 60000,
  maxAutoContinues: 20,
})

export function failureCode(error) {
  const pending = [error]
  const seen = new Set()
  while (pending.length > 0) {
    const current = pending.shift()
    if (current === null || typeof current !== 'object' || seen.has(current)) continue
    seen.add(current)
    if (typeof current.code === 'string') return current.code
    if (current.cause !== undefined) pending.push(current.cause)
  }
  return undefined
}

/** Diagnostic helper retained for callers that inspect whether the current turn already committed work. */
export function hasMidTaskProgress(agent) {
  const session = agent?.session
  let events
  try {
    if (typeof session?.snapshotEvents === 'function') events = session.snapshotEvents()
    else if (Array.isArray(session?.events)) events = session.events
  } catch {
    return false
  }
  if (!Array.isArray(events)) return false
  for (let index = events.length - 1; index >= 0; index--) {
    if (events[index]?.type === 'turn/start') break
    if (PROGRESS_EVENTS.has(events[index]?.type)) return true
  }
  return false
}

export function normalizeOptions(input) {
  const options = { ...DEFAULT_OPTIONS, ...(input !== null && typeof input === 'object' ? input : {}) }
  if (typeof options.enabled !== 'boolean') options.enabled = DEFAULT_OPTIONS.enabled
  if (typeof options.message !== 'string' || options.message.trim() === '') options.message = DEFAULT_OPTIONS.message
  else options.message = options.message.trim()
  for (const key of ['initialDelayMs', 'maxDelayMs']) {
    if (!Number.isFinite(options[key]) || options[key] < 100) options[key] = DEFAULT_OPTIONS[key]
  }
  if (options.maxDelayMs < options.initialDelayMs) options.maxDelayMs = options.initialDelayMs
  if (!Number.isFinite(options.backoffFactor) || options.backoffFactor < 1) options.backoffFactor = DEFAULT_OPTIONS.backoffFactor
  if (!Number.isSafeInteger(options.maxAutoContinues) || options.maxAutoContinues < 1) options.maxAutoContinues = DEFAULT_OPTIONS.maxAutoContinues
  return options
}

const MIN_DELAY_MS = 100
const MAX_DELAY_MS = 3_600_000
const MAX_MESSAGE_CHARS = 2000

/** Strict validation for user-edited settings coming from the panel. */
export function validateSettings(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) throw new Error('设置必须是一个对象')
  if (typeof input.enabled !== 'boolean') throw new Error('自动续跑开关必须是布尔值')
  if (typeof input.message !== 'string' || input.message.trim() === '') throw new Error('自动发送内容不能为空')
  const message = input.message.trim()
  if (message.length > MAX_MESSAGE_CHARS) throw new Error(`自动发送内容不能超过 ${MAX_MESSAGE_CHARS} 个字符`)
  const numeric = (key, label) => {
    if (typeof input[key] !== 'number' || !Number.isFinite(input[key])) throw new Error(`${label}必须是数字`)
    return input[key]
  }
  const initialDelayMs = numeric('initialDelayMs', '首次等待时间')
  const maxDelayMs = numeric('maxDelayMs', '最长等待时间')
  const backoffFactor = numeric('backoffFactor', '退避倍数')
  const maxAutoContinues = numeric('maxAutoContinues', '最多自动续跑次数')
  if (initialDelayMs < MIN_DELAY_MS || initialDelayMs > MAX_DELAY_MS) throw new Error(`首次等待时间必须在 ${MIN_DELAY_MS}～${MAX_DELAY_MS} 毫秒之间`)
  if (maxDelayMs < MIN_DELAY_MS || maxDelayMs > MAX_DELAY_MS) throw new Error(`最长等待时间必须在 ${MIN_DELAY_MS}～${MAX_DELAY_MS} 毫秒之间`)
  if (maxDelayMs < initialDelayMs) throw new Error('最长等待时间不能小于首次等待时间')
  if (backoffFactor < 1 || backoffFactor > 10) throw new Error('退避倍数必须在 1～10 之间')
  if (!Number.isSafeInteger(maxAutoContinues) || maxAutoContinues < 1 || maxAutoContinues > 1000) throw new Error('最多自动续跑次数必须是 1～1000 的整数')
  return {
    enabled: input.enabled,
    message,
    initialDelayMs: Math.round(initialDelayMs),
    backoffFactor,
    maxDelayMs: Math.round(maxDelayMs),
    maxAutoContinues,
  }
}

export function continuationDelay(attempt, options) {
  return Math.min(Math.round(options.initialDelayMs * options.backoffFactor ** Math.max(0, attempt - 1)), options.maxDelayMs)
}

/**
 * Host-side controller. It never invokes a model adapter or a retry hook. After
 * a failed turn becomes idle, it submits an ordinary user followup on the same
 * live Agent, which DSH turns into a fresh turn over committed history.
 */
export function createAutoContinueController(config = {}, hooks = {}) {
  const options = normalizeOptions(config)
  const logger = hooks.logger
  const timerApi = hooks.timers ?? { setTimeout, clearTimeout }
  const randomId = hooks.randomId ?? randomUUID
  const states = new Map()
  let disposed = false

  function stateOf(agent) {
    let state = states.get(agent)
    if (state === undefined) {
      state = { attempts: 0, awaitingAutoFailure: false, timer: null, armed: false, token: null }
      states.set(agent, state)
    }
    return state
  }

  function cancelTimer(state) {
    if (state.timer !== null) timerApi.clearTimeout(state.timer)
    state.timer = null
    state.armed = false
    state.token = null
  }

  function reset(agent) {
    const state = states.get(agent)
    if (state === undefined) return
    cancelTimer(state)
    state.attempts = 0
    state.awaitingAutoFailure = false
  }

  function schedule(agent) {
    const state = stateOf(agent)
    if (disposed || state.timer !== null) return
    if (state.attempts >= options.maxAutoContinues) {
      logger?.warn?.('auto-continue: reached %d consecutive automatic continuations; stopping for this incident', options.maxAutoContinues)
      state.awaitingAutoFailure = false
      return
    }
    const attemptNumber = state.attempts + 1
    const token = {}
    state.token = token
    Promise.resolve(agent.whenIdle()).then(() => {
      if (disposed || states.get(agent) !== state || state.token !== token || state.timer !== null) return
      if (typeof hooks.isLive === 'function' && !hooks.isLive(agent)) return
      if (agent.status !== 'idle' || agent.inbox?.nextTurn?.length > 0 || agent.inbox?.nextStep?.length > 0) {
        state.token = null
        return
      }
      const delayMs = continuationDelay(attemptNumber, options)
      state.timer = timerApi.setTimeout(() => { fire(agent, state, token, attemptNumber) }, delayMs)
      state.armed = true
      logger?.info?.('auto-continue: transient mid-task failure; waiting %dms before sending followup #%d', delayMs, attemptNumber)
    }).catch(() => {
      if (state.token === token) state.token = null
    })
  }

  function fire(agent, state, token, attemptNumber) {
    if (disposed || states.get(agent) !== state || state.token !== token) return
    cancelTimer(state)
    if (typeof hooks.isLive === 'function' && !hooks.isLive(agent)) return
    if (agent.status !== 'idle' || agent.inbox?.nextTurn?.length > 0 || agent.inbox?.nextStep?.length > 0) return
    const message = {
      id: String(randomId()),
      role: 'user',
      content: [{ type: 'text', text: options.message }],
      source: { kind: 'user' },
    }
    state.attempts = attemptNumber
    state.awaitingAutoFailure = true
    try {
      agent.followup(message)
      logger?.info?.('auto-continue: sent followup #%d as a new turn (%s)', attemptNumber, options.message)
    } catch (error) {
      state.awaitingAutoFailure = false
      logger?.warn?.('auto-continue: could not submit followup: %s', error instanceof Error ? error.message : String(error))
    }
  }

  function onError({ agent, error } = {}) {
    if (disposed || options.enabled === false || agent === null || typeof agent !== 'object') return
    const state = stateOf(agent)
    if (state.timer !== null) return
    const code = failureCode(error)
    if (code === undefined || !TRANSIENT_CODES.has(code)) {
      if (state.awaitingAutoFailure) reset(agent)
      return
    }
    if (agent.inbox?.nextTurn?.length > 0 || agent.inbox?.nextStep?.length > 0) {
      reset(agent)
      return
    }
    if (state.awaitingAutoFailure) {
      // The previous attempt was our own followup turn. It may fail before any
      // progress is committed; keep waiting with a longer backoff.
      schedule(agent)
      return
    }
    // A fresh user-facing turn may fail on its very first model call. That is
    // exactly the unattended case this plugin exists for.
    state.attempts = 0
    schedule(agent)
  }

  function onStatus({ agent, status } = {}) {
    if (disposed || options.enabled === false || status !== 'running' || agent === null || typeof agent !== 'object') return
    const existing = states.get(agent)
    if (existing === undefined) {
      stateOf(agent)
      return
    }
    if (existing.timer !== null || existing.armed) {
      // A different turn was started during the backoff (for example the user
      // manually sent something). Do not compete with it.
      reset(agent)
      return
    }
    if (!existing.awaitingAutoFailure) {
      // An ordinary external turn starts a fresh consecutive-failure budget.
      existing.attempts = 0
    }
  }

  function onAssistantStream({ agent, frame } = {}) {
    if (disposed || options.enabled === false || frame?.type !== 'end' || agent === null || typeof agent !== 'object') return
    if (frame.outcome?.kind !== 'committed' || frame.outcome.eventType !== 'assistant/message') return
    if (!states.has(agent)) return
    // Real progress was committed. The next incident starts a fresh budget.
    reset(agent)
  }

  function onDisposed({ agent } = {}) {
    if (agent === null || typeof agent !== 'object') return
    const state = states.get(agent)
    if (state === undefined) return
    cancelTimer(state)
    states.delete(agent)
  }

  function dispose() {
    disposed = true
    for (const state of states.values()) cancelTimer(state)
    states.clear()
  }

  return { options, onError, onStatus, onAssistantStream, onDisposed, dispose }
}

const STATE_PATH = '/api/auto-continue-after-failure/state'
const ACTION_PATH = '/api/auto-continue-after-failure/action'
const ENTRY_ID = 'auto-continue-after-failure'

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
}

export function apply(ctx, config = {}) {
  const controller = createAutoContinueController(config, {
    logger: ctx.logger,
    isLive: agent => ctx.agents.get(agent.id) === agent,
  })
  const disposers = [
    ctx.on('agent/error', payload => controller.onError(payload)),
    ctx.on('agent/status', payload => controller.onStatus(payload)),
    ctx.on('agent/assistant-stream', payload => controller.onAssistantStream(payload)),
    ctx.on('agent/disposed', payload => controller.onDisposed(payload)),
  ]
  ctx.effect(() => () => {
    for (const dispose of disposers) dispose()
    controller.dispose()
  }, 'auto-continue: remove listeners and cancel timers')

  const editor = ctx.configEditor
  const ownEntry = () => {
    const entry = editor.entries().find(candidate => candidate.options.id === ENTRY_ID)
    if (entry === undefined) throw new Error('自动续跑插件的配置行不可编辑')
    return entry
  }
  const value = () => ({ settings: normalizeOptions(ownEntry().options.config ?? {}) })

  ctx.effect(() => ctx.connection.fetch.register({
    path: STATE_PATH, methods: ['POST'], requestBody: 'buffered',
    fetch: request => Promise.resolve().then(() => json({ ok: true, value: value() })).catch(error => json({ ok: false, error: { code: 'STATE_FAILED', message: error instanceof Error ? error.message : String(error) } }, 500)),
  }), 'auto-continue: settings read route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: ACTION_PATH, methods: ['POST'], requestBody: 'buffered',
    fetch: async request => {
      try {
        let body
        try { body = await request.json() } catch { throw new Error('请求内容不是有效 JSON') }
        if (body === null || typeof body !== 'object' || body.action !== 'save') throw new Error('不支持的操作')
        const settings = validateSettings(body.settings)
        await editor.edit(ownEntry(), current => ({ ...structuredClone(current ?? {}), ...settings }))
        ctx.logger?.info?.('auto-continue: settings saved: enabled=%s initial=%dms max=%dms factor=%s attempts=%d messageLength=%d', settings.enabled, settings.initialDelayMs, settings.maxDelayMs, settings.backoffFactor, settings.maxAutoContinues, settings.message.length)
        return json({ ok: true, value: { settings } })
      } catch (error) {
        return json({ ok: false, error: { code: 'INVALID_OR_SAVE_FAILED', message: error instanceof Error ? error.message : String(error) } }, 400)
      }
    },
  }), 'auto-continue: settings save route')
}
