window.__ModuleLoader__.load({
  id: 'dsh-auto-continue-after-failure',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const ID = 'dsh-auto-continue-after-failure'
    const KIND = 'dsh-auto-continue-after-failure'
    const NS = 'dsh-auto-continue-after-failure'
    const DEFAULTS = { enabled: true, message: '继续', initialDelayMs: 3000, backoffFactor: 2, maxDelayMs: 60000, maxAutoContinues: 20 }

    const dict = {
      zh: {
        title: '自动续跑',
        hint: '打开设置：自定义自动发送的内容、等待间隔和次数。',
        subtitle: '任务中途遇到暂时性失败时，自动用一条全新的用户消息继续，不调用模型重试。',
        enabled: '启用自动续跑',
        enabledOn: '已启用',
        enabledOff: '已暂停',
        logic: '模型层保持 0 次重试。插件等旧轮次结束并空闲后，才发送一条真正的用户消息；DSH 会开启新轮次并保留已提交的历史与工具结果。',
        messageLabel: '自动发送内容',
        messageHint: '会原样作为新的普通用户消息显示在聊天里，并进入会话历史。',
        messagePlaceholder: '继续',
        timingTitle: '等待与重试节奏',
        initialLabel: '首次等待',
        maxDelayLabel: '最长等待',
        factorLabel: '退避倍数',
        attemptsLabel: '最多自动续跑',
        seconds: '秒',
        times: '倍',
        attempts: '次',
        timingHint: '第一次失败后等 {first} 秒；如果自动续跑再次失败且没有新进展，每次等待乘 {factor}，封顶 {max} 秒。',
        preview: '等待节奏预览',
        previewCount: '最多 {n} 次',
        previewCap: '封顶',
        save: '保存设置',
        saving: '正在保存…',
        saved: '已保存并生效。下一次符合条件的失败将使用这些设置。',
        reset: '恢复默认值',
        refresh: '重新读取',
        dirty: '有未保存的修改',
        clean: '设置已保存',
        loadFailed: '读取设置失败',
        saveFailed: '保存失败',
        retry: '重试',
        range: '等待时间范围：0.1～3600 秒；退避倍数 1～10；自动续跑次数 1～1000。',
        boundary: '处理暂时性错误：超时、传输中断、上游 500、限流、空响应；无论发生在首次请求还是任务中途。认证/额度/参数等永久错误和手动停止不会自动续发。',
        cost: '每次自动续跑都是新的模型请求，可能产生费用；是否命中上游缓存由服务提供方决定。',
      },
      en: {
        title: 'Auto-continue',
        hint: 'Open settings: customize the followup text, wait intervals and attempt budget.',
        subtitle: 'After a mid-task transient failure, continue in a fresh user turn without using native model retries.',
        enabled: 'Enable auto-continue',
        enabledOn: 'Enabled',
        enabledOff: 'Paused',
        logic: 'Model retries stay at zero. Once the failed turn is over and idle, the plugin submits an ordinary user message. DSH opens a fresh turn with committed history and tool results intact.',
        messageLabel: 'Automatic message',
        messageHint: 'Shown in chat and stored in session history exactly like a normal user message.',
        messagePlaceholder: 'Continue',
        timingTitle: 'Wait and retry timing',
        initialLabel: 'Initial wait',
        maxDelayLabel: 'Maximum wait',
        factorLabel: 'Backoff factor',
        attemptsLabel: 'Max auto-continues',
        seconds: 's',
        times: 'x',
        attempts: 'attempts',
        timingHint: 'Wait {first}s after the first eligible failure. If an auto-continue turn fails again without progress, multiply the wait by {factor} each time, capped at {max}s.',
        preview: 'Wait preview',
        previewCount: 'up to {n} attempts',
        previewCap: 'cap',
        save: 'Save settings',
        saving: 'Saving…',
        saved: 'Saved and applied. The next eligible failure uses these settings.',
        reset: 'Restore defaults',
        refresh: 'Reload',
        dirty: 'Unsaved changes',
        clean: 'Settings saved',
        loadFailed: 'Could not load settings',
        saveFailed: 'Could not save',
        retry: 'Retry',
        range: 'Wait range: 0.1–3600 s; backoff factor 1–10; attempts 1–1000.',
        boundary: 'Handles transient errors — timeout, transport interruption, upstream 500, rate limit and empty response — on the first request or later in the task. Auth/quota/input errors and user stops are never continued.',
        cost: 'Every automatic continuation is a new model request and may be billed. Upstream cache hits are decided by the provider.',
      },
    }

    const css = `
      .acm-enter { animation: acm-rise .24s cubic-bezier(.2,.7,.2,1) both; }
      .acm-card { transition: border-color .18s ease, background .18s ease; }
      .acm-card:hover { border-color: var(--dsw-alias-border-l2); }
      .acm-switch { transition: background .18s ease, border-color .18s ease; }
      .acm-switch:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary); }
      .acm-switch:focus-visible, .acm-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .acm-textarea { transition: border-color .18s ease, box-shadow .18s ease; }
      .acm-textarea:hover:not(:disabled) { border-color: var(--dsw-alias-border-l2); }
      .acm-textarea:focus { outline: none; border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); }
      .acm-inputbox { transition: border-color .18s ease, box-shadow .18s ease, background .18s ease; }
      .acm-inputbox:hover { border-color: var(--dsw-alias-border-l2); }
      .acm-inputbox:focus-within { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); }
      .acm-input::-webkit-inner-spin-button { opacity: .5; }
      .acm-btn { transition: transform .16s ease, filter .16s ease, background .16s ease, opacity .16s ease; }
      .acm-btn:hover:not(:disabled) { transform: translateY(-1px); }
      .acm-btn-primary:hover:not(:disabled) { filter: brightness(1.06); }
      .acm-btn-ghost:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-1)); }
      .acm-chip { transition: transform .18s ease, border-color .18s ease; }
      .acm-chip:hover { transform: translateY(-1px); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l1)); }
      .acm-brandmark { position: relative; overflow: hidden; }
      .acm-brandmark::after { content: ''; position: absolute; inset: auto -18% -45% -18%; height: 70%; border-radius: 50%; background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 26%, transparent); filter: blur(12px); }
      @keyframes acm-rise { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
      @media (prefers-reduced-motion: reduce) { .acm-enter, .acm-card, .acm-switch, .acm-textarea, .acm-inputbox, .acm-btn, .acm-chip { animation: none !important; transition: none !important; } .acm-btn:hover:not(:disabled), .acm-chip:hover { transform: none; } }
    `

    const styles = {
      root: { display: 'flex', flexDirection: 'column', gap: 13, height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '18px 15px 28px', fontSize: 13, lineHeight: 1.55, color: 'var(--dsw-alias-label-primary)' },
      head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
      brandRow: { display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 },
      brandmark: { width: 36, height: 36, borderRadius: 11, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--dsw-alias-brand-primary)', background: 'linear-gradient(145deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, var(--dsw-alias-bg-layer-1)), color-mix(in srgb, var(--dsw-alias-state-success-primary) 13%, var(--dsw-alias-bg-layer-1)))', border: '1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, var(--dsw-alias-border-l1))' },
      title: { margin: 0, fontSize: 18, lineHeight: 1.28, fontWeight: 700, letterSpacing: '.01em' },
      subtitle: { marginTop: 4, fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' },
      pill: { flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 2, fontSize: 11, fontWeight: 600, lineHeight: '22px', padding: '0 9px', borderRadius: 999, border: '1px solid var(--dsw-alias-border-l1)', whiteSpace: 'nowrap' },
      on: { color: 'var(--dsw-alias-state-success-primary)', background: 'color-mix(in srgb, var(--dsw-alias-state-success-primary) 11%, var(--dsw-alias-bg-base))', borderColor: 'color-mix(in srgb, var(--dsw-alias-state-success-primary) 24%, var(--dsw-alias-border-l1))' },
      off: { color: 'var(--dsw-alias-state-warn-primary)', background: 'color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, var(--dsw-alias-bg-base))', borderColor: 'color-mix(in srgb, var(--dsw-alias-state-warn-primary) 22%, var(--dsw-alias-border-l1))' },
      banner: { display: 'flex', gap: 9, alignItems: 'flex-start', padding: '11px 12px', borderRadius: 12, border: '1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, var(--dsw-alias-border-l1))', background: 'linear-gradient(135deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1))' },
      dot: { flexShrink: 0, width: 8, height: 8, marginTop: 5, borderRadius: '50%', background: 'var(--dsw-alias-brand-primary)', boxShadow: '0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent)' },
      secondary: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, lineHeight: 1.6 },
      card: { display: 'flex', flexDirection: 'column', gap: 12, padding: '14px 13px 14px', borderRadius: 14, border: '1px solid var(--dsw-alias-border-l1)', background: 'linear-gradient(180deg, var(--dsw-alias-bg-layer-1), color-mix(in srgb, var(--dsw-alias-bg-layer-1) 90%, var(--dsw-alias-bg-base)))' },
      row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
      strong: { fontWeight: 650, fontSize: 13 },
      switch: { position: 'relative', display: 'inline-flex', alignItems: 'center', width: 40, height: 23, padding: 0, flexShrink: 0, borderRadius: 999, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-2)', cursor: 'pointer' },
      switchOn: { background: 'var(--dsw-alias-brand-primary)', borderColor: 'var(--dsw-alias-brand-primary)' },
      label: { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, fontWeight: 550 },
      hint: { marginTop: 4, fontSize: 11.5, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' },
      textarea: { width: '100%', boxSizing: 'border-box', minHeight: 74, resize: 'vertical', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', padding: '9px 10px', font: 'inherit', fontSize: 13, lineHeight: 1.55 },
      grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))', gap: 10 },
      inputWrap: { display: 'flex', alignItems: 'center', height: 34, borderRadius: 9, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-2)', overflow: 'hidden' },
      input: { minWidth: 0, flex: 1, width: '100%', boxSizing: 'border-box', height: 32, border: 'none', outline: 'none', background: 'transparent', color: 'var(--dsw-alias-label-primary)', padding: '0 4px 0 10px', font: 'inherit', fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
      unit: { flexShrink: 0, padding: '0 9px 0 3px', fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)' },
      sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 700, letterSpacing: '.01em' },
      sectionBar: { width: 3, height: 13, borderRadius: 3, background: 'var(--dsw-alias-brand-primary)' },
      previewBox: { marginTop: 2, padding: '11px', borderRadius: 11, background: 'linear-gradient(135deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-2)), var(--dsw-alias-bg-layer-2))', border: '1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, var(--dsw-alias-border-l1))', overflowWrap: 'anywhere' },
      previewHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8, color: 'var(--dsw-alias-label-secondary)', fontSize: 11.5 },
      previewTitle: { color: 'var(--dsw-alias-label-primary)', fontWeight: 650 },
      previewFlow: { display: 'flex', alignItems: 'stretch', flexWrap: 'wrap', gap: 6 },
      chip: { display: 'inline-flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minWidth: 48, padding: '5px 8px 6px', borderRadius: 9, border: '1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, var(--dsw-alias-border-l1))', background: 'var(--dsw-alias-bg-layer-1)' },
      chipStep: { fontSize: 10, lineHeight: 1.35, color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' },
      chipValue: { fontSize: 13, fontWeight: 700, lineHeight: 1.45, color: 'var(--dsw-alias-brand-primary)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
      chipBadge: { marginLeft: 3, fontSize: 9.5, fontWeight: 600, color: 'var(--dsw-alias-label-secondary)' },
      arrow: { alignSelf: 'center', fontSize: 12, color: 'var(--dsw-alias-label-secondary)', opacity: 0.7 },
      actions: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 2 },
      primary: { height: 34, padding: '0 15px', borderRadius: 9, border: 'none', background: 'linear-gradient(135deg, var(--dsw-alias-brand-primary), color-mix(in srgb, var(--dsw-alias-brand-primary) 76%, var(--dsw-alias-state-success-primary)))', color: 'var(--dsw-alias-bg-base)', fontSize: 12.5, fontWeight: 650, cursor: 'pointer' },
      secondaryButton: { height: 34, padding: '0 11px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', fontSize: 12, fontWeight: 500, cursor: 'pointer' },
      disabled: { opacity: 0.45, cursor: 'default', filter: 'saturate(.65)' },
      message: { fontSize: 12, lineHeight: 1.55, padding: '9px 11px', borderRadius: 9, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)' },
      ok: { color: 'var(--dsw-alias-state-success-primary)', backgroundColor: 'color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, var(--dsw-alias-bg-layer-1))' },
      error: { color: 'var(--dsw-alias-state-error-primary)', backgroundColor: 'color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1))' },
      footer: { fontSize: 11.5, lineHeight: 1.65, color: 'var(--dsw-alias-label-secondary)' },
      infoCard: { display: 'flex', flexDirection: 'column', gap: 7, padding: '10px 11px', borderRadius: 11, border: '1px solid var(--dsw-alias-border-l1)', background: 'color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, transparent)' },
    }

    function toDraft(settings) {
      return {
        enabled: settings.enabled,
        message: settings.message,
        initialDelaySec: String(settings.initialDelayMs / 1000),
        backoffFactor: String(settings.backoffFactor),
        maxDelaySec: String(settings.maxDelayMs / 1000),
        maxAutoContinues: String(settings.maxAutoContinues),
      }
    }

    function toSettings(draft) {
      return {
        enabled: draft.enabled,
        message: draft.message,
        initialDelayMs: Math.round(Number(draft.initialDelaySec) * 1000),
        backoffFactor: Number(draft.backoffFactor),
        maxDelayMs: Math.round(Number(draft.maxDelaySec) * 1000),
        maxAutoContinues: Number(draft.maxAutoContinues),
      }
    }

    function sameDraft(a, b) {
      return a !== null && b !== null && a.enabled === b.enabled && a.message.trim() === b.message.trim()
        && Number(a.initialDelaySec) === Number(b.initialDelaySec) && Number(a.backoffFactor) === Number(b.backoffFactor)
        && Number(a.maxDelaySec) === Number(b.maxDelaySec) && Number(a.maxAutoContinues) === Number(b.maxAutoContinues)
    }

    function secondsText(ms) {
      const value = ms / 1000
      return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100)
    }

    function previewSchedule(settings) {
      if (!Number.isFinite(settings.initialDelayMs) || !Number.isFinite(settings.maxDelayMs) || !Number.isFinite(settings.backoffFactor) || !Number.isFinite(settings.maxAutoContinues)) return []
      const count = Math.max(1, Math.min(6, Math.trunc(settings.maxAutoContinues)))
      const out = []
      for (let attempt = 1; attempt <= count; attempt++) {
        const raw = Math.round(settings.initialDelayMs * settings.backoffFactor ** Math.max(0, attempt - 1))
        out.push({ text: secondsText(Math.min(raw, settings.maxDelayMs)), capped: raw >= settings.maxDelayMs && attempt > 1 })
      }
      return out
    }

    async function request(path, body, signal) {
      let response
      try {
        response = await fetch(new URL(path, document.baseURI), {
          method: 'POST', credentials: 'same-origin', cache: 'no-store',
          headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}),
          ...(signal === undefined ? {} : { signal }),
        })
      } catch (error) {
        if (error?.name === 'AbortError') throw error
        throw new Error(`无法连接 DSH：${error?.message ?? error}`)
      }
      let payload
      try { payload = await response.json() } catch { throw new Error(`服务器返回异常（HTTP ${response.status}）`) }
      if (!response.ok || payload?.ok !== true) throw new Error(payload?.error?.message ?? `HTTP ${response.status}`)
      return payload.value
    }

    function NumberField({ id, label, value, onChange, unit, step, min, max, disabled }) {
      return h('label', { htmlFor: id, style: { ...styles.label, fontWeight: 500 } },
        h('span', null, label),
        h('span', { className: 'acm-inputbox', style: styles.inputWrap },
          h('input', {
            id, type: 'number', inputMode: 'decimal', value, step, min, max, disabled, className: 'acm-input',
            style: styles.input, onChange: event => onChange(event.target.value),
          }),
          h('span', { style: styles.unit }, unit)))
    }

    function Panel(props) {
      const t = props.t
      const [phase, setPhase] = React.useState('loading')
      const [saved, setSaved] = React.useState(null)
      const [savedDraft, setSavedDraft] = React.useState(null)
      const [draft, setDraft] = React.useState(null)
      const [saving, setSaving] = React.useState(false)
      const [notice, setNotice] = React.useState(null)
      const [loadError, setLoadError] = React.useState(null)
      const mounted = React.useRef(true)

      const load = React.useCallback(async signal => {
        setLoadError(null)
        try {
          const value = await request('api/auto-continue-after-failure/state', {}, signal)
          if (!mounted.current) return
          const next = toDraft(value.settings)
          setSaved(value.settings)
          setSavedDraft(next)
          setDraft(current => current === null ? next : current)
          setPhase('ready')
        } catch (error) {
          if (error?.name === 'AbortError' || !mounted.current) return
          setLoadError(error.message)
          setPhase('error')
        }
      }, [])

      React.useEffect(() => {
        mounted.current = true
        const controller = new AbortController()
        void load(controller.signal)
        return () => { mounted.current = false; controller.abort() }
      }, [load])

      function update(key, value) {
        setDraft(current => ({ ...current, [key]: value }))
        setNotice(null)
      }

      async function save(settingsToSave) {
        setSaving(true)
        setNotice({ kind: 'saving', text: t('saving') })
        try {
          let value
          try {
            value = await request('api/auto-continue-after-failure/action', { action: 'save', settings: settingsToSave })
          } catch (error) {
            // A config edit can restart the Host plugin and interrupt this HTTP response.
            await new Promise(resolve => setTimeout(resolve, 900))
            try { value = await request('api/auto-continue-after-failure/state', {}) } catch { throw error }
          }
          if (!mounted.current) return
          const next = toDraft(value.settings)
          setSaved(value.settings)
          setSavedDraft(next)
          setDraft(next)
          setPhase('ready')
          setNotice({ kind: 'ok', text: t('saved') })
        } catch (error) {
          if (mounted.current) setNotice({ kind: 'error', text: `${t('saveFailed')}：${error.message}` })
        } finally {
          if (mounted.current) setSaving(false)
        }
      }

      if (phase === 'loading') {
        return h(React.Fragment, null,
          h('style', null, css),
          h('div', { className: 'acm-enter', style: styles.root, role: 'status', 'aria-live': 'polite' },
            h('div', { style: styles.head },
              h('div', { style: styles.brandRow },
                h('span', { className: 'acm-brandmark', style: styles.brandmark }, h(Icon, { size: 20 })),
                h('div', null, h('h2', { style: styles.title }, t('title')), h('div', { style: styles.subtitle }, t('subtitle')))),
              h('span', { style: { ...styles.pill, ...styles.off } }, t('saving'))),
            h('div', { style: styles.banner }, h('span', { style: styles.dot, 'aria-hidden': true }), h('div', { style: styles.secondary }, t('saving')))))
      }
      if (phase === 'error') {
        return h(React.Fragment, null,
          h('style', null, css),
          h('div', { className: 'acm-enter', style: styles.root },
            h('div', { style: styles.head },
              h('div', { style: styles.brandRow },
                h('span', { className: 'acm-brandmark', style: styles.brandmark }, h(Icon, { size: 20 })),
                h('div', null, h('h2', { style: styles.title }, t('title')), h('div', { style: styles.subtitle }, t('subtitle')))),
              h('span', { style: { ...styles.pill, ...styles.off } }, t('enabledOff'))),
            h('div', { style: { ...styles.message, ...styles.error }, role: 'alert' }, `${t('loadFailed')}：${loadError}`),
            h('button', { type: 'button', className: 'acm-btn acm-btn-ghost', style: styles.secondaryButton, onClick: () => { setPhase('loading'); void load() } }, t('retry'))))
      }

      const settings = toSettings(draft)
      const schedule = previewSchedule(settings)
      const validNumbers = Number.isFinite(settings.initialDelayMs) && Number.isFinite(settings.maxDelayMs) && Number.isFinite(settings.backoffFactor) && Number.isFinite(settings.maxAutoContinues)
      const dirty = !sameDraft(draft, savedDraft)
      return h(React.Fragment, null,
        h('style', null, css),
        h('div', { className: 'acm-enter', style: styles.root },
        h('div', { style: styles.head },
          h('div', { style: styles.brandRow },
            h('span', { className: 'acm-brandmark', style: styles.brandmark }, h(Icon, { size: 20 })),
            h('div', null,
              h('h2', { style: styles.title }, t('title')),
              h('div', { style: styles.subtitle }, t('subtitle')))),
          h('span', { style: { ...styles.pill, ...(saved.enabled ? styles.on : styles.off) } }, h('span', { style: { width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }, 'aria-hidden': true }), saved.enabled ? t('enabledOn') : t('enabledOff'))),
        h('div', { style: styles.banner },
          h('span', { style: styles.dot, 'aria-hidden': true }),
          h('div', { style: styles.secondary }, t('logic'))),
        h('div', { className: 'acm-card', style: styles.card },
          h('div', { style: styles.row },
            h('span', { id: 'ac-enabled-label', style: styles.strong }, t('enabled')),
            h('button', {
              id: 'ac-enabled', type: 'button', role: 'switch', 'aria-checked': draft.enabled, 'aria-labelledby': 'ac-enabled-label', disabled: saving,
              className: 'acm-switch acm-btn', style: { ...styles.switch, ...(draft.enabled ? styles.switchOn : {}), ...(saving ? styles.disabled : {}) },
              onClick: () => update('enabled', !draft.enabled),
            }, h('span', { 'aria-hidden': true, style: { position: 'absolute', left: 2, top: 2, width: 17, height: 17, borderRadius: '50%', background: draft.enabled ? 'var(--dsw-alias-bg-base)' : 'var(--dsw-alias-label-secondary)', transform: draft.enabled ? 'translateX(17px)' : 'translateX(0)', transition: 'transform .18s ease' } }))),
          h('div', { style: { height: 1, background: 'var(--dsw-alias-border-l1)', opacity: 0.8 } }),
          h('label', { htmlFor: 'ac-message', style: styles.label },
            h('span', { style: { fontWeight: 650, fontSize: 13 } }, t('messageLabel')),
            h('textarea', {
              id: 'ac-message', rows: 2, value: draft.message, placeholder: t('messagePlaceholder'), disabled: saving,
              maxLength: 2000, className: 'acm-textarea', style: styles.textarea, onChange: event => update('message', event.target.value),
            }),
            h('span', { style: styles.hint }, t('messageHint'))),
          h('div', { style: styles.sectionTitle }, h('span', { style: styles.sectionBar, 'aria-hidden': true }), t('timingTitle')),
          h('div', { style: styles.grid },
            h(NumberField, { id: 'ac-initial', label: t('initialLabel'), value: draft.initialDelaySec, unit: t('seconds'), step: 0.5, min: 0.1, max: 3600, disabled: saving, onChange: value => update('initialDelaySec', value) }),
            h(NumberField, { id: 'ac-factor', label: t('factorLabel'), value: draft.backoffFactor, unit: t('times'), step: 0.5, min: 1, max: 10, disabled: saving, onChange: value => update('backoffFactor', value) }),
            h(NumberField, { id: 'ac-max', label: t('maxDelayLabel'), value: draft.maxDelaySec, unit: t('seconds'), step: 1, min: 0.1, max: 3600, disabled: saving, onChange: value => update('maxDelaySec', value) }),
            h(NumberField, { id: 'ac-attempts', label: t('attemptsLabel'), value: draft.maxAutoContinues, unit: t('attempts'), step: 1, min: 1, max: 1000, disabled: saving, onChange: value => update('maxAutoContinues', value) })),
          validNumbers && schedule.length > 0
            ? h('div', { style: styles.previewBox },
                h('div', { style: styles.previewHead },
                  h('span', { style: styles.previewTitle }, t('preview')),
                  h('span', null, t('previewCount', { n: Math.max(1, Math.trunc(settings.maxAutoContinues)) }))),
                h('div', { style: styles.previewFlow },
                  schedule.map((item, index) => h(React.Fragment, { key: index },
                    index > 0 ? h('span', { style: styles.arrow, 'aria-hidden': true }, '→') : null,
                    h('span', { className: 'acm-chip', style: styles.chip },
                      h('span', { style: styles.chipStep }, `#${index + 1}`),
                      h('span', { style: styles.chipValue }, item.text, h('span', { style: { marginLeft: 3, fontSize: 10.5, fontWeight: 500, color: 'var(--dsw-alias-label-secondary)' } }, t('seconds')),
                        item.capped ? h('span', { style: styles.chipBadge }, t('previewCap')) : null)))),
                  settings.maxAutoContinues > 6 ? h(React.Fragment, null, h('span', { style: styles.arrow, 'aria-hidden': true }, '→'), h('span', { style: { ...styles.chip, justifyContent: 'center', color: 'var(--dsw-alias-label-secondary)' } }, '…')) : null))
            : null,
          h('div', { style: styles.hint }, t('timingHint', { first: secondsText(saved.initialDelayMs), factor: saved.backoffFactor, max: secondsText(saved.maxDelayMs) })),
          h('div', { style: styles.hint }, t('range'))),
        notice === null ? null : h('div', {
          style: { ...styles.message, ...(notice.kind === 'ok' ? styles.ok : notice.kind === 'error' ? styles.error : styles.secondary) },
          role: notice.kind === 'error' ? 'alert' : 'status', 'aria-live': 'polite',
        }, notice.text),
        h('div', { style: styles.actions },
          h('button', {
            type: 'button', className: 'acm-btn acm-btn-primary', disabled: saving || !dirty || draft.message.trim() === '',
            style: { ...styles.primary, ...(saving || !dirty || draft.message.trim() === '' ? styles.disabled : {}) },
            onClick: () => void save(settings),
          }, saving ? t('saving') : t('save')),
          h('button', {
            type: 'button', className: 'acm-btn acm-btn-ghost', disabled: saving || !dirty,
            style: { ...styles.secondaryButton, ...(saving || !dirty ? styles.disabled : {}) },
            onClick: () => { setDraft(savedDraft); setNotice(null) },
          }, t('reset')),
          h('button', { type: 'button', className: 'acm-btn acm-btn-ghost', disabled: saving, style: { ...styles.secondaryButton, ...(saving ? styles.disabled : {}) }, onClick: () => { setNotice(null); void load() } }, t('refresh'))),
        h('div', { style: styles.row },
          h('span', { style: { ...styles.footer, display: 'inline-flex', alignItems: 'center', gap: 5 } },
            h('span', { style: { width: 5, height: 5, borderRadius: '50%', background: dirty ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-state-success-primary)' }, 'aria-hidden': true }),
            dirty ? t('dirty') : t('clean'))),
        h('div', { style: styles.infoCard },
          h('div', { style: styles.footer }, t('boundary')),
          h('div', { style: { height: 1, background: 'var(--dsw-alias-border-l1)', opacity: 0.75 } }),
          h('div', { style: styles.footer }, t('cost')))))
    }

    function Icon({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, style: { flexShrink: 0 } },
        h('path', { d: 'M12.3 5.7A5.4 5.4 0 1 0 13 8', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
        h('path', { d: 'M12.4 2.9v3.1h-3.1', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M6.6 5.6v4.8l3.9-2.4-3.9-2.4Z', fill: 'currentColor' }))
    }

    function Title({ t }) {
      return h(React.Fragment, null, h(Icon, { size: 16 }), h('span', null, t('title')))
    }

    return {
      name: 'dsh-auto-continue-after-failure',
      inject: ['slots', 'locale', 'sidebarRightTabs'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dict), 'auto-continue: locale')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: ID, kind: KIND, title: () => t('title'),
          guide: [{ id: ID, order: 45, title: () => t('title'), description: () => t('hint'), icon: Icon }],
        }), 'auto-continue: right sidebar tab type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () =>
          ctx.slots.register({ name: 'sidebar.right.pane.tab', key: ID, locale: NS }, Panel)
        ), 'auto-continue: right sidebar panel body')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () =>
          ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: ID }, Title)
        ), 'auto-continue: right sidebar panel title')
      },
    }
  },
})
