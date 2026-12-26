import { createUsageReader, renderUsageText, consumeCodexReset } from './usage-core.js'
import { resolveOptions } from './options.js'
import { registerUsageRemote } from './remote.js'

export const name = 'dsh-usage'
export const inject = ['commands']

export function apply(ctx, rawConfig = {}) {
  const config = resolveOptions(rawConfig)
  const { codexBinary, timeoutMs, locale } = config
  const { read, readProvider, clear } = createUsageReader(config)

  async function consumeReset(idempotencyKey) {
    try {
      return await consumeCodexReset({ codexBinary, timeoutMs, idempotencyKey, locale })
    } finally { clear() }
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

  registerUsageRemote(ctx, { read, readProvider, consumeReset })
  return clear
}
