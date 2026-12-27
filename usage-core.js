// Local subscription usage readers for DSH.
//
// DeepSeek authorization is isolated in balance.js. Codex app-server uses the
// existing Codex sign-in and `agy usage --json` uses the existing Antigravity
// CLI sign-in. Both child processes receive a fixed argument list and are
// spawned without a shell.
import { spawn } from 'node:child_process'
import { normalizeLocale } from './options.js'
import { readBalance } from './balance.js'

// Keep in sync with package.json; test/package.test.js checks this.
export const VERSION = '0.3.0'

const DATE_TIME = {
  en: new Intl.DateTimeFormat('en-US', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }),
  tr: new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }),
  'zh-CN': new Intl.DateTimeFormat('zh-CN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }),
}

const LABELS = {
  en: {
    snapshot: 'Usage snapshot',
    codex: 'Codex',
    antigravity: 'Antigravity',
    plan: 'Plan',
    limitStatus: 'Limit status',
    spendControlReached: 'Spend control limit reached.',
    creditBalance: 'Credit balance',
    ordinaryUsageOff: 'Warning: ordinary usage is currently disabled by the backend.',
    unknown: 'unknown',
    unknownLower: 'unknown',
    noResetCredits: 'Reset credit: none',
    resetCredits: 'Reset credit: {count} available',
    resetCreditDefault: 'Reset credit',
    expires: 'expires',
    remaining: '{percent}% left',
    resets: 'resets {time}',
    readFailed: 'Could not read usage',
    errorMissing: 'CLI command not found',
    errorDisconnected: 'Sign in again',
    errorTimeout: 'Request timed out',
    errorEmpty: 'No usage data returned',
    errorFailed: 'Request failed',
    reset: 'Reset credit was used; eligible rate-limit windows were reset.',
    nothingToReset: 'There is no rate-limit window to reset right now; no credit was used.',
    noCredit: 'No reset credit is available.',
    alreadyRedeemed: 'This reset request was already completed.',
    unknownOutcome: 'Codex returned: {outcome}',
    noQuota: 'Codex did not return any quota windows',
    emptyUsage: 'agy usage returned an empty result',
    noGroups: 'agy usage did not return any quota groups',
  },
  tr: {
    snapshot: 'Kullanım anlık görüntüsü',
    codex: 'Codex',
    antigravity: 'Antigravity',
    plan: 'Plan',
    limitStatus: 'Limit durumu',
    spendControlReached: 'Harcama kontrolü sınırına ulaşılmış.',
    creditBalance: 'Kredi bakiyesi',
    ordinaryUsageOff: 'Uyarı: normal kullanım şu an backend tarafından kapalı.',
    unknown: 'bilinmiyor',
    unknownLower: 'bilinmiyor',
    noResetCredits: 'Reset hakkı: yok',
    resetCredits: 'Reset hakkı: {count} kullanılabilir',
    resetCreditDefault: 'Reset kredisi',
    expires: 'son kullanım',
    remaining: '%{percent} kaldı',
    resets: 'sıfırlanma {time}',
    readFailed: 'Kullanım bilgisi okunamadı',
    errorMissing: 'CLI komutu bulunamadı',
    errorDisconnected: 'Yeniden giriş yapın',
    errorTimeout: 'İstek zaman aşımına uğradı',
    errorEmpty: 'Kullanım verisi döndürülmedi',
    errorFailed: 'İstek başarısız oldu',
    reset: 'Reset kredisi kullanıldı; uygun limit pencereleri sıfırlandı.',
    nothingToReset: 'Şu an sıfırlanabilecek bir limit penceresi yok; kredi kullanılmadı.',
    noCredit: 'Kullanılabilir reset kredisi yok.',
    alreadyRedeemed: 'Bu reset isteği zaten tamamlanmıştı.',
    unknownOutcome: 'Codex yanıtı: {outcome}',
    noQuota: 'Codex kota penceresi döndürmedi',
    emptyUsage: 'agy usage boş sonuç döndürdü',
    noGroups: 'agy usage kota grubu döndürmedi',
  },
  'zh-CN': {
    snapshot: '用量快照',
    codex: 'Codex',
    antigravity: 'Antigravity',
    plan: '套餐',
    limitStatus: '限制状态',
    spendControlReached: '已达到消费控制上限。',
    creditBalance: '额度余额',
    ordinaryUsageOff: '警告：后端当前已禁用常规用量。',
    unknown: '未知',
    unknownLower: '未知',
    noResetCredits: '重置额度：无',
    resetCredits: '重置额度：{count} 可用',
    resetCreditDefault: '重置额度',
    expires: '到期时间',
    remaining: '剩余 {percent}%',
    resets: '{time} 重置',
    readFailed: '无法读取用量',
    errorMissing: '未找到 CLI 命令',
    errorDisconnected: '请重新登录',
    errorTimeout: '请求超时',
    errorEmpty: '未返回用量数据',
    errorFailed: '请求失败',
    reset: '已使用重置额度；符合条件的限流窗口已重置。',
    nothingToReset: '当前没有可重置的限流窗口；未使用额度。',
    noCredit: '没有可用的重置额度。',
    alreadyRedeemed: '此重置请求已完成。',
    unknownOutcome: 'Codex 返回：{outcome}',
    noQuota: 'Codex 未返回任何配额窗口',
    emptyUsage: 'agy usage 返回了空结果',
    noGroups: 'agy usage 未返回任何配额分组',
  },
}

const AUTH_ERROR_PATTERN = /\b(?:sign[ -]?in|log[ -]?in|logged out|signed out|not signed in|not logged in|unauthenticated|unauthorized|auth(?:entication|orization)? required|token expired|invalid[ _-]?grant|reauth(?:enticate)?|401)\b/i

function labels(locale) {
  return LABELS[normalizeLocale(locale)]
}

function formatUnixSeconds(seconds, locale = 'en') {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return null
  const date = new Date(seconds * 1000)
  return Number.isNaN(date.getTime()) ? null : DATE_TIME[normalizeLocale(locale)].format(date)
}

function formatIso(value, locale = 'en') {
  if (typeof value !== 'string' || !value.trim()) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : DATE_TIME[normalizeLocale(locale)].format(date)
}

function isoToUnix(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null
}

function childEnv(source = process.env) {
  const env = {}
  for (const [key, value] of Object.entries(source ?? {})) {
    if (key.toLowerCase() === 'deepseek_api_key' || value === undefined) continue
    env[key] = value
  }
  return env
}

function cliError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function abortError() {
  const error = cliError('aborted', 'command aborted')
  error.name = 'AbortError'
  return error
}

function isAuthError(text) {
  return typeof text === 'string' && AUTH_ERROR_PATTERN.test(text)
}

function sanitizeSpawnError(error) {
  if (error?.code === 'ENOENT') return cliError('missing', 'CLI command not found')
  return cliError('failed', 'command failed')
}

function sanitizeRpcError(error, fallbackMessage) {
  const code = typeof error?.code === 'number' || typeof error?.code === 'string' ? error.code : null
  const message = typeof error?.message === 'string' ? error.message : ''
  if (code === 401 || code === -32001 || isAuthError(message)) {
    return cliError('disconnected', 'Sign in again')
  }
  return cliError('failed', fallbackMessage)
}

function errorCode(error) {
  if (error?.code === 'ENOENT' || error?.code === 'missing') return 'missing'
  if (error?.code === 'disconnected') return 'disconnected'
  if (error?.code === 'timeout') return 'timeout'
  if (error?.code === 'empty') return 'empty'
  return 'failed'
}

function errorText(code, L) {
  if (code === 'missing') return L.errorMissing
  if (code === 'disconnected') return L.errorDisconnected
  if (code === 'timeout') return L.errorTimeout
  if (code === 'empty') return L.errorEmpty
  return L.errorFailed
}

export function runJsonCommand(binary, args, timeoutMs, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    let settled = false
    let stdout = ''
    let stderr = ''
    let child = null
    let timer = null
    const onAbort = () => finish(abortError())
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', onAbort)
      if (child) {
        try { child.kill() } catch {}
      }
      if (error) reject(error); else resolve(value)
    }
    try {
      child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: childEnv() })
    } catch (error) {
      finish(sanitizeSpawnError(error))
      return
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true })
    timer = setTimeout(() => finish(cliError('timeout', 'command timed out')), timeoutMs)
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      stdout += chunk
      if (stdout.length > 2_000_000) finish(cliError('failed', 'command output is too large'))
    })
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-2000) })
    child.on('error', error => finish(sanitizeSpawnError(error)))
    child.on('close', code => {
      if (settled) return
      if (code !== 0) {
        if (isAuthError(stderr)) return finish(cliError('disconnected', 'Sign in again'))
        const exitCode = Number.isInteger(code) ? code : 'unknown'
        return finish(cliError('failed', `command exited with code ${exitCode}`))
      }
      try { finish(null, JSON.parse(stdout.replace(/^\uFEFF/, '').trim())) }
      catch { finish(cliError('failed', 'command did not return JSON')) }
    })
  })
}

/**
 * One short-lived Codex app-server session for a single RPC. Codex owns the
 * OAuth refresh and the local app-server protocol; this function only speaks
 * JSON-RPC over stdio and never logs credentials.
 */
function codexRpc(binary, timeoutMs, method, params, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    let settled = false
    let buffer = ''
    let stderr = ''
    let child = null
    let timer = null
    const onAbort = () => finish(abortError())
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', onAbort)
      if (child) {
        try { child.stdin.end() } catch {}
        try { child.kill() } catch {}
      }
      if (error) reject(error); else resolve(value)
    }
    try {
      child = spawn(binary, ['app-server', '--stdio'], {
        stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env: childEnv(),
      })
    } catch (error) {
      finish(sanitizeSpawnError(error))
      return
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true })
    timer = setTimeout(() => finish(cliError('timeout', 'Codex app-server timed out')), timeoutMs)
    child.stdin.on('error', () => finish(cliError('failed', 'Codex input closed')))
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-2000) })
    child.on('error', error => finish(sanitizeSpawnError(error)))
    child.on('close', () => {
      if (settled) return
      if (isAuthError(stderr)) return finish(cliError('disconnected', 'Sign in again'))
      finish(cliError('failed', 'Codex app-server closed before replying'))
    })
    const send = message => {
      try { child.stdin.write(JSON.stringify(message) + '\n') }
      catch (error) { finish(sanitizeSpawnError(error)) }
    }
    let initialized = false
    const onLine = line => {
      if (settled || !line.trim()) return
      let message
      try { message = JSON.parse(line) } catch { return }
      if (!message || typeof message !== 'object') return
      if (message.id === 1 && !initialized) {
        if (message.error) return finish(sanitizeRpcError(message.error, 'Codex initialize error'))
        initialized = true
        send({ jsonrpc: '2.0', method: 'initialized' })
        send({ jsonrpc: '2.0', id: 2, method, params })
      } else if (message.id === 2 && initialized) {
        if (message.error) return finish(sanitizeRpcError(message.error, 'Codex RPC error'))
        finish(null, message.result)
      } else if (message.id !== undefined && typeof message.method === 'string') {
        send({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'Not supported by dsh-usage' } })
      }
    }
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      buffer += chunk
      let index
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index)
        buffer = buffer.slice(index + 1)
        onLine(line)
      }
      if (buffer.length > 4_000_000) finish(cliError('failed', 'Codex app-server response is too large'))
    })
    send({
      jsonrpc: '2.0', id: 1, method: 'initialize',
      params: {
        clientInfo: { name: 'dsh-usage', title: 'DSH Usage', version: VERSION },
        capabilities: { experimentalApi: true },
      },
    })
  })
}

export function windowLabel(minutes, locale = 'en') {
  const lang = normalizeLocale(locale)
  if (minutes === 300) {
    if (lang === 'tr') return '5 saatlik'
    if (lang === 'zh-CN') return '5 小时限额'
    return '5h limit'
  }
  if (minutes === 10080) {
    if (lang === 'tr') return 'Haftalık'
    if (lang === 'zh-CN') return '每周限额'
    return 'Weekly limit'
  }
  if (Number.isFinite(minutes)) {
    if (minutes % 1440 === 0) {
      const value = minutes / 1440
      if (lang === 'tr') return `${value} günlük`
      if (lang === 'zh-CN') return `${value} 天限额`
      return `${value}d limit`
    }
    if (minutes % 60 === 0) {
      const value = minutes / 60
      if (lang === 'tr') return `${value} saatlik`
      if (lang === 'zh-CN') return `${value} 小时限额`
      return `${value}h limit`
    }
    if (lang === 'tr') return `${minutes} dakikalık`
    if (lang === 'zh-CN') return `${minutes} 分钟限额`
    return `${minutes}m limit`
  }
  if (lang === 'tr') return 'Kota penceresi'
  if (lang === 'zh-CN') return '限额窗口'
  return 'Limit'
}

function codexWindow(id, window, fallbackLabel) {
  const used = typeof window?.usedPercent === 'number' ? window.usedPercent : null
  const remaining = used === null ? null : Math.max(0, Math.min(100, 100 - used))
  const minutes = typeof window?.windowDurationMins === 'number' ? window.windowDurationMins : null
  return {
    id,
    label: minutes === null ? fallbackLabel : windowLabel(minutes, 'en'),
    durationMinutes: minutes,
    usedPercent: used,
    remainingPercent: remaining,
    resetsAt: typeof window?.resetsAt === 'number' ? window.resetsAt : null,
  }
}

/**
 * Convert the rate-limit portion of a Codex app-server response into the
 * stable snapshot shape used by the Host and Client. Throws on empty data.
 */
export function normalizeCodexSnapshot(result, locale = 'en') {
  const lang = normalizeLocale(locale)
  const L = labels(lang)
  const snapshot = result?.rateLimits ?? result?.rateLimitsByLimitId?.codex ?? null
  const windows = []
  if (snapshot?.primary) windows.push(codexWindow('primary', snapshot.primary, '5h limit'))
  if (snapshot?.secondary) windows.push(codexWindow('secondary', snapshot.secondary, 'Weekly limit'))
  if (windows.length === 0) throw cliError('empty', L.noQuota)

  const resetSummary = result?.rateLimitResetCredits
  const resetCount = typeof resetSummary?.availableCount === 'number' ? resetSummary.availableCount : null
  const resetCredits = (Array.isArray(resetSummary?.credits) ? resetSummary.credits : [])
    .filter(credit => credit && credit.status === 'available')
    .map(credit => ({
      id: typeof credit.id === 'string' && credit.id.trim() ? credit.id : null,
      title: typeof credit.title === 'string' ? credit.title : null,
      description: typeof credit.description === 'string' ? credit.description : null,
      expiresAt: typeof credit.expiresAt === 'number' ? credit.expiresAt : null,
    }))

  const lines = []
  if (result?.ordinaryUsageAllowed === false) lines.push(L.ordinaryUsageOff)
  if (snapshot?.planType) lines.push(`${L.plan}: ${snapshot.planType}`)
  for (const window of windows) {
    const remaining = window.remainingPercent === null
      ? L.unknownLower
      : L.remaining.replace('{percent}', String(Math.round(window.remainingPercent)))
    let line = `${windowLabel(window.durationMinutes, lang)}: ${remaining}`
    const reset = formatUnixSeconds(window.resetsAt, lang)
    if (reset) line += ` — ${L.resets.replace('{time}', reset)}`
    lines.push(line)
  }
  if (snapshot?.rateLimitReachedType) lines.push(`${L.limitStatus}: ${snapshot.rateLimitReachedType}`)
  if (snapshot?.spendControlReached === true) lines.push(L.spendControlReached)
  if (snapshot?.credits?.hasCredits) lines.push(`${L.creditBalance}: ${snapshot.credits.balance ?? L.unknown}`)
  if (resetCount !== null) {
    if (resetCount === 0) lines.push(L.noResetCredits)
    else {
      lines.push(L.resetCredits.replace('{count}', String(resetCount)))
      for (const credit of resetCredits) {
        let detail = `  • ${credit.title || L.resetCreditDefault}`
        if (credit.description) detail += ` — ${credit.description}`
        const expires = formatUnixSeconds(credit.expiresAt, lang)
        if (expires) detail += ` (${L.expires} ${expires})`
        lines.push(detail)
      }
    }
  }

  return {
    ok: true,
    error: null,
    planType: typeof snapshot?.planType === 'string' ? snapshot.planType : null,
    windows,
    resetCount,
    canReset: resetCount !== null && resetCount > 0,
    resetCredits,
    text: lines.join('\n'),
  }
}

export function normalizeAntigravityPayload(payload, locale = 'en') {
  const lang = normalizeLocale(locale)
  const L = labels(lang)
  if (payload?.status && payload.status !== 'SUCCESS') {
    const raw = `${payload.status} ${typeof payload.response === 'string' ? payload.response : ''}`
    if (isAuthError(raw)) throw cliError('disconnected', 'Sign in again')
    throw cliError('failed', 'CLI returned a failed status')
  }
  const rawGroups = payload?.command?.data?.groups
  if (!Array.isArray(rawGroups) || rawGroups.length === 0) throw cliError('empty', L.noGroups)
  const groups = []
  const lines = []
  for (const group of rawGroups) {
    if (!group || typeof group.name !== 'string') continue
    const windows = []
    for (const bucket of Array.isArray(group.buckets) ? group.buckets : []) {
      if (!bucket) continue
      const fraction = typeof bucket.remaining_fraction === 'number' ? bucket.remaining_fraction : null
      const remaining = fraction === null ? null : Math.max(0, Math.min(100, fraction * 100))
      const minutes = bucket.window === 'weekly' ? 10080 : bucket.window === '5h' ? 300 : null
      windows.push({
        label: windowLabel(minutes, 'en'),
        window: typeof bucket.window === 'string' ? bucket.window : null,
        remainingPercent: remaining,
        resetsAt: isoToUnix(bucket.reset_time),
      })
    }
    if (windows.length === 0) continue
    groups.push({ name: group.name, windows })
    lines.push(`${group.name}:`)
    for (const window of windows) {
      const remaining = window.remainingPercent === null
        ? L.unknownLower
        : L.remaining.replace('{percent}', String(Math.round(window.remainingPercent)))
      const minutes = window.window === 'weekly' ? 10080 : window.window === '5h' ? 300 : null
      let line = `  • ${windowLabel(minutes, lang)}: ${remaining}`
      const reset = formatUnixSeconds(window.resetsAt, lang)
      if (reset) line += ` — ${L.resets.replace('{time}', reset)}`
      lines.push(line)
    }
  }
  if (groups.length === 0) throw cliError('empty', L.emptyUsage)
  return { ok: true, error: null, groups, text: lines.join('\n') }
}

export async function readCodex({ binary, timeoutMs, locale = 'en', signal }) {
  try {
    const result = await codexRpc(binary, timeoutMs, 'account/rateLimits/read', { excludeResetCreditDetails: false }, signal)
    return normalizeCodexSnapshot(result, locale)
  } catch (error) {
    const code = errorCode(error)
    const L = labels(locale)
    return {
      ok: false,
      error: code,
      planType: null,
      windows: [],
      resetCount: null,
      canReset: false,
      resetCredits: [],
      text: `${L.readFailed}: ${errorText(code, L)}`,
    }
  }
}

export async function readAntigravity({ binary, timeoutMs, locale = 'en', signal }) {
  try {
    const payload = await runJsonCommand(binary, ['usage', '--json'], timeoutMs, signal)
    return normalizeAntigravityPayload(payload, locale)
  } catch (error) {
    const code = errorCode(error)
    const L = labels(locale)
    return {
      ok: false,
      error: code,
      groups: [],
      text: `${L.readFailed}: ${errorText(code, L)}`,
    }
  }
}

export async function readWithRetry(attempt, timeoutMs, signal) {
  const deadline = Date.now() + timeoutMs
  const first = await attempt(timeoutMs)
  // Allow one transient startup failure, never a second full timeout.
  if (first.ok || signal?.aborted || ['missing', 'disconnected', 'unsupported', 'unauthorized', 'rateLimited', 'malformed'].includes(first.error) || deadline - Date.now() < 1200) return first
  await new Promise(resolve => setTimeout(resolve, 200))
  const remaining = deadline - Date.now()
  return !signal?.aborted && remaining >= 1000 ? attempt(remaining) : first
}

export function createUsageReader({ codexBinary, agyBinary, timeoutMs, locale, resolveKey }, readers = {
  codex: (ms, signal) => readCodex({ binary: codexBinary, timeoutMs: ms, locale, signal }),
  antigravity: (ms, signal) => readAntigravity({ binary: agyBinary, timeoutMs: ms, locale, signal }),
  deepseek: (ms, signal) => readBalance({ resolveKey, timeoutMs: ms, locale, signal }),
}) {
  let lifetime = new AbortController()
  const cache = new Map()
  const pending = new Map()
  const failed = new Set()

  async function readProvider(provider, mode) {
    if (!Object.hasOwn(readers, provider)) throw new Error('Unsupported provider')
    const cached = cache.get(provider)
    const age = cached ? Date.now() - cached.fetchedAt : Infinity
    if (mode === 'peek') return age < 300000 ? cached : null
    if (pending.has(provider)) return pending.get(provider)
    if (mode === 'normal' && age < 15000 && !failed.has(provider)) return cached
    const { signal } = lifetime
    const task = readWithRetry(ms => readers[provider](ms, signal), timeoutMs, signal).then(entry => {
      const result = { fetchedAt: Date.now(), entry }
      // A reset or disposal may have detached this read while it was running.
      if (pending.get(provider) !== task) throw new Error('Usage read invalidated')
      if (entry.ok) {
        cache.set(provider, result)
        failed.delete(provider)
      } else {
        failed.add(provider)
        if (['missing', 'unauthorized', 'unsupported', 'disconnected'].includes(entry.error)) cache.delete(provider)
      }
      return result
    }).finally(() => {
      if (pending.get(provider) === task) pending.delete(provider)
    })
    pending.set(provider, task)
    return task
  }

  async function read(refresh) {
    const mode = refresh ? 'force' : 'normal'
    const providers = Object.keys(readers)
    const results = await Promise.all(providers.map(provider => readProvider(provider, mode)))
    return {
      fetchedAt: Math.min(...results.map(result => result.fetchedAt)),
      ...Object.fromEntries(results.map(({ entry }, i) => [providers[i], entry])),
    }
  }

  function clear() {
    lifetime.abort()
    lifetime = new AbortController()
    cache.clear(); pending.clear(); failed.clear()
  }
  return { read, readProvider, clear }
}

export function renderUsageText(snapshot, locale = 'en') {
  const lang = normalizeLocale(locale)
  const L = labels(lang)
  const stamp = formatUnixSeconds(snapshot.fetchedAt / 1000, lang)
  return [
    `${L.snapshot}${stamp ? ' · ' + stamp : ''}`,
    ...(snapshot.deepseek ? ['', 'DeepSeek', snapshot.deepseek.text] : []),
    '',
    L.codex,
    snapshot.codex.text,
    '',
    L.antigravity,
    snapshot.antigravity.text,
  ].join('\n')
}

export function resetMessage(outcome, locale = 'en') {
  const lang = normalizeLocale(locale)
  const L = labels(lang)
  const messages = {
    reset: L.reset,
    nothingToReset: L.nothingToReset,
    noCredit: L.noCredit,
    alreadyRedeemed: L.alreadyRedeemed,
  }
  return messages[outcome] ?? L.unknownOutcome.replace('{outcome}', outcome)
}

export async function consumeCodexReset({ codexBinary, timeoutMs = 20000, idempotencyKey, creditId = null, locale = 'en', signal }) {
  const params = creditId ? { idempotencyKey, creditId } : { idempotencyKey }
  const outcome = await codexRpc(codexBinary, timeoutMs, 'account/rateLimitResetCredit/consume', params, signal)
  const value = ['reset', 'nothingToReset', 'noCredit', 'alreadyRedeemed'].includes(outcome?.outcome) ? outcome.outcome : 'unknown'
  return { outcome: value, message: resetMessage(value, locale) }
}
