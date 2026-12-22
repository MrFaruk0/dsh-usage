import { readUsage, renderUsageText, consumeCodexReset } from './usage-core.js'
import { resolveOptions } from './options.js'
import { registerUsageRemote } from './remote.js'

export const name = 'dsh-usage'
export const inject = ['commands']

export function apply(ctx, rawConfig = {}) {
  const config = resolveOptions(rawConfig)
  const { codexBinary, agyBinary, timeoutMs, locale } = config
  let cache = null
  let cacheAt = 0

  async function read(refresh) {
    const now = Date.now()
    if (!refresh && cache && now - cacheAt < 15000) return cache
    cache = await readUsage({ codexBinary, agyBinary, timeoutMs, locale })
    cacheAt = now
    return cache
  }

  async function consumeReset(idempotencyKey) {
    const result = await consumeCodexReset({ codexBinary, timeoutMs, idempotencyKey, locale })
    cache = null
    return result
  }

  if (ctx.commands) {
    ctx.effect(() => ctx.commands.register({
      name: 'kotalar',
      description: locale === 'tr'
        ? 'Codex ve Antigravity kalan kullanım limitlerini göster'
        : 'Show remaining Codex and Antigravity usage limits',
      handler: async () => {
        try {
          return { kind: 'success', text: renderUsageText(await read(true), locale) }
        } catch {
          return {
            kind: 'error',
            text: locale === 'tr'
              ? 'Kullanım bilgisi okunamadı. Ayarlar → Kullanım ve limitler sayfasını yenileyip tekrar dene.'
              : 'Could not read usage. Refresh the Settings → Usage & limits page and try again.',
          }
        }
      },
    }), 'dsh-usage /kotalar command')
  }

  registerUsageRemote(ctx, { read, consumeReset })
  return () => { cache = null }
}
