import { createUsageReader, renderUsageText, consumeCodexReset, VERSION } from './usage-core.js'
import { balanceSource } from './balance.js'
import { resolveOptions } from './options.js'
import { registerUsageRemote } from './remote.js'

export const name = 'dsh-usage'
export const inject = ['commands']

export function apply(ctx, rawConfig = {}) {
  const config = resolveOptions(rawConfig)
  const { codexBinary, timeoutMs, locale } = config
  const { read, readProvider, clear } = createUsageReader({ ...config, resolveKey: balanceSource(ctx, locale, VERSION) })

  async function consumeReset(idempotencyKey, creditId = null) {
    try {
      return await consumeCodexReset({ codexBinary, timeoutMs, idempotencyKey, creditId, locale })
    } finally { clear() }
  }

  if (ctx.commands) {
    const command = {
      name: 'kotalar',
      recordInput: false,
      description: locale === 'zh-CN' ? '查看 Codex 和 Antigravity 剩余额度及 DeepSeek 余额' : locale === 'tr'
        ? 'Codex ve Antigravity kalan kullanım haklarını ve DeepSeek bakiyesini göster'
        : 'Show remaining Codex and Antigravity quotas and DeepSeek balance',
      handler: async () => {
        if (ctx.invocation?.peer?.principal?.kind !== 'owner' || !ctx.invocation.peer.id) {
          return { kind: 'error', text: locale === 'tr' ? 'Yalnızca hesap sahibi görebilir.' : locale === 'zh-CN' ? '仅限所有者查看。' : 'Owner access required.' }
        }
        try {
          return { kind: 'success', text: renderUsageText(await read(true), locale) }
        } catch {
          return {
            kind: 'error',
            text: locale === 'zh-CN' ? '无法获取用量。请在设置中刷新后重试。' : locale === 'tr'
              ? 'Kullanım bilgisi okunamadı. Ayarlar → Kullanım ve limitler sayfasını yenileyip tekrar dene.'
              : 'Could not read usage. Refresh the Settings → Usage & limits page and try again.',
          }
        }
      },
    }
    ctx.effect(() => ctx.commands.register(command), 'dsh-usage /kotalar command')
    // find() requires a real agent. The global registry rejects duplicates;
    // agent-specific definitions always shadow the optional alias.
    if (ctx.commands.find) ctx.effect(() => {
      try { return ctx.commands.register({ ...command, name: 'usage' }) }
      catch (error) {
        if (!/already registered|duplicate/i.test(error?.message)) throw error
        return () => {}
      }
    }, 'dsh-usage optional /usage alias')
  }

  registerUsageRemote(ctx, { read, readProvider, consumeReset })
  return clear
}
