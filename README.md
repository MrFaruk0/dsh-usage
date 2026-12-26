# dsh-usage

[![CI](https://github.com/MrFaruk0/dsh-usage/actions/workflows/ci.yml/badge.svg)](https://github.com/MrFaruk0/dsh-usage/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-70dfcc.svg)](LICENSE)

**See your Codex and Antigravity quotas inside DeepSeek Harness — without leaving the conversation.**

<p align="center">
  <img src="docs/demo.gif" alt="Animated demo of dsh-usage: a Usage popover shows Codex and Antigravity windows and asks for confirmation before using a reset credit." width="860">
</p>

<p align="center"><sub>Animated product preview. Every value in it is synthetic demo data; the GIF is not a capture of a real account.</sub></p>

`dsh-usage` is a community bundle for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH). It reads quota information from the CLIs you are already signed in to and puts the result next to your composer.

## Features

- **A Usage popover in the composer.** The `Usage` button sits beside `Workspace Write`. Click it to see:
  - Codex remaining usage for each window Codex reports (such as 5-hour and weekly), plus reset times.
  - Available Codex reset credits, their titles and expiry, when Codex returns that information.
  - Antigravity quota groups and remaining usage for their windows, with reset times.
- **Settings → Usage & limits.** A wider text view of the same two providers.
- **`/kotalar` command.** Ask for a plain-text snapshot without sending a model prompt.
- **Explicit reset flow.** Using a Codex reset credit takes two separate clicks: *Use reset credit*, then *Yes, use credit*. **Cancel** or **Escape** spends nothing. Reset spending is never automatic.
- **English and Turkish interface strings**, plus configurable host text for `/kotalar` and reset results.

Each provider works independently. If one CLI is missing or signed out, that provider is reported as unavailable while the other can still load.

## Requirements

| Component | Requirement |
| --- | --- |
| DSH | Tested with **0.3.0-rc.4 on Windows**. The manifest declares `>=0.3.0-rc.1 <0.4.0`; other DSH versions and Linux/macOS are untested. |
| Codex (optional provider) | A working Codex CLI with `codex app-server --stdio` and an existing signed-in account. |
| Antigravity (optional provider) | A working `agy` CLI with `agy usage --json` and an existing signed-in account. |

The bundle uses DSH's pre-release Host, Client and Typert extension APIs. Treat those APIs, the two provider CLIs, and their quota response shapes as things that can change.

## Install from source

The package is not published to npm (`private: true`). Install the checkout as a local DSH plugin:

1. Clone the repository to a folder you control.

   ```powershell
   git clone https://github.com/MrFaruk0/dsh-usage.git
   ```

2. In DSH, open **Plugins → Add plugin** and choose the cloned `dsh-usage` folder.
3. If DSH asks to reload, allow it. Open a new session if the Usage button is not visible yet.
4. Click **Usage** under the composer and press **Refresh**.

DSH's plugin installer resolves the two runtime dependencies declared by the bundle. Node.js 24 was used for development and CI.

## Configure CLI paths

By default the plugin launches `codex` and `agy` from `PATH`. If a command is not on `PATH`, set its full path using an environment variable before starting DSH:

```powershell
$env:DSH_USAGE_CODEX_BINARY = 'C:\path\to\codex.exe'
$env:DSH_USAGE_AGY_BINARY = 'C:\path\to\agy.exe'
```

The same values can be supplied as `codexBinary` and `agyBinary` in the plugin's host configuration. Precedence is: explicit plugin config → environment variable → command on `PATH`. Paths are passed directly to `child_process.spawn`; they are never interpolated into a shell command.

| Option | Environment variable | Default | Notes |
| --- | --- | --- | --- |
| `codexBinary` | `DSH_USAGE_CODEX_BINARY` | `codex` | Codex CLI executable. |
| `agyBinary` | `DSH_USAGE_AGY_BINARY` | `agy` | Antigravity CLI executable. |
| `timeoutMs` | — | `20000` | Per-provider budget including one optional retry. Values below `3000` or non-numeric values fall back to the default. |
| `locale` | `DSH_USAGE_LOCALE` | `en` | `en` or `tr`. Controls host-generated text such as `/kotalar` and reset result messages. Interactive labels follow DSH's locale. |

## How it works

- The popover and Settings show each provider as it responds. Successful results are fresh for 15 seconds; on reopening, results under five minutes old appear with their read time while stale data refreshes. Refresh bypasses freshness but joins any active read. A failed refresh marks retained values as last known and disables reset for unverified Codex data.
- A read spawns a short-lived `codex app-server --stdio` process and performs the `account/rateLimits/read` JSON-RPC call. Antigravity is read with `agy usage --json`.
- A reset sends `account/rateLimitResetCredit/consume` with an idempotency key after the two-step UI confirmation.
- The Client bundle registers the composer popover, the Settings page and localized labels. It does not scrape the DOM or make network requests of its own.
- `usagehub.read`, `usagehub.readProvider` and `usagehub.consumeReset` accept owner-authorized calls only: the Host rejects callers whose invocation principal is not the DSH owner. There is no background polling or reset command exposed to agents.

The demo page in [docs/demo.html](docs/demo.html) is a standalone, synthetic illustration used to render the README GIF. It is not part of the runtime plugin and has no access to real data.

## Privacy and safety

- **No credential storage.** The plugin does not open, copy or store credential files or tokens. It asks your installed CLIs to read the account they are already signed in to.
- **Local processing.** The plugin does not send usage or account data to its own server; it has no telemetry and no external network client. The CLIs talk to their providers as they normally do.
- **Display data only.** The snapshot contains quota windows, reset timestamps, plan labels, reset-credit metadata and short CLI error strings. Nothing is persisted to disk by the plugin; the cache lives in process memory and is discarded by a reset or plugin reload.
- **Reset credits are irreversible and guarded.** Spending is possible only through the interactive, two-step confirmation. There is no auto-spend, no scheduled action and no agent tool for it. **Yes, use credit** is the only path that calls the provider.
- **This is not a quota-bypass tool.** It shows what your existing subscription entitlement and CLIs report.

Please keep tokens, credentials, account identifiers and unredacted CLI output out of issues and pull requests. Use synthetic values for screenshots and bug reports.

## Known limits

- Tested only on Windows 11 with DSH 0.3.0-rc.4. No claim is made for other platforms or unreleased DSH builds.
- **Unofficial and not affiliated** with DeepSeek, OpenAI or Google. `agy usage --json` and the Codex app-server RPCs are interfaces of those CLIs, not a compatibility guarantee. A CLI update can break a provider until this bundle is updated.
- Antigravity reset credits are not shown or spent. Its CLI does not expose a reset-credit action to this bundle.
- Labels such as `Gemini Models` or `Claude and GPT models` are provider-supplied group names and are displayed verbatim. Window labels are derived from the reported duration.
- The popover shows the data the CLI returns. When Codex omits reset-credit details, the interface says so instead of guessing.
- DSH is pre-release software. Plugin bundles depend on its extension APIs and should be checked after every DSH upgrade.

## Development

```powershell
npm ci
npm run check
npm test
```

Tests use Node's built-in test runner and synthetic fixtures only. They never call a real account, reset a credit or require Codex/Antigravity sign-in. A few tests that spawn child processes skip automatically when the environment forbids subprocess pipes.

Issue reports are welcome. Keep changes small and include a fixture or test for parser changes. Do not include real usage data or secrets.

## License

[MIT](LICENSE). `dsh-usage` is an independent community project, not an official DeepSeek bundle.
