// Local subscription usage readers for DSH.
//
// No credentials are read, copied or stored here. Codex app-server uses the
// existing Codex sign-in and `agy usage --json` uses the existing Antigravity
// CLI sign-in. Both child processes receive a fixed argument list and are
// spawned without a shell.
import { spawn } from 'node:child_process'
import { normalizeLocale } from './options.js'

// Keep in sync with package.json; test/package.test.js checks this.
export const VERSION = '0.2.0'

const DATE_TIME = {
  en: new Intl.DateTimeFormat('en-US', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }),
  tr: new Intl.DateTimeFormat('tr-TR', {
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
    readFailed: 'Could not read usage',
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
    readFailed: 'Kullanım bilgisi okunamadı',
    reset: 'Reset kredisi kullanıldı; uygun limit pencereleri sıfırlandı.',
    nothingToReset: 'Şu an sıfırlanabilecek bir limit penceresi yok; kredi kullanılmadı.',
    noCredit: 'Kullanılabilir reset kredisi yok.',
    alreadyRedeemed: 'Bu reset isteği zaten tamamlanmıştı.',
    unknownOutcome: 'Codex yanıtı: {outcome}',
    noQuota: 'Codex kota penceresi döndürmedi',
    emptyUsage: 'agy usage boş sonuç döndürdü',
    noGroups: 'agy usage kota grubu döndürmedi',
  },
}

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

function shortError(error) {
  const text = error && typeof error.message === 'string' ? error.message : String(error ?? 'unknown error')
  return text.replace(/\s+/g, ' ').trim().slice(0, 320) || 'unknown error'
}

export function runJsonCommand(binary, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false
    let stdout = ''
    let stderr = ''
    const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { child.kill() } catch {}
      if (error) reject(error); else resolve(value)
    }
    const timer = setTimeout(() => finish(new Error('command timed out')), timeoutMs)
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      stdout += chunk
      if (stdout.length > 2_000_000) finish(new Error('command output is too large'))
    })
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-2000) })
    child.on('error', error => finish(error))
    child.on('close', code => {
      if (settled) return
      if (code !== 0) return finish(new Error(`command exited with code ${code}${stderr.trim() ? ': ' + stderr.trim().slice(-200) : ''}`))
      try { finish(null, JSON.parse(stdout.replace(/^\uFEFF/, '').trim())) }
      catch (error) { finish(new Error('command did not return JSON: ' + shortError(error))) }
    })
  })
}

/**
 * One short-lived Codex app-server session for a single RPC. Codex owns the
 * OAuth refresh and the local app-server protocol; this function only speaks
 * JSON-RPC over stdio and never logs credentials.
 */
function codexRpc(binary, timeoutMs, method, params) {
  return new Promise((resolve, reject) => {
    let settled = false
    let buffer = ''
    let stderr = ''
    const child = spawn(binary, ['app-server', '--stdio'], {
      stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
    })
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { child.stdin.end() } catch {}
      try { child.kill() } catch {}
      if (error) reject(error); else resolve(value)
    }
    const timer = setTimeout(() => finish(new Error('Codex app-server timed out')), timeoutMs)
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-2000) })
    child.on('error', error => finish(error))
    child.on('close', () => {
      if (!settled) finish(new Error('Codex app-server closed before replying' + (stderr.trim() ? ': ' + stderr.trim().slice(-200) : '')))
    })
    const send = message => {
      try { child.stdin.write(JSON.stringify(message) + '\n') }
      catch (error) { finish(error) }
    }
    const onLine = line => {
      if (!line.trim()) return
      let message
      try { message = JSON.parse(line) } catch { return }
      if (message.id === 1) {
        if (message.error) return finish(new Error('Codex initialize error: ' + (message.error.message || 'unknown')))
        send({ jsonrpc: '2.0', method: 'initialized' })
        send({ jsonrpc: '2.0', id: 2, method, params })
      } else if (message.id === 2) {
        if (message.error) return finish(new Error(message.error.message || 'Codex RPC error'))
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
      if (buffer.length > 4_000_000) finish(new Error('Codex app-server response is too large'))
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
  if (minutes === 300) return lang === 'tr' ? '5 saatlik' : '5h limit'
  if (minutes === 10080) return lang === 'tr' ? 'Haftalık' : 'Weekly limit'
  if (Number.isFinite(minutes)) {
    if (minutes % 1440 === 0) return `${minutes / 1440}${lang === 'tr' ? ' günlük' : 'd limit'}`
    if (minutes % 60 === 0) return `${minutes / 60}${lang === 'tr' ? ' saatlik' : 'h limit'}`
    return `${minutes}${lang === 'tr' ? ' dakikalık' : 'm limit'}`
  }
  return lang === 'tr' ? 'Kota penceresi' : 'Limit'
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
  if (windows.length === 0) throw new Error(L.noQuota)

  const resetSummary = result?.rateLimitResetCredits
  const resetCount = typeof resetSummary?.availableCount === 'number' ? resetSummary.availableCount : null
  const resetCredits = (Array.isArray(resetSummary?.credits) ? resetSummary.credits : [])
    .filter(credit => credit && credit.status === 'available')
    .map(credit => ({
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
      : lang === 'tr'
        ? `%${Math.round(window.remainingPercent)} kaldı`
        : `${Math.round(window.remainingPercent)}% left`
    let line = `${windowLabel(window.durationMinutes, lang)}: ${remaining}`
    const reset = formatUnixSeconds(window.resetsAt, lang)
    if (reset) line += lang === 'tr' ? ` — sıfırlanma ${reset}` : ` — resets ${reset}`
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
        if (expires) detail += lang === 'tr' ? ` (${L.expires} ${expires})` : ` (${L.expires} ${expires})`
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
    throw new Error(String(payload.response || payload.status).slice(0, 240))
  }
  const rawGroups = payload?.command?.data?.groups
  if (!Array.isArray(rawGroups) || rawGroups.length === 0) throw new Error(L.noGroups)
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
        : lang === 'tr'
          ? `%${Math.round(window.remainingPercent)} kaldı`
          : `${Math.round(window.remainingPercent)}% left`
      const minutes = window.window === 'weekly' ? 10080 : window.window === '5h' ? 300 : null
      let line = `  • ${windowLabel(minutes, lang)}: ${remaining}`
      const reset = formatUnixSeconds(window.resetsAt, lang)
      if (reset) line += lang === 'tr' ? ` — sıfırlanma ${reset}` : ` — resets ${reset}`
      lines.push(line)
    }
  }
  if (groups.length === 0) throw new Error(L.emptyUsage)
  return { ok: true, error: null, groups, text: lines.join('\n') }
}

async function readCodex({ binary, timeoutMs, locale = 'en' }) {
  try {
    const result = await codexRpc(binary, timeoutMs, 'account/rateLimits/read', { excludeResetCreditDetails: false })
    return normalizeCodexSnapshot(result, locale)
  } catch (error) {
    return {
      ok: false,
      error: shortError(error),
      planType: null,
      windows: [],
      resetCount: null,
      canReset: false,
      resetCredits: [],
      text: labels(locale).readFailed + ': ' + shortError(error),
    }
  }
}

async function readAntigravity({ binary, timeoutMs, locale = 'en' }) {
  try {
    const payload = await runJsonCommand(binary, ['usage', '--json'], timeoutMs)
    return normalizeAntigravityPayload(payload, locale)
  } catch (error) {
    return {
      ok: false,
      error: shortError(error),
      groups: [],
      text: labels(locale).readFailed + ': ' + shortError(error),
    }
  }
}

export async function readWithRetry(attempt, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  const first = await attempt(timeoutMs)
  // Allow one transient startup failure, never a second full timeout.
  if (first.ok || deadline - Date.now() < 1200) return first
  await new Promise(resolve => setTimeout(resolve, 200))
  const remaining = deadline - Date.now()
  return remaining >= 1000 ? attempt(remaining) : first
}

export function createUsageReader({ codexBinary, agyBinary, timeoutMs, locale }, readers = {
  codex: ms => readCodex({ binary: codexBinary, timeoutMs: ms, locale }),
  antigravity: ms => readAntigravity({ binary: agyBinary, timeoutMs: ms, locale }),
}) {
  const cache = new Map()
  const pending = new Map()
  const failed = new Set()

  async function readProvider(provider, mode) {
    const cached = cache.get(provider)
    const age = cached ? Date.now() - cached.fetchedAt : Infinity
    if (mode === 'peek') return age < 300000 ? cached : null
    if (pending.has(provider)) return pending.get(provider)
    if (mode === 'normal' && age < 15000 && !failed.has(provider)) return cached
    const task = readWithRetry(readers[provider], timeoutMs).then(entry => {
      const result = { fetchedAt: Date.now(), entry }
      // A reset or disposal may have detached this read while it was running.
      if (pending.get(provider) !== task) throw new Error('Usage read invalidated')
      if (entry.ok) {
        cache.set(provider, result)
        failed.delete(provider)
      } else failed.add(provider)
      return result
    }).finally(() => {
      if (pending.get(provider) === task) pending.delete(provider)
    })
    pending.set(provider, task)
    return task
  }

  async function read(refresh) {
    const mode = refresh ? 'force' : 'normal'
    const [codex, antigravity] = await Promise.all([
      readProvider('codex', mode), readProvider('antigravity', mode),
    ])
    return { fetchedAt: Math.min(codex.fetchedAt, antigravity.fetchedAt), codex: codex.entry, antigravity: antigravity.entry }
  }

  function clear() { cache.clear(); pending.clear(); failed.clear() }
  return { read, readProvider, clear }
}

export function renderUsageText(snapshot, locale = 'en') {
  const lang = normalizeLocale(locale)
  const L = labels(lang)
  const stamp = formatUnixSeconds(snapshot.fetchedAt / 1000, lang)
  return [
    `${L.snapshot}${stamp ? ' · ' + stamp : ''}`,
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

export async function consumeCodexReset({ codexBinary, timeoutMs = 20000, idempotencyKey, locale = 'en' }) {
  const outcome = await codexRpc(codexBinary, timeoutMs, 'account/rateLimitResetCredit/consume', { idempotencyKey })
  const value = typeof outcome?.outcome === 'string' ? outcome.outcome : 'unknown'
  return { outcome: value, message: resetMessage(value, locale) }
}
