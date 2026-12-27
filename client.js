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
      deepseek: z.object({
        ok: z.boolean(), error: z.string().nullable(), available: z.boolean().nullable(), text: z.string(),
        balances: z.array(z.object({
          currency: z.enum(['USD', 'CNY']), total: z.string().nullable(), granted: z.string().nullable(), toppedUp: z.string().nullable(),
        })),
      }),
      codex: z.object({
        ok: z.boolean(), error: z.string().nullable(), planType: z.string().nullable(),
        windows: z.array(windowSchema), resetCount: z.number().nullable(), canReset: z.boolean(),
        resetCredits: z.array(z.object({
          id: z.string().nullable(), title: z.string().nullable(), description: z.string().nullable(), expiresAt: z.number().nullable(),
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
            parameter('provider', codec('provider', z.enum(['codex', 'antigravity', 'deepseek']))),
            parameter('mode', codec('mode', z.enum(['peek', 'normal', 'force']))),
          ],
          result: codec('providerResult', z.object({
            fetchedAt: z.number(), entry: z.union([snapshotSchema.shape.codex, snapshotSchema.shape.antigravity, snapshotSchema.shape.deepseek]),
          }).nullable()),
        },
        {
          id: `${packageName}#usagehub/consumeReset`, service: 'usagehub', namespace: 'usagehub', method: 'consumeReset',
          invocation: { kind: 'direct' },
          parameters: [
            parameter('idempotencyKey', codec('idempotencyKey', z.string().min(1).max(200))),
            parameter('creditId', codec('creditId', z.string().min(1).max(200).nullable())),
          ],
          result: codec('resetResult', resetSchema),
        },
      ],
    }

    const providers = ['deepseek', 'codex', 'antigravity']
    const names = { deepseek: 'DeepSeek', codex: 'Codex', antigravity: 'Antigravity' }
    const messages = {
      nav: ['Usage & limits', 'Kullanım ve limitler', '用量与限额'],
      trigger: ['Usage', 'Kullanım', '用量'], close: ['Close', 'Kapat', '关闭'],
      manage: ['Manage providers', 'Sağlayıcıları yönet', '管理服务商'], back: ['Back', 'Geri', '返回'],
      refresh: ['Refresh', 'Yenile', '刷新'], refreshing: ['Refreshing…', 'Yenileniyor…', '刷新中…'],
      retry: ['Retry', 'Tekrar dene', '重试'], updated: ['Updated', 'Güncellendi', '更新时间'],
      now: ['just now', 'az önce', '刚刚'], stale: ['Last known', 'Son bilinen', '上次数据'],
      connected: ['Connected', 'Bağlı', '已连接'], missing: ['Not configured', 'Yapılandırılmadı', '未配置'],
      disconnected: ['Sign in again', 'Yeniden giriş yap', '请重新登录'],
      failed: ['Could not refresh', 'Yenilenemedi', '刷新失败'], timeout: ['Request timed out', 'İstek zaman aşımına uğradı', '请求超时'],
      unsupported: ['Unsupported endpoint', 'Desteklenmeyen adres', '不支持此端点'],
      unauthorized: ['Check your API key', 'API anahtarını kontrol et', '请检查 API 密钥'],
      rateLimited: ['Too many requests. Try later.', 'Çok fazla istek. Daha sonra dene.', '请求过于频繁，请稍后重试。'],
      malformed: ['Invalid balance response', 'Geçersiz bakiye yanıtı', '余额响应格式无效'],
      host: ['Host unavailable', 'Host yanıt vermiyor', 'Host 不可用'],
      restart: ['Quit DSH completely and reopen it to load the updated plugin. Refresh only reads data.', 'Güncel eklentiyi yüklemek için DSH’yi tamamen kapatıp yeniden aç. Yenile yalnızca verileri okur.', '请完全退出并重新打开 DSH，以加载更新后的插件。刷新只会重新读取数据。'],
      forbidden: ['Owner access required', 'Yalnızca hesap sahibi erişebilir', '仅限所有者访问'],
      walletFailed: ['Wallet unavailable', 'Cüzdan okunamadı', '无法获取钱包余额'],
      walletHelp: ['Check the balance in DSH → Account. If it is unavailable there too, check the connection and session.', 'DSH → Hesap bölümündeki bakiyeyi kontrol et. Orada da görünmüyorsa bağlantıyı ve oturumu kontrol et.', '请在 DSH 的账户页检查余额。若该页也无法显示，请检查网络和登录状态。'],
      network: ['Cannot reach DeepSeek API', 'DeepSeek API’ye ulaşılamıyor', '无法连接 DeepSeek API'],
      apiFailed: ['DeepSeek API error', 'DeepSeek API hatası', 'DeepSeek API 错误'],
      credentials: ['DSH could not resolve credentials', 'DSH hesap bilgilerine erişemedi', 'DSH 无法读取凭据'],
      empty: ['No data reported', 'Veri bildirilmedi', '暂无数据'],
      setup: ['No providers to show', 'Gösterilecek sağlayıcı yok', '暂无可显示的服务商'],
      visible: ['Show in Usage', 'Kullanımda göster', '在用量面板中显示'],
      storage: ['Visibility changed for this session only.', 'Görünürlük yalnızca bu oturumda değişti.', '显示偏好仅在本次会话中生效。'],
      deepseek: ['Sign in to DeepSeek in DSH or configure the official API key in Models. Custom endpoints are not used.', 'DSH’de DeepSeek hesabına giriş yap veya Modeller’de resmî API anahtarını ayarla. Özel adresler kullanılmaz.', '在 DSH 中登录 DeepSeek，或在模型设置中配置官方 API 密钥。不使用自定义端点。'],
      codex: ['Install the Codex CLI, run codex login and restart DSH.', 'Codex CLI’ı kur, codex login çalıştır ve DSH’yi yeniden başlat.', '安装 Codex CLI，运行 codex login，然后重启 DSH。'],
      antigravity: ['Sign in to Antigravity CLI and check agy usage --json in your terminal.', 'Antigravity CLI’a giriş yap ve terminalde agy usage --json komutunu kontrol et.', '登录 Antigravity CLI，在终端中检查 agy usage --json 的输出。'],
      total: ['Available balance', 'Kullanılabilir bakiye', '可用余额'], paid: ['Topped up', 'Yüklenen', '充值余额'], granted: ['Granted', 'Hediye', '赠送余额'],
      yes: ['API available', 'API kullanılabilir', 'API 可用'], no: ['Insufficient balance for API calls', 'API için bakiye yetersiz', '余额不足，无法调用 API'],
      account: ['Account wallets', 'Hesap cüzdanları', '账户钱包'],
      left: ['{n} left', '{n} kaldı', '剩余 {n}'], weekly: ['Weekly', 'Haftalık', '每周'], limit: ['Limit', 'Limit', '限额'],
      resets: ['Resets in', 'Yenilenmeye kalan', '距离重置'], due: ['Reset due', 'Yenileme zamanı', '待重置'], unknown: ['Unknown', 'Bilinmiyor', '未知'],
      d: ['d', 'g', '天'], h: ['h', 'sa', '小时'], m: ['m', 'dk', '分钟'],
      credits: ['Resets', 'Sıfırlama hakkı', '重置次数'], resetCredit: ['Reset credit', 'Sıfırlama hakkı', '重置机会'],
      noCredits: ['No reset credits available.', 'Kullanılabilir sıfırlama hakkı yok.', '暂无可用的重置次数。'],
      expires: ['Expires', 'Son kullanım', '到期时间'],
      use: ['Use', 'Kullan', '使用'], cancel: ['Cancel', 'Vazgeç', '取消'], confirm: ['Yes, use', 'Evet, kullan', '确认使用'],
      question: ['Use "{name}" to reset eligible Codex limits? This cannot be undone.', 'Uygun Codex limitlerini sıfırlamak için "{name}" kullanılsın mı? Bu işlem geri alınamaz.', '确定使用“{name}”重置符合条件的 Codex 限额吗？此操作无法撤销。'],
      reset: ['Eligible limits reset.', 'Uygun limitler sıfırlandı.', '已重置符合条件的限额。'], nothingToReset: ['Nothing to reset. No credit used.', 'Sıfırlanacak limit yok. Hak kullanılmadı.', '无需重置，未消耗次数。'],
      alreadyRedeemed: ['Request already completed.', 'Bu istek zaten tamamlandı.', '此请求已完成。'], noCredit: ['No reset credits left.', 'Sıfırlama hakkı kalmadı.', '没有可用的重置次数。'],
      resetFailed: ['Reset not verified. Check credits before trying again.', 'Sıfırlama doğrulanamadı. Tekrar denemeden önce haklarını kontrol et.', '无法确认重置结果。请先核对剩余次数再重试。'],
      lang: ['en-US', 'tr-TR', 'zh-CN'],
    }
    const dictionary = i => Object.fromEntries(Object.entries(messages).map(([key, values]) => [key, values[i]]))
    const dictionaries = { en: dictionary(0), tr: dictionary(1), 'zh-CN': dictionary(2), zh: dictionary(2) }

    const styles = `
      .usagehub, .usagehub-trigger {
        --ink:var(--dsw-alias-label-primary); --muted:var(--dsw-alias-label-secondary);
        --accent:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary)); --line:var(--dsw-alias-border-l2);
        --hover:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2)); --warn:var(--dsw-alias-state-error-primary);
        color:var(--ink); font:inherit; font-size:13px; line-height:1.45; font-variant-numeric:tabular-nums;
      }
      .usagehub { min-width:0; overflow-wrap:anywhere; container-type:inline-size }
      .usagehub * { box-sizing:border-box; min-width:0 }
      .usagehub :is(h3,h4,p) { margin:0; color:inherit; font:inherit }
      .usagehub h3 { font-size:15px; font-weight:650; letter-spacing:-.015em }
      .usagehub h4 { font-size:14px; font-weight:600 }
      .usagehub-settings { max-width:720px; width:100% }
      .usagehub-settings h3 { font-size:19px }
      .usagehub button, .usagehub-trigger {
        display:inline-flex; align-items:center; justify-content:center; gap:6px; background:transparent; border:0;
        border-radius:7px; min-height:28px; padding:4px 7px; color:var(--muted); cursor:pointer;
        font-family:inherit; font-size:13px; font-weight:500; touch-action:manipulation;
      }
      .usagehub button { font-size:12px }
      .usagehub button:enabled:hover, .usagehub-trigger:is(:hover,[aria-expanded=true]) { color:var(--ink); background:var(--hover) }
      .usagehub button:disabled { opacity:.55; cursor:default }
      .usagehub :is(button,input):focus-visible,.usagehub-trigger:focus-visible { outline:2px solid var(--accent); outline-offset:1px }
      .usagehub svg,.usagehub-trigger svg { flex:none }
      .usagehub-backdrop { position:fixed; inset:0; z-index:1000 }
      .usagehub-pop { position:fixed; box-sizing:border-box; overflow:auto; overscroll-behavior:contain;
        background:var(--dsw-alias-bg-layer-1); border:1px solid var(--dsw-alias-border-l2); border-radius:15px;
        box-shadow:0 10px 32px #1018271c,0 2px 6px #1018270a; padding:0 16px; scrollbar-width:thin }
      .usagehub .uh-line { display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap }
      .usagehub .uh-inline { display:flex; align-items:center; gap:7px }
      .usagehub .uh-tools { display:flex; align-items:center; gap:1px }
      .usagehub header { padding:10px 0 9px }
      .usagehub section { border-top:1px solid var(--line); padding:11px 0; display:grid; gap:8px; grid-template-columns:minmax(0,1fr) }
      .usagehub .uh-sub { font-size:12px; font-weight:500; color:var(--muted) }
      .usagehub .uh-sub:not(:nth-child(2)) { margin-top:4px }
      .usagehub .uh-plan { font-size:12px; color:var(--muted); font-weight:400; text-transform:capitalize }
      .usagehub-settings section { padding:20px 0; gap:13px }
      .usagehub .uh-meta,.usagehub footer { font-size:12px; color:var(--muted) }
      .usagehub footer { border-top:1px solid var(--line); padding:10px 0 }
      .usagehub .uh-error { color:var(--warn) }
      .usagehub .uh-value { font-size:18px; font-weight:600; letter-spacing:-.02em }
      .usagehub .uh-mark { color:var(--accent); display:flex }
      .usagehub .uh-window { display:grid; grid-template-columns:minmax(0,1fr) auto minmax(72px,auto); gap:6px 12px; align-items:baseline }
      .usagehub .uh-window strong { font-weight:600 }
      .usagehub .uh-time { text-align:right; color:var(--muted); font-size:12px; display:inline-flex; justify-content:flex-end; align-items:center; gap:4px }
      .usagehub-settings .uh-time { width:220px }
      .usagehub-pop .uh-time { max-width:95px }
      .usagehub .uh-track { grid-column:1/-1; height:4px; background:var(--dsw-alias-border-l2); border-radius:3px; overflow:hidden }
      .usagehub .uh-track i { display:block; height:100%; background:var(--accent); border-radius:inherit }
      .usagehub .uh-low .uh-track i { background:var(--warn) }
      .usagehub .uh-low strong { color:var(--warn) }
      .usagehub .uh-credits { display:grid; gap:6px; margin-top:2px }
      .usagehub .usagehub-resets-toggle { width:100%; justify-content:space-between; padding:6px 10px; border-radius:9px; border:1px solid var(--line); color:var(--muted) }
      .usagehub .usagehub-resets-toggle strong { color:var(--ink); font-weight:600 }
      .usagehub .usagehub-resets-toggle[aria-expanded=true] { color:var(--ink); background:var(--hover) }
      .usagehub .usagehub-resets-toggle[aria-expanded=true] svg { transform:rotate(180deg) }
      .usagehub .usagehub-resets-list { display:grid; gap:6px }
      .usagehub .uh-credit-item { display:grid; gap:8px; padding:8px 10px; border-radius:9px; border:1px solid var(--line) }
      .usagehub .uh-credit-info { display:grid; gap:2px; flex:1 }
      .usagehub .uh-credit-title { font-size:12.5px; font-weight:500; color:var(--ink) }
      .usagehub .uh-credits-empty { padding:2px 8px }
      .usagehub .usagehub-reset-button,.usagehub .uh-action { background:var(--hover); color:var(--ink); padding-inline:10px; flex:none }
      .usagehub .usagehub-confirm { display:grid; gap:8px; padding:9px 10px; border-radius:8px; background:var(--hover) }
      .usagehub .usagehub-confirm button:last-child { color:var(--warn); font-weight:600 }
      .usagehub label { display:flex; gap:6px; align-items:center; min-height:28px; cursor:pointer; font-size:12px }
      .usagehub input { margin:0; accent-color:var(--accent); width:15px; height:15px }
      .usagehub .uh-empty { text-align:center; display:grid; justify-items:center; gap:10px; padding:18px 0 24px }
      .usagehub .uh-skeleton { height:32px; background:linear-gradient(var(--line),var(--line)) 0 0/55% 10px no-repeat,linear-gradient(var(--line),var(--line)) 0 23px/100% 5px no-repeat }
      @container (max-width:520px) {
        .usagehub-settings .uh-time, .usagehub-pop .uh-time.uh-detail { width:auto; max-width:none; grid-column:1/-1; justify-content:flex-start; text-align:left }
        .usagehub-settings .uh-window,.usagehub-pop .uh-window:has(.uh-detail) { grid-template-columns:1fr auto }
      }
      @container (max-width:300px) {
        .usagehub .uh-window { grid-template-columns:1fr auto; gap:4px 8px }
        .usagehub-pop .uh-time { grid-column:1/-1; text-align:left; justify-content:flex-start; max-width:none }
        .usagehub .uh-tools button { padding:4px }
        .usagehub h3 { font-size:14px }
      }
      @media (prefers-reduced-motion:no-preference) {
        .usagehub button,.usagehub-trigger { transition:background-color .14s,color .14s,transform .14s }
        .usagehub .usagehub-resets-toggle svg { transition:transform .16s ease }
        .usagehub button:enabled:active,.usagehub-trigger:active { transform:scale(.97) }
        .usagehub .uh-skeleton { animation:uh-wait 1s ease-in-out infinite alternate }
        @keyframes uh-wait { to { opacity:.4 } }
      }
    `

    const paths = {
      clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
      deepseek: 'M3 13q4-6 9-1t9-1M3 18q4-6 9-1t9-1M5 7q3-4 7-1t7-1',
      codex: 'm8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',
      antigravity: 'M2 18Q8 17 12 4q4 13 10 14M7 20l5-5 5 5',
      trigger: 'M3 17a10 10 0 1 1 18 0M12 14l5-6M7 19h10',
      refresh: 'M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-14-4M4 13a8 8 0 0 0 14 4',
      manage: 'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
      close: 'M5 5l14 14M19 5 5 19', back: 'M20 12H4m7-7-7 7 7 7', chevron: 'm6 9 6 6 6-6',
    }
    function icon(id, size = 16) {
      return h('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: paths[id] }))
    }
    function button(label, onClick, props = {}, child = label) {
      return h('button', { type: 'button', onClick, 'aria-label': label, title: label, ...props }, child)
    }
    function unwrap(result) {
      if (!result.ok) throw new Error(result.error?.code === 'usagehub/forbidden' ? 'forbidden' : 'host')
      return result.value
    }
    function bindOperations(ctx) {
      const api = ctx.remote.usagehub
      return {
        readProvider: async (provider, mode) => unwrap(await api.readProvider(provider, mode)),
        consumeReset: async (key, creditId = null) => unwrap(await api.consumeReset(key, creditId)),
      }
    }

    const storageKey = 'dsh-usage:hidden:v1'
    let hidden = []
    function visibility() {
      try { hidden = providers.filter(id => localStorage.getItem(storageKey)?.split(',').includes(id)) } catch {}
      return hidden
    }
    const authErrors = ['missing', 'unsupported', 'disconnected', 'unauthorized']
    const stale = (state, now) => state.data && (state.failure || now - state.data.fetchedAt >= 300000)
    function useUsage(ops, t, detailed) {
      const [hiddenIds, setHidden] = useState(visibility)
      const [states, setStates] = useState({})
      const [notice, setNotice] = useState('')
      const [confirm, setConfirm] = useState(null)
      const [busy, setBusy] = useState(false)
      const [now, setNow] = useState(Date.now)
      const generation = useRef({})
      const mounted = useRef(false)
      const lock = useRef(false)
      const ids = providers.filter(id => detailed || !hiddenIds.includes(id))
      function toggle(id) {
        hidden = hiddenIds.includes(id) ? hiddenIds.filter(p => p !== id) : [...hiddenIds, id]
        setHidden(hidden)
        try { localStorage.setItem(storageKey, hidden.join(',')) } catch { setNotice('storage') }
      }
      function load(id, force = false, clear = false) {
        const token = generation.current[id] = Symbol()
        const current = () => mounted.current && generation.current[id] === token
        function update(patch) {
          if (current()) setStates(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }))
        }
        if (id === 'codex') setConfirm(null)
        update({ pending: true, failure: '', ...(clear && { data: null }) })
        async function run() {
          if (!force) {
            const cached = await ops.readProvider(id, 'peek')
            if (!current()) return
            if (cached?.entry.ok) update({ data: cached })
          }
          const data = await ops.readProvider(id, force ? 'force' : 'normal')
          if (data.entry.ok) update({ data, pending: false, failure: '' })
          else {
            const failure = data.entry.error || 'failed'
            update({ pending: false, failure, ...(authErrors.includes(failure) && { data: null }) })
          }
        }
        // A rejected RPC (including a v0.2 Host rejecting 'deepseek') is not
        // a provider failure. Never display the raw Typert error or its payload.
        void run().catch(error => update({ pending: false, failure: error?.message === 'forbidden' ? 'forbidden' : 'host' }))
      }
      useEffect(() => {
        mounted.current = true
        const timer = setInterval(() => setNow(Date.now()), 15000)
        return () => { mounted.current = false; generation.current = {}; clearInterval(timer) }
      }, [])
      useEffect(() => {
        for (const id of ids) if (!states[id]) load(id)
      }, [ops, detailed])
      const codex = states.codex
      const canReset = codex?.data?.entry.canReset && !codex.pending && !stale(codex, now)
      async function spend() {
        if (lock.current || !confirm || !canReset || stale(codex, Date.now())) return
        lock.current = true
        setBusy(true); setNotice('')
        try {
          const creditId = typeof confirm.id === 'string' && confirm.id ? confirm.id : null
          const { outcome } = await ops.consumeReset(crypto.randomUUID(), creditId)
          setNotice(['reset', 'noCredit', 'nothingToReset', 'alreadyRedeemed'].includes(outcome) ? outcome : 'resetFailed')
        } catch { setNotice('resetFailed') }
        finally {
          lock.current = false
          if (mounted.current) { setBusy(false); load('codex', true, true) }
        }
      }
      return { ids, states, hiddenIds, toggle, load, confirm, setConfirm, busy, canReset, spend, notice, now, t, detailed }
    }

    function exact(ms, t) {
      return new Date(ms).toLocaleString(t('lang'), { dateStyle: 'medium', timeStyle: 'short' })
    }
    function relative(seconds, now, t) {
      if (!Number.isFinite(seconds)) return t('unknown')
      const minutes = Math.ceil((seconds * 1000 - now) / 60000)
      if (minutes <= 0) return t('due')
      const parts = [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60]
      return parts.map((n, i) => n && !(i === 2 && parts[0]) ? n + t(['d', 'h', 'm'][i]) : '').filter(Boolean).join(' ')
    }
    function windowName(w, t) {
      if (w.window === 'weekly' || w.durationMinutes === 10080) return t('weekly')
      const minutes = w.window === '5h' ? 300 : w.durationMinutes
      if (!minutes) return w.window || t('limit')
      return minutes % 60 ? minutes + t('m') : minutes / 60 + t('h')
    }
    function WindowRow({ w, ui }) {
      const { t, now, detailed } = ui
      const pct = w.remainingPercent
      const date = Number.isFinite(w.resetsAt) ? exact(w.resetsAt * 1000, t) : ''
      const duration = relative(w.resetsAt, now, t)
      const label = pct == null ? t('unknown') : t('left').replace('{n}', new Intl.NumberFormat(t('lang'), { style: 'percent', maximumFractionDigits: 1 }).format(pct / 100))
      return h('div', { className: 'uh-window' + (pct != null && pct <= 10 ? ' uh-low' : '') },
        h('span', null, windowName(w, t)), h('strong', null, label),
        h('span', { className: 'uh-time' + (detailed ? ' uh-detail' : ''), title: date, 'aria-label': `${t('resets')} ${duration} ${date}` },
          icon('clock', 13), detailed && date ? `${duration} · ${date}` : duration),
        pct != null && h('div', { className: 'uh-track', 'aria-hidden': true }, h('i', { style: { width: `${pct}%` } })))
    }
    function Balance({ entry, t }) {
      const status = entry.available == null ? 'account' : entry.available ? 'yes' : 'no'
      if (!entry.balances.length) return null
      return h(Fragment, null,
        entry.balances.map(row => {
          const fmt = new Intl.NumberFormat(t('lang'), { style: 'currency', currency: row.currency, maximumFractionDigits: 100 })
          const money = value => /[eE]-\d{2}/.test(value) && Number(value.split(/[eE]/)[1]) < -68 ? `${row.currency} ${value}` : fmt.format(value)
          return h('div', { key: row.currency },
            h('div', { className: 'uh-line' }, h('span', null, `${t(row.total == null ? 'account' : 'total')} · ${row.currency}`),
              row.total != null && h('strong', { className: 'uh-value' }, money(row.total))),
            h('div', { className: 'uh-meta' },
              [row.toppedUp != null && `${t('paid')} ${money(row.toppedUp)}`, row.granted != null && `${t('granted')} ${money(row.granted)}`].filter(Boolean).join(' · ')))
        }), status === 'no' && h('span', { className: 'uh-error' }, t(status)))
    }
    function Credits({ entry, ui }) {
      const { t, detailed, confirm, setConfirm, spend, busy, canReset } = ui
      const [open, setOpen] = useState(false)
      const expanded = open || Boolean(confirm)
      const listId = detailed ? 'uh-resets-settings' : 'uh-resets-popover'
      const triggers = useRef({})
      const toggleRef = useRef(null)
      const cancel = useRef(null)
      const previous = useRef(null)
      useEffect(() => {
        if (confirm) cancel.current?.focus()
        else if (previous.current) (triggers.current[previous.current.key] || toggleRef.current)?.focus()
        previous.current = confirm
      }, [confirm])
      const count = entry.resetCount
      const hasCount = typeof count === 'number'
      const rawCredits = Array.isArray(entry.resetCredits) ? entry.resetCredits : []
      if (!detailed && !hasCount && !rawCredits.length) return null
      const items = rawCredits.length
        ? rawCredits.map((credit, i) => ({
            key: credit.id || `credit-${i}`,
            id: credit.id || null,
            name: credit.title || (rawCredits.length > 1 ? `${t('resetCredit')} #${i + 1}` : t('resetCredit')),
            meta: [credit.description, credit.expiresAt && `${t('expires')}: ${exact(credit.expiresAt * 1000, t)}`].filter(Boolean).join(' · '),
          }))
        : (count > 0 ? [{ key: 'credit-0', id: null, name: t('resetCredit'), meta: '' }] : [])
      const label = `${t('credits')}: ${hasCount ? count : t('unknown')}`
      function toggleList() {
        if (expanded) { setConfirm(null); setOpen(false) }
        else setOpen(true)
      }
      return h('div', { className: 'uh-credits' },
        button(label, toggleList, {
          className: 'usagehub-resets-toggle',
          ref: toggleRef,
          'aria-expanded': expanded,
          'aria-controls': listId,
        }, h(Fragment, null, h('span', null, `${t('credits')}: `, h('strong', null, hasCount ? String(count) : t('unknown'))), icon('chevron', 14))),
        expanded && h('div', { id: listId, className: 'usagehub-resets-list' },
          items.length === 0 && h('p', { className: 'uh-meta uh-credits-empty' }, t('noCredits')),
          items.map(item => {
            const active = confirm?.key === item.key
            const prompt = t('question').replace('{name}', item.name)
            return h('div', { className: 'uh-credit-item', key: item.key },
              h('div', { className: 'uh-line' },
                h('div', { className: 'uh-credit-info' },
                  h('span', { className: 'uh-credit-title' }, item.name),
                  item.meta && h('span', { className: 'uh-meta' }, item.meta)),
                !active && button(`${t('use')} ${item.name}`, () => setConfirm(item), {
                  className: 'usagehub-reset-button',
                  ref: el => { if (el) triggers.current[item.key] = el; else delete triggers.current[item.key] },
                  disabled: !canReset || busy,
                }, t('use'))),
              active && h('div', { className: 'usagehub-confirm', role: 'group', 'aria-label': prompt },
                h('p', null, prompt),
                h('div', { className: 'uh-line' },
                  button(t('cancel'), () => setConfirm(null), { ref: cancel, disabled: busy }),
                  button(t('confirm'), spend, { disabled: busy || !canReset }))))
          })))
    }
    function Provider({ id, ui, manage }) {
      const { states, t, now, detailed, busy } = ui
      const state = states[id] || { pending: true }
      const { data, failure, pending } = state
      const entry = data?.entry
      const old = stale(state, now)
      const problem = failure && t(Object.hasOwn(messages, failure) ? failure : 'failed')
      const hint = failure === 'host' ? 'restart' : failure === 'walletFailed' ? 'walletHelp'
        : detailed && authErrors.includes(failure) ? id : null
      const status = pending ? t('refreshing') : problem || (old ? '' : entry?.available ? t('yes') : detailed ? t('connected') : '')
      const rows = windows => windows.map((w, i) => h(WindowRow, { w, ui, key: i }))
      return h('section', { 'aria-label': names[id], 'aria-busy': !!pending },
        h('div', { className: 'uh-line' },
          h('h4', { className: 'uh-inline' }, h('span', { className: 'uh-mark' }, icon(id, 18)), names[id],
            entry?.planType && h('span', { className: 'uh-plan' }, entry.planType)),
          h('div', { className: 'uh-inline' },
            h('span', { className: failure && failure !== 'missing' ? 'uh-meta uh-error' : 'uh-meta', role: 'status' },
              [old && t('stale'), status].filter(Boolean).join(' · ')),
            (detailed || failure) && button(`${failure ? t('retry') : t('refresh')} ${names[id]}`, () => {
              manage.current?.focus()
              ui.load(id, true)
            }, { disabled: pending || busy }, icon('refresh')))),
        pending && !entry && h('div', { className: 'uh-skeleton', 'aria-hidden': true }),
        entry && !((entry.windows || entry.groups || entry.balances)?.length) && h('p', { className: 'uh-meta' }, t('empty')),
        entry && id === 'deepseek' && h(Balance, { entry, t }),
        entry && id === 'codex' && h(Fragment, null, rows(entry.windows), h(Credits, { entry, ui })),
        entry && id === 'antigravity' && entry.groups.map((group, i) => h(Fragment, { key: i }, h('div', { className: 'uh-sub' }, group.name), rows(group.windows))),
        hint && h('p', { className: 'uh-meta' }, t(hint)),
        detailed && h('div', { className: 'uh-line uh-meta' },
          h('label', null, h('input', { type: 'checkbox', checked: !ui.hiddenIds.includes(id), onChange: () => ui.toggle(id), 'aria-label': `${t('visible')}: ${names[id]}` }), t('visible')),
          data && `${t('updated')}: ${exact(data.fetchedAt, t)}`))
    }

    function Panel({ ops, t, onClose }) {
      const [detailed, setDetailed] = useState(!onClose)
      const ui = useUsage(ops, t, detailed)
      const { ids, states, now, busy, notice } = ui
      const visible = ids.filter(id => detailed || states[id]?.data || !['missing', 'unsupported'].includes(states[id]?.failure))
      const refreshing = ids.some(id => !states[id] || states[id].pending)
      const times = visible.map(id => states[id]?.data?.fetchedAt).filter(Number.isFinite)
      const stamp = Math.min(...times)
      const minutes = Math.floor((now - stamp) / 60000)
      const age = minutes <= 0 || !times.length ? t('now') : new Intl.RelativeTimeFormat(t('lang'), { style: 'short' }).format(-minutes, 'minute')
      const root = useRef(null)
      const manage = useRef(null)
      function switchView() {
        ui.setConfirm(null); setDetailed(!detailed)
        manage.current?.focus()
      }
      function keyDown(e) {
        if (e.key === 'Escape' && (onClose || ui.confirm)) {
          e.preventDefault(); e.stopPropagation()
          if (ui.confirm) ui.setConfirm(null)
          else if (detailed) switchView()
          else onClose()
        }
        if (onClose && e.key === 'Tab') {
          const items = root.current.querySelectorAll('button:enabled,input:enabled')
          const first = items[0], last = items[items.length - 1]
          if (e.shiftKey && e.target === first || !e.shiftKey && e.target === last) {
            e.preventDefault(); (e.shiftKey ? last : first)?.focus()
          }
        }
      }
      return h('div', { className: onClose ? 'usagehub' : 'usagehub usagehub-settings', ref: root, onKeyDown: keyDown },
        !onClose && h('style', null, styles),
        h('header', { className: 'uh-line' }, h('h3', null, t(detailed && onClose ? 'manage' : 'nav')),
          h('div', { className: 'uh-tools' },
            button(t(refreshing ? 'refreshing' : 'refresh'), () => {
              manage.current?.focus()
              ids.forEach(id => ui.load(id, true))
            }, { disabled: busy || refreshing || !ids.length }, icon('refresh')),
            onClose && button(t(detailed ? 'back' : 'manage'), switchView, { ref: manage }, icon(detailed ? 'back' : 'manage')),
            onClose && button(t('close'), onClose, { autoFocus: true }, icon('close')))),
        notice && h('p', { role: 'status' }, t(notice)),
        visible.map(id => h(Provider, { id, ui, manage, key: id })),
        !visible.length && h('div', { className: 'uh-empty' }, t('setup'), button(t('manage'), switchView, { className: 'uh-action' })),
        !detailed && times.length > 0 && h('footer', { title: exact(stamp, t) }, `${t('updated')}: ${age}`))
    }

    function UsageControl({ ops, t, useDocumentPortal }) {
      const [position, setPosition] = useState(null)
      const trigger = useRef(null)
      const Portal = useDocumentPortal()
      const open = !!position
      function place() {
        const el = trigger.current
        const view = el.ownerDocument.defaultView
        const rect = el.getBoundingClientRect()
        const width = Math.min(368, view.innerWidth - 20)
        const bottom = Math.max(10, Math.min(view.innerHeight - 170, view.innerHeight - rect.top + 8))
        setPosition({ width, left: Math.max(10, Math.min(rect.left, view.innerWidth - width - 10)), bottom,
          maxHeight: Math.min(590, view.innerHeight - bottom - 10) })
      }
      function close() { setPosition(null); trigger.current?.focus() }
      useEffect(() => {
        if (!open) return
        const view = trigger.current.ownerDocument.defaultView
        view.addEventListener('resize', place)
        return () => view.removeEventListener('resize', place)
      }, [open])
      return h(Fragment, null, h('style', null, styles),
        button(t('trigger'), place, { ref: trigger, className: 'usagehub-trigger', 'aria-haspopup': 'dialog', 'aria-expanded': open },
          h(Fragment, null, icon('trigger'), t('trigger'))),
        open && h(Portal, null, h('div', { className: 'usagehub-backdrop', onClick: e => { if (e.target === e.currentTarget) close() } },
          h('div', { className: 'usagehub-pop', role: 'dialog', 'aria-modal': true, 'aria-label': t('nav'), style: position },
            h(Panel, { ops, t, onClose: close })))))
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
          }, Panel))
          namespaceCtx.slots.inject(composerSlot, () => namespaceCtx.slots.register({
            name: composerSlot, id: 'usagehub', order: 30, label: () => t('nav'),
            inject: () => ({ ops, t }),
          }, UsageControl))
        }).await()
      },
    }
  },
})
