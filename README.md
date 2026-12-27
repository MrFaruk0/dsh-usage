# dsh-usage

English · [简体中文](README.zh-CN.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

**Check your DeepSeek balance and remaining Codex and Antigravity quotas without leaving the conversation.**

An unofficial, independently maintained [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) plugin. Not affiliated with DeepSeek, OpenAI or Google.

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/demo.png"><img src="docs/demo.gif" width="560" alt="The Usage panel shows separate balances and quota windows. The user opens a Codex reset confirmation and cancels."></picture></p>

[Still preview](docs/demo.png) · Real plugin components in a mock composer, with synthetic data only.

## Install

1. Check the compatibility table below. Clone the source into a directory you control:

   ```sh
   git clone https://github.com/MrFaruk0/dsh-usage.git
   ```

2. In DSH, open **Plugins → Add plugin**, choose the cloned `dsh-usage` folder and reload if prompted. DSH resolves dependencies. No build or npm publication is required.
3. Open **Usage** below the composer. The sliders button opens provider controls. **Settings → Usage & limits** shows full details, local reset dates, connection status and individual refresh controls.

For updates, review the changes, run `git pull --ff-only` in the checkout and restart DSH. This tracks `main`, which may be ahead of published releases. Do not bypass a DSH version warning.

## Compatibility and setup

Each provider is optional. Configure only the ones you use.

| Component | Requirement / verification |
| --- | --- |
| dsh-usage 0.3.0 | DSH `^0.4.0-rc.1`. Checked service contracts and slots on Windows with DSH 0.4.0-rc.1. UI tested in isolated Brave with mock RPC, not against live accounts. Other versions and operating systems unverified. |
| Older DSH | For DSH 0.3.0-rc.4 use [v0.2.0](https://github.com/MrFaruk0/dsh-usage/tree/v0.2.0) instead. |
| DeepSeek API | Configure the official API key under **Settings → Models**. DSH resolves the configured key reference (default `DEEPSEEK_API_KEY`) through its credential service. If using the environment, supply it securely to the DSH process before launch. Never paste a key into chat or plugin settings. |
| DeepSeek sign-in | Sign in under **Settings → Account**. When no official key is available, the native account service can return recharge and bonus wallets. It does not report an API availability flag or an authoritative total. |
| Codex | Install and sign in with `codex login`. Requires `codex app-server --stdio` with `account/rateLimits/read`. Reset actions require CLI support for `account/rateLimitResetCredit/consume`. |
| Antigravity | Sign in to the `agy` CLI. Check that `agy usage --json` works in the environment used by DSH. |

**Which balance is this?** An official API key takes precedence over sign-in. A rejected key is reported, not silently replaced with another account. The Host asks DSH to authorize only [GET /user/balance](https://api-docs.deepseek.com/api/get-user-balance/) at `https://api.deepseek.com`, with redirects disabled. A proxy or third-party model does not establish a DeepSeek balance. If a separate signed-in wallet is available, it is labelled as an account wallet. The plugin never infers billing from the selected model.

USD and CNY are displayed separately. Total, topped-up and granted amounts are decimal strings, not an estimated spending limit. **API available** means the API reported sufficient balance, not a service health check.

## Daily use

- Bars represent **remaining**, not used, quota. At 10% or less the value is highlighted. Durations and group names come from the CLIs. Hover the clock for the local reset date or open provider details.
- Refresh bypasses the 15-second freshness window and joins an ongoing read. Reopening can show the last successful read for up to five minutes. A failed refresh marks retained data as last known. Countdown updates are local; there is no background polling.
- **Show in Usage** controls the compact view, not the account. Hidden providers remain accessible in Settings and text commands. The browser saves only hidden provider IDs.
- Under Codex, click **Resets: N** to expand available reset credits. Click **Use** on a specific credit to open an inline confirmation; only **Yes, use** requests an irreversible Codex reset for that credit. Cancel or Escape backs out. No automatic spending or reset retries. After an uncertain result, check your credits first.
- `/kotalar` and `/usage` (if available) return an owner-only text snapshot without a model request. **DSH can save command results in session history**. Prefer the popover in sessions you share.

### Host options

Explicit plugin configuration overrides environment variables, then defaults. CLI paths are executable paths, not shell commands.

| Option | Environment | Default |
| --- | --- | --- |
| `codexBinary` | `DSH_USAGE_CODEX_BINARY` | `codex` |
| `agyBinary` | `DSH_USAGE_AGY_BINARY` | `agy` |
| `timeoutMs` | — | `20000` per provider, including at most one transient retry; minimum `3000` |
| `locale` | `DSH_USAGE_LOCALE` | `en` for command output; also `tr` and `zh-CN`. UI follows the DSH locale with English fallback. |

## Privacy and troubleshooting

The Host runs trusted local CLIs with fixed arguments and no shell. The CLIs contact their providers. DSH manages account credentials and expired sessions. The plugin does not read credential files, cookies or conversation logs, send completions, collect telemetry, or offer payment actions. Owner-only Typert RPCs carry display data, not keys or raw diagnostics. Successful snapshots are cached in process memory. See [Security](SECURITY.md).

| Symptom | Try |
| --- | --- |
| Missing button or provider | Check DSH compatibility, reload and open a new session. Check visibility and connection status in Settings. |
| Only DeepSeek fails after upgrading | Fully quit DSH (including the tray process), then reopen it. Refresh and browser reload do not replace a running v0.2 Host, whose RPC rejects the new provider. |
| Wallet unavailable | Check **Settings → Account** in DSH. The plugin uses that same wallet service and does not need a second key for sign-in. |
| CLI not found | Restart DSH after changing `PATH`, or set the binary override to a trusted absolute executable path. |
| Balance unavailable | Verify the official API origin and credential or sign in to DSH. On 401/403 check the key; on 429 wait before retrying. Missing data is not zero. |
| Last known / timeout | Refresh just that provider. A slow CLI does not block other rows. DSH's own wallet request can finish after the plugin's deadline. |
| No reset action | Codex must report an available credit and the snapshot must be verified. Antigravity resets are not supported. |
| `/usage` unavailable | Use `/kotalar`; another command may own the alias. |

## Development

Node.js 24: `npm ci`, `npm run check`, `npm test`. Tests use synthetic fixtures and mock authorization. Child-process tests may skip when pipes are forbidden.

Optional demo on Windows with Brave, Python 3 and Pillow:

```sh
npm install --prefix node_modules/demo-tools react@18 react-dom@18 playwright-core
node docs/capture-demo.mjs --all
```

Set `DSH_DEMO_BRAVE` to the Brave executable if installed elsewhere. The harness serves only local demo files on loopback, loads the real Client entry with synthetic remotes and uses a temporary browser profile. For the previous UI, run `node docs/capture-demo.mjs --before --rev 736da68` with Git history available.

[MIT](LICENSE). Please use synthetic data in issues, tests and screenshots.
