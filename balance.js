// Host only. Never accept a destination, headers or raw provider errors from the Client.
const endpoint = 'https://api.deepseek.com/user/balance'
const decimal = /^-?\d{1,32}(?:\.\d{1,32})?$/
const labels = {
  en: ['API available', 'Insufficient balance', 'Topped up', 'Granted', 'Not configured', 'Balance unavailable'],
  tr: ['API kullanılabilir', 'Bakiye yetersiz', 'Yüklenen', 'Hediye', 'Yapılandırılmadı', 'Bakiye okunamadı'],
  'zh-CN': ['API 可用', '余额不足', '充值余额', '赠送余额', '未配置', '无法获取余额'],
}

// DSH binds the credential to the configured origin. Do not override its
// connection or fall back to an ambient key after an origin mismatch.
export function balanceSource(ctx, locale, version) {
  return async signal => {
    const auth = ctx.get?.('deepseekAuth')
    const account = ctx.get?.('deepseekAccount')
    const spec = { consumer: 'dsh-usage', accepts: ['api-key'], billing: 'api-key', destination: { url: endpoint } }
    const candidate = auth?.candidates(spec)[0]
    if (candidate?.endpoint === endpoint && candidate.kind === 'api-key') {
      const grant = await candidate.resolve(signal)
      if (grant) {
        if (grant.endpoint !== endpoint || grant.kind !== 'api-key') return { error: 'unsupported' }
        const bearer = new Headers(grant.headers).get('authorization')
        if (!bearer?.startsWith('Bearer ')) return { error: 'unsupported' }
        return { key: bearer.slice(7) }
      }
    }
    signal.throwIfAborted()
    let wallets
    try {
      wallets = await account?.getBalance({ version, locale, timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 })
    } catch { return { error: 'walletFailed' } }
    return wallets ? { wallets } : { error: auth && candidate?.endpoint !== endpoint ? 'unsupported' : 'missing' }
  }
}

// Account wallets have neither an API availability flag nor an authoritative
// total. Do not infer either, even if both wallet types are present.
function fromWallets(wallets, locale, fail) {
  if (wallets.status !== 'ready') return fail('walletFailed')
  const balances = []
  const L = labels[locale] ?? labels.en
  const lines = []
  for (const [field, rows, label] of [['toppedUp', wallets.value, L[2]], ['granted', wallets.bonusWallets, L[3]]]) {
    if (!Array.isArray(rows) || rows.length > 2) return fail('malformed')
    for (const { currency, balance } of rows) {
      if (!['USD', 'CNY'].includes(currency) || typeof balance !== 'string' || !/^-?(?:\d{1,32}(?:\.\d{0,32})?|\.\d{1,32})(?:[Ee][+-]?\d{1,2})?$/.test(balance)) return fail('malformed')
      let row = balances.find(b => b.currency === currency)
      if (!row) balances.push(row = { currency, total: null, granted: null, toppedUp: null })
      if (row[field] !== null) return fail('malformed')
      row[field] = balance
      lines.push(`${currency} ${label}: ${balance}`)
    }
  }
  return balances.length ? { ok: true, error: null, available: null, balances, text: lines.join('\n') } : fail('empty')
}

export function normalizeBalance(payload, locale = 'en') {
  const { is_available: available, balance_infos: rows } = payload ?? {}
  if (typeof available !== 'boolean' || !Array.isArray(rows) || !rows.length || rows.length > 2) return null
  const balances = []
  const L = labels[locale] ?? labels.en
  const lines = [L[available ? 0 : 1]]
  for (const row of rows) {
    const { currency, total_balance: total, granted_balance: granted, topped_up_balance: toppedUp } = row ?? {}
    if (!['USD', 'CNY'].includes(currency) || balances.some(b => b.currency === currency) ||
        ![total, granted, toppedUp].every(v => typeof v === 'string' && decimal.test(v))) return null
    balances.push({ currency, total, granted, toppedUp })
    // Intl accepts exact decimal strings. Do not round-trip through binary floats.
    const fmt = new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 32 })
    lines.push(`${currency} ${fmt.format(total)} · ${L[2]} ${fmt.format(toppedUp)} · ${L[3]} ${fmt.format(granted)}`)
  }
  return { ok: true, error: null, available, balances, text: lines.join('\n') }
}

async function readBody(response) {
  let text = ''
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    text += chunk
    if (text.length > 16384) return null
  }
  try { return JSON.parse(text) } catch { return null }
}

export async function readBalance({ resolveKey, timeoutMs, signal, locale, request = fetch }) {
  const L = labels[locale] ?? labels.en
  const fail = error => ({ ok: false, error, available: null, balances: [], text: L[error === 'missing' ? 4 : 5] })
  const deadline = AbortSignal.timeout(Math.max(1, Math.floor(timeoutMs)))
  const abort = signal ? AbortSignal.any([signal, deadline]) : deadline
  let stage = 'credentials'
  const run = async () => {
    const { key, error, wallets } = await resolveKey(abort)
    if (wallets) return fromWallets(wallets, locale, fail)
    if (error === 'walletFailed') return fail('walletFailed')
    if (error === 'unsupported') return fail('unsupported')
    if (!key) return fail('missing')
    if (typeof key !== 'string' || !/^[\x21-\x7e]{1,512}$/.test(key)) return fail('unauthorized')
    abort.throwIfAborted()
    stage = 'network'
    const response = await request(endpoint, {
      method: 'GET', redirect: 'error', credentials: 'omit', cache: 'no-store', signal: abort,
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
    })
    if (response.status !== 200) {
      await response.body?.cancel()
      if ([401, 403].includes(response.status)) return fail('unauthorized')
      return fail(response.status === 429 ? 'rateLimited' : 'apiFailed')
    }
    return normalizeBalance(await readBody(response), locale) ?? fail('malformed')
  }
  // Include credential resolution in the deadline even if the service cannot be cancelled.
  let stop
  try {
    abort.throwIfAborted()
    const cancelled = new Promise(resolve => {
      stop = () => resolve(fail('timeout'))
      abort.addEventListener('abort', stop, { once: true })
    })
    return await Promise.race([run(), cancelled])
  } catch (error) {
    if (error?.code === 'INVALID_CREDENTIAL') return fail('unauthorized')
    return fail(abort.aborted || error?.cause?.code === 'UND_ERR_CONNECT_TIMEOUT' ? 'timeout' : stage)
  }
  finally { if (stop) abort.removeEventListener('abort', stop) }
}
