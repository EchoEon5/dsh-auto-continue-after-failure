import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, createAutoContinueController, DEFAULT_OPTIONS, continuationDelay, failureCode, hasMidTaskProgress, normalizeOptions, validateSettings } from '../index.js'

class FakeTimers {
  constructor() { this.jobs = new Map(); this.nextId = 0 }
  setTimeout(fn, ms) { const id = ++this.nextId; this.jobs.set(id, { fn, ms }); return id }
  clearTimeout(id) { this.jobs.delete(id) }
  next() { const entry = this.jobs.entries().next().value; if (entry === undefined) return undefined; this.jobs.delete(entry[0]); entry[1].fn(); return entry[1].ms }
  get size() { return this.jobs.size }
}

const flush = async () => { await new Promise(resolve => setImmediate(resolve)) }

function makeController(overrides = {}) {
  const timers = overrides.timers ?? new FakeTimers()
  const logs = []
  const controller = createAutoContinueController(overrides.config ?? {}, {
    timers,
    randomId: () => 'auto-message-id',
    logger: { info: (...args) => logs.push(['info', ...args]), warn: (...args) => logs.push(['warn', ...args]) },
    ...overrides.hooks,
  })
  return { controller, timers, logs }
}

function agentWith(events = [], initialStatus = 'running') {
  let status = initialStatus
  const idleWaiters = []
  return {
    id: 'agent-1',
    session: { events, snapshotEvents: () => events.slice() },
    inbox: { nextTurn: [], nextStep: [] }, messages: [],
    get status() { return status },
    set status(value) {
      status = value
      if (value === 'idle') for (const resolve of idleWaiters.splice(0)) resolve()
    },
    whenIdle() {
      if (status === 'idle') return Promise.resolve()
      return new Promise(resolve => { idleWaiters.push(resolve) })
    },
    followup(message) { this.messages.push(message); this.status = 'running' },
  }
}

const progressEvents = () => [
  { type: 'turn/start' }, { type: 'user/message' }, { type: 'step/start' },
  { type: 'assistant/message' }, { type: 'tool/call' }, { type: 'tool/result' }, { type: 'step/end' },
]

test('a first-request TIMEOUT after the user message also triggers auto-continue after the original turn is idle', async () => {
  const { controller, timers } = makeController()
  const agent = agentWith([{ type: 'turn/start' }, { type: 'user/message' }, { type: 'step/start' }])
  controller.onError({ agent, error: { code: 'TIMEOUT' } })
  await flush()
  assert.equal(timers.size, 0, 'never send while the failed turn is still running')
  agent.status = 'idle'
  await flush()
  assert.equal(timers.next(), 3000)
  assert.equal(agent.messages.length, 1)
  assert.equal(agent.messages[0].content[0].text, '继续')
  controller.dispose()
})

test('mid-task TIMEOUT ends the old turn, then sends literal 继续 as a real user followup after the delay', async () => {
  const { controller, timers, logs } = makeController()
  const agent = agentWith(progressEvents())
  controller.onError({ agent, error: { code: 'TIMEOUT', message: 'Connect Timeout' } })
  await flush()
  assert.equal(timers.size, 0, 'never arm or send while the failed driver is still running')
  agent.status = 'idle'
  await flush()
  assert.equal(timers.size, 1)
  assert.equal(agent.messages.length, 0, 'only armed after the old turn reaches idle')
  assert.equal(timers.next(), 3000)
  assert.equal(agent.messages.length, 1)
  assert.deepEqual(agent.messages[0], { id: 'auto-message-id', role: 'user', content: [{ type: 'text', text: '继续' }], source: { kind: 'user' } })
  assert.ok(logs.some(entry => entry[0] === 'info' && entry[1].includes('sent followup') && entry.includes(1)))
  controller.dispose()
})

test('mid-task upstream SERVER 500 and TRANSPORT stream failures use the same new-turn followup', async () => {
  for (const code of ['SERVER', 'TRANSPORT', 'RATE_LIMIT', 'EMPTY_RESPONSE']) {
    const { controller, timers } = makeController()
    const agent = agentWith(progressEvents())
    controller.onError({ agent, error: { code, status: 500 } })
    agent.status = 'idle'
    await flush()
    assert.equal(timers.next(), 3000, code)
    assert.equal(agent.messages[0].content[0].text, '继续', code)
    controller.dispose()
  }
})

test('permanent errors and aborts never auto-send 继续', async () => {
  for (const code of ['QUOTA', 'AUTH', 'INVALID_REQUEST', 'UNKNOWN', 'ABORTED', 'MISSING_CREDENTIAL', 'TOOL_ACTIVATION_FAILED']) {
    const { controller, timers } = makeController()
    const agent = agentWith(progressEvents())
    controller.onError({ agent, error: { code } })
    await flush()
    assert.equal(timers.size, 0, code)
    assert.equal(agent.messages.length, 0, code)
    controller.dispose()
  }
})

test('consecutive failures of automatic continuation turns wait longer and share one bounded budget', async () => {
  const { controller, timers, logs } = makeController({ config: { initialDelayMs: 100, maxDelayMs: 250, maxAutoContinues: 3 } })
  const agent = agentWith(progressEvents())
  controller.onError({ agent, error: { code: 'TRANSPORT' } })
  agent.status = 'idle'
  await flush()
  assert.equal(timers.next(), 100)
  assert.equal(agent.messages.length, 1)

  for (const expectedDelay of [200, 250]) {
    agent.status = 'running'
    agent.session.events.push({ type: 'turn/start' }, { type: 'user/message' })
    controller.onError({ agent, error: { code: 'TRANSPORT' } })
    agent.status = 'idle'
    await flush()
    assert.equal(timers.next(), expectedDelay)
  }
  assert.equal(agent.messages.length, 3)

  agent.status = 'running'
  agent.session.events.push({ type: 'turn/start' }, { type: 'user/message' })
  controller.onError({ agent, error: { code: 'TRANSPORT' } })
  agent.status = 'idle'
  await flush()
  assert.equal(timers.size, 0, 'budget exhausted; no fourth automatic request')
  assert.equal(agent.messages.length, 3)
  assert.ok(logs.some(entry => entry[0] === 'warn' && entry[1].includes('reached') && entry.includes(3)))
  controller.dispose()
})

test('committed assistant progress resets the incident budget and delay', async () => {
  const { controller, timers } = makeController()
  const agent = agentWith(progressEvents())
  controller.onError({ agent, error: { code: 'SERVER' } })
  agent.status = 'idle'
  await flush()
  timers.next()
  agent.status = 'running'
  controller.onError({ agent, error: { code: 'SERVER' } })
  agent.status = 'idle'
  await flush()
  controller.onAssistantStream({ agent, frame: { type: 'end', outcome: { kind: 'committed', eventType: 'assistant/message' } } })
  assert.equal(timers.size, 0, 'successful progress cancels any pending continuation')

  agent.status = 'running'
  agent.session.events.push({ type: 'turn/start' }, { type: 'user/message' }, { type: 'assistant/message' }, { type: 'tool/result' })
  controller.onError({ agent, error: { code: 'SERVER' } })
  agent.status = 'idle'
  await flush()
  assert.equal(timers.next(), 3000, 'a new mid-task incident starts again at the initial delay')
  controller.dispose()
})

test('manual user activity during backoff cancels the pending automatic followup', async () => {
  const { controller, timers } = makeController()
  const agent = agentWith(progressEvents())
  controller.onError({ agent, error: { code: 'TIMEOUT' } })
  agent.status = 'idle'
  await flush()
  assert.equal(timers.size, 1)
  controller.onStatus({ agent, status: 'running' })
  assert.equal(timers.size, 0)
  agent.status = 'idle'
  assert.equal(timers.next(), undefined)
  assert.equal(agent.messages.length, 0)
  controller.dispose()
})

test('queued user input, disposal and agent teardown prevent stale followups', async () => {
  {
    const { controller, timers } = makeController()
    const agent = agentWith(progressEvents())
    agent.inbox.nextTurn.push({ id: 'manual' })
    controller.onError({ agent, error: { code: 'TIMEOUT' } })
    await flush()
    assert.equal(timers.size, 0)
    controller.dispose()
  }
  {
    const { controller, timers } = makeController()
    const agent = agentWith(progressEvents())
    controller.onError({ agent, error: { code: 'TIMEOUT' } })
    agent.status = 'idle'
    await flush()
    controller.dispose()
    assert.equal(timers.size, 0)
    agent.status = 'idle'
    assert.equal(timers.next(), undefined)
    assert.equal(agent.messages.length, 0)
  }
  {
    const { controller, timers } = makeController()
    const agent = agentWith(progressEvents())
    controller.onError({ agent, error: { code: 'TIMEOUT' } })
    agent.status = 'idle'
    await flush()
    controller.onDisposed({ agent })
    assert.equal(timers.size, 0)
    agent.status = 'idle'
    assert.equal(timers.next(), undefined)
    controller.dispose()
  }
})

test('an agent replaced or not idle at fire time is not driven', async () => {
  {
    const { controller, timers } = makeController({ hooks: { isLive: () => false } })
    const agent = agentWith(progressEvents())
    controller.onError({ agent, error: { code: 'TIMEOUT' } })
    agent.status = 'idle'
    await flush()
    assert.equal(timers.size, 0)
    assert.equal(agent.messages.length, 0)
    controller.dispose()
  }
  {
    const { controller, timers } = makeController()
    const agent = agentWith(progressEvents())
    let release
    agent.whenIdle = () => new Promise(resolve => { release = resolve })
    controller.onError({ agent, error: { code: 'TIMEOUT' } })
    agent.status = 'idle'
    release()
    await flush()
    assert.equal(timers.size, 1)
    agent.status = 'running'
    timers.next()
    assert.equal(agent.messages.length, 0)
    controller.dispose()
  }
})

test('regression: real live Session shape (snapshotEvents only) still triggers on a first-request TIMEOUT', async () => {
  const { controller, timers } = makeController()
  const events = [{ type: 'turn/start' }, { type: 'user/message' }]
  // Model the installed DSH Session shape: no public `events` array, only snapshotEvents().
  const agent = agentWith(events)
  delete agent.session.events
  assert.equal(hasMidTaskProgress(agent), false, 'helper reads the real snapshotEvents accessor without error')
  events.push({ type: 'assistant/message' })
  assert.equal(hasMidTaskProgress(agent), true)
  events.pop()
  // This is the exact live failure from 01:43:43: first model call timed out after the user prompt.
  controller.onError({ agent, error: { code: 'TIMEOUT' } })
  agent.status = 'idle'
  await flush()
  assert.equal(timers.next(), 3000)
  assert.equal(agent.messages.length, 1)
  assert.equal(agent.messages[0].content[0].text, '继续')
  controller.dispose()
})

test('an external followup after a successful turn starts with a fresh retry budget', async () => {
  const { controller, timers } = makeController({ config: { initialDelayMs: 100, maxDelayMs: 1000, maxAutoContinues: 5 } })
  const events = [{ type: 'turn/start' }, { type: 'user/message' }]
  const agent = agentWith(events, 'idle')
  agent.status = 'running'
  controller.onStatus({ agent, status: 'running' })
  controller.onAssistantStream({ agent, frame: { type: 'end', outcome: { kind: 'committed', eventType: 'assistant/message' } } })
  events.push({ type: 'assistant/message' })
  agent.status = 'idle'

  // User starts a new turn, and its first model request fails before any progress.
  events.push({ type: 'turn/start' }, { type: 'user/message' })
  agent.status = 'running'
  controller.onStatus({ agent, status: 'running' })
  controller.onError({ agent, error: { code: 'TIMEOUT' } })
  agent.status = 'idle'
  await flush()
  assert.equal(timers.next(), 100, 'the new incident starts at the initial delay, not a stale budget')
  assert.equal(agent.messages[0].content[0].text, '继续')
  controller.dispose()
})

test('user-edited settings accept custom text, timing, backoff and budget; invalid values are rejected', () => {
  const edited = { enabled: false, message: '  请接着刚才的进度继续处理  ', initialDelayMs: 5000, backoffFactor: 1.5, maxDelayMs: 45000, maxAutoContinues: 8 }
  const valid = validateSettings(edited)
  assert.deepEqual(valid, { enabled: false, message: '请接着刚才的进度继续处理', initialDelayMs: 5000, backoffFactor: 1.5, maxDelayMs: 45000, maxAutoContinues: 8 })
  const normalized = normalizeOptions({ ...valid })
  assert.equal(normalized.enabled, false)
  assert.equal(normalized.message, '请接着刚才的进度继续处理')
  for (const bad of [
    { ...valid, enabled: 'yes' }, { ...valid, message: '   ' }, { ...valid, message: 'x'.repeat(2001) },
    { ...valid, initialDelayMs: Number.NaN }, { ...valid, initialDelayMs: 50 }, { ...valid, maxDelayMs: 4000 },
    { ...valid, backoffFactor: 0.5 }, { ...valid, backoffFactor: 11 }, { ...valid, maxAutoContinues: 0 },
    { ...valid, maxAutoContinues: 1.5 }, { ...valid, maxAutoContinues: 1001 }, null,
  ]) assert.throws(() => validateSettings(bad))
})

test('disabled controller ignores mid-task failures and custom settings drive the outgoing followup', async () => {
  {
    const { controller, timers } = makeController({ config: { enabled: false } })
    const agent = agentWith(progressEvents())
    controller.onStatus({ agent, status: 'running' })
    controller.onAssistantStream({ agent, frame: { type: 'end', outcome: { kind: 'committed', eventType: 'assistant/message' } } })
    controller.onError({ agent, error: { code: 'TIMEOUT' } })
    agent.status = 'idle'
    await flush()
    assert.equal(timers.size, 0)
    assert.equal(agent.messages.length, 0)
    controller.dispose()
  }
  {
    const { controller, timers } = makeController({ config: { enabled: true, message: '请继续完成刚才的任务', initialDelayMs: 500, backoffFactor: 3, maxDelayMs: 4000, maxAutoContinues: 5 } })
    const agent = agentWith(progressEvents())
    controller.onStatus({ agent, status: 'running' })
    controller.onAssistantStream({ agent, frame: { type: 'end', outcome: { kind: 'committed', eventType: 'assistant/message' } } })
    controller.onError({ agent, error: { code: 'SERVER' } })
    agent.status = 'idle'
    await flush()
    assert.equal(timers.next(), 500)
    assert.equal(agent.messages[0].content[0].text, '请继续完成刚才的任务')
    agent.status = 'running'
    controller.onError({ agent, error: { code: 'SERVER' } })
    agent.status = 'idle'
    await flush()
    assert.equal(timers.next(), 1500, 'custom backoff factor is applied to consecutive automatic attempts')
    controller.dispose()
  }
})

test('Host state and action routes read and persist editable settings through the official config editor', async () => {
  const entry = { options: { id: 'auto-continue-after-failure', config: { ...DEFAULT_OPTIONS } } }
  const editor = {
    entries: () => [entry],
    async edit(target, change) { target.options.config = await change(structuredClone(target.options.config)) },
  }
  const routes = new Map()
  const ctx = {
    logger: { info() {}, warn() {} }, agents: { get: () => undefined },
    on: () => () => {}, effect: fn => { fn() },
    configEditor: editor, connection: { fetch: { register(route) { routes.set(route.path, route); return () => {} } } },
  }
  apply(ctx, entry.options.config)
  const stateRoute = routes.get('/api/auto-continue-after-failure/state')
  const actionRoute = routes.get('/api/auto-continue-after-failure/action')
  let response = await stateRoute.fetch(new Request('http://local/state', { method: 'POST', body: '{}' }))
  let body = await response.json()
  assert.equal(body.ok, true)
  assert.equal(body.value.settings.message, '继续')
  assert.equal(body.value.settings.initialDelayMs, 3000)

  const edited = { enabled: true, message: '接着做当前任务', initialDelayMs: 2500, backoffFactor: 1.5, maxDelayMs: 30000, maxAutoContinues: 12 }
  response = await actionRoute.fetch(new Request('http://local/action', { method: 'POST', body: JSON.stringify({ action: 'save', settings: edited }) }))
  body = await response.json()
  assert.equal(response.status, 200)
  assert.deepEqual(body.value.settings, edited)
  assert.equal(entry.options.config.message, '接着做当前任务')
  assert.equal(entry.options.config.initialDelayMs, 2500)
  assert.equal(entry.options.config.backoffFactor, 1.5)
  assert.equal(entry.options.config.maxDelayMs, 30000)
  assert.equal(entry.options.config.maxAutoContinues, 12)

  response = await stateRoute.fetch(new Request('http://local/state', { method: 'POST', body: '{}' }))
  body = await response.json()
  assert.equal(body.value.settings.message, '接着做当前任务', 'panel reload reads the saved value')

  response = await actionRoute.fetch(new Request('http://local/action', { method: 'POST', body: JSON.stringify({ action: 'save', settings: { ...edited, message: '' } }) }))
  assert.equal(response.status, 400)
  body = await response.json()
  assert.equal(body.ok, false)
  assert.equal(entry.options.config.message, '接着做当前任务', 'invalid save leaves previous settings intact')
})

test('helpers classify nested errors and progress only within the current turn', () => {
  assert.equal(failureCode(new TypeError('outer', { cause: { code: 'TIMEOUT' } })), 'TIMEOUT')
  assert.equal(failureCode(new Error('none')), undefined)
  assert.equal(hasMidTaskProgress({ session: { events: [{ type: 'assistant/message' }, { type: 'turn/start' }, { type: 'user/message' }] } }), false)
  assert.equal(hasMidTaskProgress({ session: { events: [{ type: 'turn/start' }, { type: 'assistant/message' }] } }), true)
  assert.equal(hasMidTaskProgress({}), false)
  assert.equal(continuationDelay(1, DEFAULT_OPTIONS), 3000)
  assert.equal(continuationDelay(2, DEFAULT_OPTIONS), 6000)
  assert.equal(continuationDelay(30, DEFAULT_OPTIONS), 60000)
})
