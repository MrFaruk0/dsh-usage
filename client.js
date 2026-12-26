// Browser entry for the DSH module loader. React and zod are supplied by the host.
window.__ModuleLoader__.load({
  id: '@mrfaruk0/dsh-usage',
  factory(require) {
    const { createElement: h, Fragment, useEffect, useRef, useState } = require('react')
    const { z } = require('zod')
    const packageName = '@mrfaruk0/dsh-usage'
    const locale = 'usagehub.settings'
    const settingsSlot = 'settings.section'
    const composerSlot = 'conversation.input.left'

    const codec = (name, schema) => ({
      mode: 'strict', typeSymbol: `${packageName}#${name}`, create: () => schema,
      get jsonSchema() { return z.toJSONSchema(schema) },
    })
    const parameter = (name, valueCodec) => ({ name, wire: name, source: 'json', codec: valueCodec, strictCodec: valueCodec })
    const windowSchema = z.object({
      id: z.string(), label: z.string(), durationMinutes: z.number().nullable(),
      usedPercent: z.number().nullable(), remainingPercent: z.number().nullable(), resetsAt: z.number().nullable(),
    })
    const snapshotSchema = z.object({
      fetchedAt: z.number(),
      codex: z.object({
        ok: z.boolean(), error: z.string().nullable(), planType: z.string().nullable(),
        windows: z.array(windowSchema), resetCount: z.number().nullable(), canReset: z.boolean(),
        resetCredits: z.array(z.object({
          title: z.string().nullable(), description: z.string().nullable(), expiresAt: z.number().nullable(),
        })),
        text: z.string(),
      }),
      antigravity: z.object({
        ok: z.boolean(), error: z.string().nullable(),
        groups: z.array(z.object({
          name: z.string(),
          windows: z.array(z.object({
            label: z.string(), window: z.string().nullable(),
            remainingPercent: z.number().nullable(), resetsAt: z.number().nullable(),
          })),
        })),
        text: z.string(),
      }),
    })
    const resetSchema = z.object({ outcome: z.string(), message: z.string() })
    const contribution = {
      package: packageName,
      descriptors: [
        {
          id: `${packageName}#usagehub/read`, service: 'usagehub', namespace: 'usagehub', method: 'read',
          invocation: { kind: 'direct' },
          parameters: [parameter('refresh', codec('refresh', z.boolean()))],
          result: codec('usageSnapshot', snapshotSchema),
        },
        {
          id: `${packageName}#usagehub/readProvider`, service: 'usagehub', namespace: 'usagehub', method: 'readProvider',
          invocation: { kind: 'direct' },
          parameters: [
            parameter('provider', codec('provider', z.enum(['codex', 'antigravity']))),
            parameter('mode', codec('mode', z.enum(['peek', 'normal', 'force']))),
          ],
          result: codec('providerResult', z.object({
            fetchedAt: z.number(), entry: z.union([snapshotSchema.shape.codex, snapshotSchema.shape.antigravity]),
          }).nullable()),
        },
        {
          id: `${packageName}#usagehub/consumeReset`, service: 'usagehub', namespace: 'usagehub', method: 'consumeReset',
          invocation: { kind: 'direct' },
          parameters: [parameter('idempotencyKey', codec('idempotencyKey', z.string().min(1).max(200)))],
          result: codec('resetResult', resetSchema),
        },
      ],
    }

    const dictionaries = {
      en: {
        nav: 'Usage & limits', title: 'Usage & limits', popTitle: 'Usage', close: 'Close',
        intro: 'Live quota snapshots from your local Codex and Antigravity sign-ins.',
        refresh: 'Refresh', refreshing: 'Refreshing…', reading: 'Reading current limits…',
        codex: 'Codex', antigravity: 'Antigravity',
        ready: 'Current', unavailable: 'Unavailable', updated: 'Read at',
        stale: 'Refresh failed · Last known limits',
        readFailed: 'Could not read usage right now. Try refreshing.',
        resetTitle: 'Reset credit', expires: 'Expires',
        useReset: 'Use reset credit',
        resetConfirm: 'Are you sure? Using one available Codex reset credit resets eligible rate-limit windows and cannot be undone.',
        resetCancel: 'Cancel', resetConfirmButton: 'Yes, use credit', usingReset: 'Using reset credit…',
        resetFailed: 'The reset could not be completed. Refresh and check your remaining credits before retrying.',
        noCredits: 'No reset credits available.', noResetInfo: 'Reset credit information unavailable from Codex.',
        percentLeft: '{value}% left', resetsNow: 'Resets now', resetsIn: 'Resets in',
        dayShort: 'd', hourShort: 'h', minuteShort: 'm', available: 'available', dateLocale: 'en-US',
      },
      tr: {
        nav: 'Kullanım ve limitler', title: 'Kullanım ve limitler', popTitle: 'Kullanım', close: 'Kapat',
        intro: 'Yerel Codex ve Antigravity oturumlarından canlı kota anlık görüntüsü.',
        refresh: 'Yenile', refreshing: 'Yenileniyor…', reading: 'Güncel limitler okunuyor…',
        codex: 'Codex', antigravity: 'Antigravity',
        ready: 'Güncel', unavailable: 'Okunamadı', updated: 'Okuma saati',
        stale: 'Yenilenemedi · Son bilinen limitler',
        readFailed: 'Kullanım bilgisi şu an okunamadı. Yenilemeyi dene.',
        resetTitle: 'Reset hakkı', expires: 'Son kullanım',
        useReset: 'Reset hakkını kullan',
        resetConfirm: 'Emin misin? Bir Codex reset hakkı kullanmak uygun limit pencerelerini sıfırlar; geri alınamaz.',
        resetCancel: 'Vazgeç', resetConfirmButton: 'Evet, hakkı kullan', usingReset: 'Reset kullanılıyor…',
        resetFailed: 'Reset tamamlanamadı. Yenileyip kalan hakkını kontrol etmeden tekrar deneme.',
        noCredits: 'Kullanılabilir reset hakkı yok.', noResetInfo: 'Codex reset hakkı bilgisi verilmedi.',
        percentLeft: '%{value} kaldı', resetsNow: 'Şimdi sıfırlanıyor', resetsIn: 'Sıfırlanmaya',
        dayShort: 'g', hourShort: 's', minuteShort: 'dk', available: 'kullanılabilir', dateLocale: 'tr-TR',
      },
    }

    const styles = `
      .usagehub-settings { display: grid; gap: 14px; min-width: 0; color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.5; }
      .usagehub-settings :is(h3, h4, p, pre) { margin: 0; }
      .usagehub-settings .usagehub-toolbar { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; }
      .usagehub-settings .usagehub-heading { flex: 1 1 220px; display: grid; gap: 4px; }
      .usagehub-settings .usagehub-title { font-size: 20px; line-height: 1.35; font-weight: 650; }
      .usagehub-settings .usagehub-note { color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .usagehub-settings .usagehub-error { color: var(--dsw-alias-state-error-primary); }
      .usagehub-settings .usagehub-button, .usagehub-pop .usagehub-button {
        display: inline-flex; align-items: center; justify-content: center; min-height: 32px; padding: 5px 11px;
        border: 1px solid var(--dsw-alias-border-l3); border-radius: 8px; background: transparent; color: inherit;
        font: inherit; font-weight: 500; cursor: pointer;
      }
      .usagehub-settings .usagehub-button[data-primary], .usagehub-pop .usagehub-button[data-primary] {
        border-color: transparent; background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground);
      }
      .usagehub-settings .usagehub-button:enabled:hover, .usagehub-pop .usagehub-button:enabled:hover { background: var(--dsw-alias-interactive-bg-hover); }
      .usagehub-settings .usagehub-button[data-primary]:enabled:hover, .usagehub-pop .usagehub-button[data-primary]:enabled:hover { background: var(--dsw-alias-button-primary-hover); }
      .usagehub-settings .usagehub-button:disabled, .usagehub-pop .usagehub-button:disabled { opacity: .63; cursor: default; }
      .usagehub-settings .usagehub-button:focus-visible, .usagehub-pop .usagehub-button:focus-visible, .usagehub-trigger:focus-visible, .usagehub-pop .usagehub-icon-button:focus-visible {
        outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px;
      }
      .usagehub-settings .usagehub-card { min-width: 0; padding: 13px 16px; border: 1px solid var(--dsw-alias-border-l3); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); }
      .usagehub-settings .usagehub-card-head, .usagehub-pop .usagehub-group-head { display: flex; align-items: center; justify-content: space-between; gap: 8px 16px; margin-bottom: 8px; }
      .usagehub-settings .usagehub-item-heading, .usagehub-pop .usagehub-group-title { margin: 0; font-size: 15px; line-height: 1.4; font-weight: 650; }
      .usagehub-settings .usagehub-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); font-size: 11px; }
      .usagehub-settings .usagehub-badge-error { color: var(--dsw-alias-state-error-primary); }
      .usagehub-settings .usagehub-text { white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/1.6 ui-monospace, Consolas, monospace; font-variant-numeric: tabular-nums; }
      .usagehub-settings .usagehub-confirm, .usagehub-pop .usagehub-confirm { display: grid; gap: 10px; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l3); border-radius: 10px; background: var(--dsw-alias-interactive-bg-hover); }
      .usagehub-settings .usagehub-actions, .usagehub-pop .usagehub-actions { display: flex; flex-wrap: wrap; gap: 8px; }
      .usagehub-settings .usagehub-status, .usagehub-pop .usagehub-status { font-size: 12px; font-weight: 500; }
      .usagehub-settings .usagehub-plan, .usagehub-pop .usagehub-plan { color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 500; text-transform: capitalize; }
      .usagehub-settings .usagehub-window, .usagehub-pop .usagehub-window { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 7px 0; }
      .usagehub-settings .usagehub-window-left, .usagehub-pop .usagehub-window-left { display: grid; gap: 2px; min-width: 0; }
      .usagehub-settings .usagehub-window-label, .usagehub-pop .usagehub-window-label { font-size: 14px; line-height: 1.35; color: var(--dsw-alias-label-primary); }
      .usagehub-settings .usagehub-window-reset, .usagehub-pop .usagehub-window-reset { font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .usagehub-settings .usagehub-window-right, .usagehub-pop .usagehub-window-right { display: inline-flex; align-items: center; gap: 8px; flex: none; min-height: 21px; }
      .usagehub-settings .usagehub-window-pct, .usagehub-pop .usagehub-window-pct { font-size: 13px; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-secondary); }
      .usagehub-settings .usagehub-ring, .usagehub-pop .usagehub-ring { flex: none; display: inline-block; position: relative; width: 20px; height: 20px; border-radius: 50%; background: conic-gradient(var(--dsw-alias-state-business-primary) calc(var(--usagehub-p) * 1%), var(--dsw-alias-border-l3) 0); }
      .usagehub-settings .usagehub-ring::after, .usagehub-pop .usagehub-ring::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: var(--dsw-alias-bg-layer-1); }
      .usagehub-settings .usagehub-ring.low, .usagehub-pop .usagehub-ring.low { background: conic-gradient(var(--dsw-alias-state-error-primary) calc(var(--usagehub-p) * 1%), var(--dsw-alias-border-l3) 0); }
      .usagehub-settings .usagehub-group, .usagehub-pop .usagehub-group { min-width: 0; }
      .usagehub-settings .usagehub-group + .usagehub-group, .usagehub-pop .usagehub-group + .usagehub-group { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l2); }
      .usagehub-settings .usagehub-reset, .usagehub-pop .usagehub-reset { display: grid; gap: 6px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l2); }
      .usagehub-settings .usagehub-reset-head, .usagehub-pop .usagehub-reset-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .usagehub-settings .usagehub-reset-title, .usagehub-pop .usagehub-reset-title { font-size: 14px; font-weight: 600; }
      .usagehub-settings .usagehub-reset-count, .usagehub-pop .usagehub-reset-count { font-size: 12px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
      .usagehub-settings .usagehub-reset-desc, .usagehub-pop .usagehub-reset-desc { font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .usagehub-pop .usagehub-reset-button { justify-self: start; }
      .usagehub-pop .usagehub-pop-error, .usagehub-settings .usagehub-pop-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; }
      .usagehub-trigger {
        display: inline-flex; align-items: center; gap: 6px; min-height: 28px; padding: 4px 8px;
        border: none; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary);
        font: inherit; font-size: 13px; line-height: 1.3; cursor: pointer;
      }
      .usagehub-trigger:hover, .usagehub-trigger[aria-expanded="true"] { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
      .usagehub-trigger svg { flex: none; }
      .usagehub-backdrop { position: fixed; inset: 0; z-index: 1000; }
      .usagehub-pop {
        position: fixed; box-sizing: border-box; max-height: min(72vh, 650px); overflow-y: auto; overscroll-behavior: contain;
        color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1);
        border: 1px solid var(--dsw-alias-border-l3); border-radius: 14px;
        padding: 14px 16px 12px; font-size: 13px; line-height: 1.45;
      }
      .usagehub-pop :is(h3, h4, p) { margin: 0; }
      .usagehub-pop .usagehub-pop-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
      .usagehub-pop .usagehub-pop-title { margin: 0; font-size: 16px; line-height: 1.3; font-weight: 650; }
      .usagehub-pop .usagehub-pop-actions { display: flex; align-items: center; gap: 2px; }
      .usagehub-pop .usagehub-icon-button {
        display: inline-flex; align-items: center; justify-content: center; min-height: 28px; padding: 4px 8px;
        border: none; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary);
        font: inherit; font-size: 12px; cursor: pointer;
      }
      .usagehub-pop .usagehub-icon-button:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
      .usagehub-pop .usagehub-icon-button:disabled { opacity: .6; cursor: default; }
      .usagehub-pop .usagehub-pop-divider { margin: 13px 0 12px; border: 0; border-top: 1px solid var(--dsw-alias-border-l2); }
      .usagehub-pop .usagehub-pop-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 12px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
      .usagehub-pop .usagehub-note { color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .usagehub-pop .usagehub-error { color: var(--dsw-alias-state-error-primary); }
      @media (max-width: 560px) {
        .usagehub-settings .usagehub-card { padding: 11px 12px; }
        .usagehub-pop { padding: 12px 13px 10px; }
      }
    `

    function unwrap(result) {
      if (!result.ok) throw Object.assign(new Error(result.error.code), { code: result.error.code })
      return result.value
    }

    function bindOperations(ctx) {
      const api = ctx.remote.usagehub
      return {
        readProvider: async (provider, mode) => unwrap(await api.readProvider(provider, mode)),
        consumeReset: async idempotencyKey => unwrap(await api.consumeReset(idempotencyKey)),
      }
    }

    function Ring({ value }) {
      const pct = value === null || value === undefined ? 0 : Math.max(0, Math.min(100, value))
      return h('span', {
        className: pct <= 10 ? 'usagehub-ring low' : 'usagehub-ring',
        style: { '--usagehub-p': String(pct) }, 'aria-hidden': true,
      })
    }

    function relativeReset(seconds, t) {
      if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return ''
      const diff = seconds * 1000 - Date.now()
      if (diff <= 0) return t('resetsNow')
      const mins = Math.ceil(diff / 60000)
      const days = Math.floor(mins / 1440)
      const hours = Math.floor((mins % 1440) / 60)
      const minutes = mins % 60
      const parts = []
      if (days) parts.push(`${days}${t('dayShort')}`)
      if (hours) parts.push(`${hours}${t('hourShort')}`)
      if (!days && minutes) parts.push(`${minutes}${t('minuteShort')}`)
      return t('resetsIn') + ' ' + (parts.join(' ') || '1' + t('minuteShort'))
    }

    function WindowRow({ window, t }) {
      const pct = window.remainingPercent === null || window.remainingPercent === undefined ? null : Math.max(0, Math.min(100, window.remainingPercent))
      const reset = relativeReset(window.resetsAt, t)
      return h('div', { className: 'usagehub-window' },
        h('div', { className: 'usagehub-window-left' },
          h('div', { className: 'usagehub-window-label' }, window.label),
          reset ? h('div', { className: 'usagehub-window-reset' }, reset) : null),
        h('div', { className: 'usagehub-window-right' },
          h('span', { className: 'usagehub-window-pct' },
            pct === null ? '—' : t('percentLeft').replace('{value}', String(Math.round(pct)))),
          h(Ring, { value: pct })))
    }

    function AntigravityQuota({ snapshot, t }) {
      if (!snapshot.ok) return h('p', { className: 'usagehub-pop-error' }, snapshot.text)
      return h(Fragment, null, snapshot.groups.map((group, index) =>
        h('section', { className: 'usagehub-group', key: `${group.name}-${index}` },
          h('h4', { className: 'usagehub-group-title' }, group.name),
          group.windows.map((window, windowIndex) =>
            h(WindowRow, { window, t, key: `${group.name}-${windowIndex}` })))))
    }

    function ResetCredit({ snapshot, t, confirming, setConfirming, onConsume, busy }) {
      const confirmRef = useRef(null)
      useEffect(() => {
        if (confirming && confirmRef.current) confirmRef.current.scrollIntoView({ block: 'nearest' })
      }, [confirming])
      if (!snapshot.ok) return null
      const count = snapshot.resetCount
      const credit = snapshot.resetCredits && snapshot.resetCredits[0]
      return h('div', { className: 'usagehub-reset' },
        h('div', { className: 'usagehub-reset-head' },
          h('span', { className: 'usagehub-reset-title' }, t('resetTitle')),
          h('span', { className: 'usagehub-reset-count' },
            count === null ? '—' : count > 0 ? `${count} ${t('available')}` : '0')),
        count === null ? h('div', { className: 'usagehub-reset-desc' }, t('noResetInfo')) : null,
        count === 0 ? h('div', { className: 'usagehub-reset-desc' }, t('noCredits')) : null,
        count > 0 && credit?.title ? h('div', { className: 'usagehub-reset-desc' }, credit.title) : null,
        count > 0 && credit?.expiresAt ? h('div', { className: 'usagehub-reset-desc' },
          `${t('expires')}: ${new Date(credit.expiresAt * 1000).toLocaleString(t('dateLocale'), { dateStyle: 'medium', timeStyle: 'short' })}`) : null,
        !confirming && count > 0 ? h('button', {
          type: 'button', className: 'usagehub-button usagehub-reset-button', disabled: busy,
          onClick: () => setConfirming(true),
        }, t('useReset')) : null,
        confirming ? h('div', { className: 'usagehub-confirm', ref: confirmRef },
          h('p', null, t('resetConfirm')),
          h('div', { className: 'usagehub-actions' },
            h('button', { type: 'button', className: 'usagehub-button', disabled: busy, onClick: () => setConfirming(false) }, t('resetCancel')),
            h('button', { type: 'button', className: 'usagehub-button', 'data-primary': true, disabled: busy, onClick: () => void onConsume() },
              busy ? t('usingReset') : t('resetConfirmButton')))) : null)
    }

    function CodexQuota({ snapshot, t, confirming, setConfirming, onConsume, busy }) {
      return h('section', { className: 'usagehub-group' },
        h('div', { className: 'usagehub-group-head' },
          h('h4', { className: 'usagehub-group-title' }, t('codex')),
          snapshot.ok && snapshot.planType ? h('span', { className: 'usagehub-plan' }, snapshot.planType) : null),
        snapshot.ok
          ? snapshot.windows.map((window, index) => h(WindowRow, { window, t, key: window.id ?? index }))
          : h('p', { className: 'usagehub-pop-error' }, snapshot.text),
        h(ResetCredit, { snapshot, t, confirming, setConfirming, onConsume, busy }))
    }

    function useUsage(ops, t) {
      const [states, setStates] = useState({ codex: { pending: true }, antigravity: { pending: true } })
      const generation = useRef(0)
      const [error, setError] = useState('')
      const [confirming, setConfirming] = useState(false)
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState('')

      function load(force, afterReset = false) {
        const id = ++generation.current
        if (!afterReset) { setError(''); setNotice('') }
        setConfirming(false)
        for (const provider of ['codex', 'antigravity']) {
          function update(patch) {
            if (generation.current !== id) return
            setStates(prev => ({ ...prev, [provider]: { ...prev[provider], ...patch } }))
          }
          update({ pending: true, failure: '', ...(afterReset && provider === 'codex' ? { data: null } : {}) })
          async function run() {
            if (!force) {
              const cached = await ops.readProvider(provider, 'peek')
              if (generation.current !== id) return
              update({ data: cached })
            }
            const result = await ops.readProvider(provider, force ? 'force' : 'normal')
            update(result.entry.ok ? { data: result, pending: false } : { failure: result.entry.text, pending: false })
          }
          void run().catch(() => update({ failure: t('readFailed'), pending: false }))
        }
      }

      useEffect(() => {
        load(false)
        return () => { generation.current++ }
      }, [ops])

      const refreshing = states.codex.pending || states.antigravity.pending
      const canReset = states.codex.data?.entry.canReset && !states.codex.pending && !states.codex.failure
      async function consumeReset() {
        if (busy || !confirming || !canReset) return
        setBusy(true); setError(''); setNotice('')
        try {
          const key = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID() : `dsh-usage-${Date.now()}-${Math.random().toString(16).slice(2)}`
          const result = await ops.consumeReset(key)
          setNotice(result.message || result.outcome)
        } catch { setError(t('resetFailed')) }
        finally { setBusy(false); load(true, true) }
      }
      return { states, refreshing, load, error, busy, notice, confirming, setConfirming, consumeReset, canReset }
    }

    function ProviderStatus({ state, label, t }) {
      const { data, pending, failure } = state
      const stamp = data && new Date(data.fetchedAt).toLocaleString(t('dateLocale'), { dateStyle: 'short', timeStyle: 'medium' })
      const status = pending ? t(data ? 'refreshing' : 'reading') : failure ? (data ? t('stale') : failure) : ''
      return h('div', { className: failure ? 'usagehub-note usagehub-error' : 'usagehub-note', role: 'status', title: failure || undefined },
        [label, status, stamp && `${t('updated')}: ${stamp}`].filter(Boolean).join(' · '))
    }

    function UsagePanel({ ops, t, onClose }) {
      const { states, refreshing, load, error, busy, notice, confirming, setConfirming, consumeReset, canReset } = useUsage(ops, t)
      return h('div', { className: 'usagehub-pop-content' },
        h('div', { className: 'usagehub-pop-head' },
          h('h3', { className: 'usagehub-pop-title' }, t('popTitle')),
          h('div', { className: 'usagehub-pop-actions' },
            h('button', { type: 'button', className: 'usagehub-icon-button', disabled: refreshing || busy, onClick: () => void load(true) },
              refreshing ? t('refreshing') : t('refresh')),
            h('button', { type: 'button', className: 'usagehub-icon-button', autoFocus: true, onClick: onClose, 'aria-label': t('close'), title: t('close') }, '✕'))),
        error ? h('p', { className: 'usagehub-note usagehub-error', role: 'alert' }, error) : null,
        h(ProviderStatus, { state: states.antigravity, label: t('antigravity'), t }),
        states.antigravity.data && h(AntigravityQuota, { snapshot: states.antigravity.data.entry, t }),
        h('hr', { className: 'usagehub-pop-divider' }),
        h(ProviderStatus, { state: states.codex, label: states.codex.data ? '' : t('codex'), t }),
        states.codex.data && h(CodexQuota, {
          snapshot: states.codex.data.entry, t, confirming, setConfirming, onConsume: consumeReset, busy: busy || !canReset,
        }),
        notice && h('p', { className: 'usagehub-status', role: 'status' }, notice))
    }

    function UsageControl({ ops, t, useDocumentPortal }) {
      const [open, setOpen] = useState(false)
      const [position, setPosition] = useState(null)
      const buttonRef = useRef(null)
      const Portal = useDocumentPortal ? useDocumentPortal() : null

      useEffect(() => {
        if (!open) return undefined
        const onKey = event => { if (event.key === 'Escape') setOpen(false) }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [open])

      function openPanel() {
        const rect = buttonRef.current?.getBoundingClientRect()
        const width = Math.max(280, Math.min(380, window.innerWidth - 24))
        setPosition({
          width,
          left: Math.max(12, Math.min(rect?.left ?? 24, window.innerWidth - width - 12)),
          bottom: Math.max(12, window.innerHeight - (rect?.top ?? window.innerHeight - 60) + 8),
        })
        setOpen(true)
      }

      return h(Fragment, null,
        h('style', null, styles),
        h('button', {
          ref: buttonRef, type: 'button', className: 'usagehub-trigger', 'aria-haspopup': 'dialog',
          'aria-expanded': open, onClick: openPanel,
        },
        h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
          h('path', { d: 'M2.5 13V8.5M8 13V3M13.5 13V6', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' })),
        h('span', null, t('popTitle'))),
        open && Portal && position ? h(Portal, null,
          h('div', { className: 'usagehub-backdrop', onClick: () => setOpen(false) },
            h('div', {
              className: 'usagehub-pop', role: 'dialog', 'aria-modal': false, 'aria-label': t('title'),
              style: { left: position.left, bottom: position.bottom, width: position.width },
              onClick: event => event.stopPropagation(),
            }, h(UsagePanel, { ops, t, onClose: () => setOpen(false) })))) : null)
    }

    function Card({ label, state, t }) {
      return h('article', { className: 'usagehub-card' },
        h('div', { className: 'usagehub-card-head' },
          h('h4', { className: 'usagehub-item-heading' }, label),
          h(ProviderStatus, { state, t })),
        state.data && h('pre', { className: 'usagehub-text' }, state.data.entry.text))
    }

    function SettingsPage({ ops, t }) {
      const { states, refreshing, load, error, busy, notice, confirming, setConfirming, consumeReset, canReset } = useUsage(ops, t)

      return h('section', { className: 'usagehub-settings', 'aria-label': t('title') },
        h('style', null, styles),
        h('div', { className: 'usagehub-toolbar' },
          h('div', { className: 'usagehub-heading' },
            h('h3', { className: 'usagehub-title' }, t('title')),
            h('p', { className: 'usagehub-note' }, t('intro'))),
          h('button', {
            type: 'button', className: 'usagehub-button', disabled: refreshing || busy,
            onClick: () => load(true),
          }, refreshing ? t('refreshing') : t('refresh'))),
        error ? h('p', { className: 'usagehub-note usagehub-error', role: 'alert' }, error) : null,
        h('div', { className: 'usagehub-cards', style: { display: 'grid', gap: '10px' } },
          h(Card, { label: t('codex'), state: states.codex, t }),
          h(Card, { label: t('antigravity'), state: states.antigravity, t })),
        states.codex.data?.entry.canReset && !confirming ? h('div', null,
          h('button', {
            type: 'button', className: 'usagehub-button',
            disabled: busy || !canReset,
            onClick: () => setConfirming(true),
          }, t('useReset'))
        ) : null,
        confirming ? h('div', { className: 'usagehub-confirm', role: 'group', 'aria-label': t('resetConfirm') },
          h('p', null, t('resetConfirm')),
          h('div', { className: 'usagehub-actions' },
            h('button', { type: 'button', className: 'usagehub-button', disabled: busy, onClick: () => setConfirming(false) }, t('resetCancel')),
            h('button', { type: 'button', className: 'usagehub-button', 'data-primary': true, disabled: busy, onClick: () => void consumeReset() },
              busy ? t('usingReset') : t('resetConfirmButton')))) : null,
        notice ? h('p', { className: 'usagehub-status', role: 'status' }, notice) : null
      )
    }

    return {
      inject: ['slots', 'locale', 'remote'],
      async apply(ctx) {
        ctx.effect(() => ctx.locale.register(locale, dictionaries), 'Usage settings translations')
        await ctx.remote.$mount(contribution)
        await ctx.inject(['remote.usagehub'], namespaceCtx => {
          const t = namespaceCtx.locale.bind(locale)
          const ops = bindOperations(namespaceCtx)
          namespaceCtx.slots.inject(settingsSlot, () => namespaceCtx.slots.register({
            name: settingsSlot, id: 'usagehub', order: 25, label: () => t('nav'), locale,
            inject: () => ({ ops, t }),
          }, SettingsPage))
          namespaceCtx.slots.inject(composerSlot, () => namespaceCtx.slots.register({
            name: composerSlot, id: 'usagehub', order: 30, label: () => t('nav'),
            inject: () => ({ ops, t }),
          }, UsageControl))
        }).await()
      },
    }
  },
})
