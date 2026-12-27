// Resolve user-facing options without baking machine-specific paths into the package.

export const DEFAULT_TIMEOUT_MS = 20000
export const MIN_TIMEOUT_MS = 3000

export function normalizeLocale(value) {
  const raw = String(value ?? '').trim().toLowerCase()
  if (raw.startsWith('tr')) return 'tr'
  if (raw.startsWith('zh')) return 'zh-CN'
  return 'en'
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

/**
 * Precedence: explicit plugin config, environment variable, command on PATH.
 * The returned command is passed directly to child_process.spawn (never a shell).
 */
export function resolveOptions(rawConfig = {}, env = process.env) {
  const input = rawConfig ?? {}
  const timeout = Number(input.timeoutMs)
  return {
    codexBinary: firstNonEmpty(input.codexBinary, env.DSH_USAGE_CODEX_BINARY, 'codex'),
    agyBinary: firstNonEmpty(input.agyBinary, env.DSH_USAGE_AGY_BINARY, 'agy'),
    timeoutMs: Number.isFinite(timeout) && timeout >= MIN_TIMEOUT_MS ? timeout : DEFAULT_TIMEOUT_MS,
    locale: normalizeLocale(input.locale ?? env.DSH_USAGE_LOCALE),
  }
}
