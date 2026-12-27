# Changelog

All notable changes to this project are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project uses [Semantic Versioning](https://semver.org/).

## [0.3.0] - 2026-12-27

- Added official DeepSeek API balances and native signed-in wallet reads. USD and CNY stay separate; wallet-only responses do not imply API availability.
- Reworked the composer and Settings with remaining-quota bars, reset countdowns, exact local times, per-provider recovery, visibility preferences and keyboard navigation.
- Added an expandable Codex `Resets: N` credit list showing each available reset credit with its own `Use` action and inline confirmation (`creditId` passed to Codex when selected).
- Added Simplified Chinese, the optional `/usage` alias and a reproducible Brave demo with synthetic account data.
- Hardened error handling, child-process cancellation, owner authorization and reset confirmation tests. No new runtime dependencies.
- **Compatibility:** targets DSH `^0.4.0-rc.1` and the matching Typert protocol. For DSH 0.3 prereleases, stay on v0.2.0.

## [0.2.0] - 2026-12-26

### Changed

- Codex and Antigravity now display independently in the Usage popover and Settings, each with its own read time.
- Reopening shows cached limits for up to five minutes. Data older than 15 seconds refreshes in the background.
- Refresh keeps existing values visible and shares in-flight requests. Failed refreshes mark cached data as stale and disable reset if Codex data could not be verified.
- Each provider gets one timeout budget (20 seconds by default), including an optional retry.

### Fixed

- Pass the translator to Antigravity quota rows so the popover can render their reset times.

## [0.1.0] - 2026-12-22

First public release.

### Added

- A composer `Usage` popover showing Codex usage windows and reset credits, plus Antigravity quota groups and their windows.
- A Settings page for the same usage snapshot and the `/kotalar` slash command for a plain-text summary.
- A two-step confirmation flow for consuming an available Codex reset credit; no automatic spending path.
- English and Turkish interface strings, with a `locale` option for host-generated text.
- Configurable CLI paths through plugin options or `DSH_USAGE_CODEX_BINARY`, `DSH_USAGE_AGY_BINARY`, and `DSH_USAGE_LOCALE`.
- A synthetic demo page, animated GIF, unit tests and CI checks.

### Security

- Host remote operations reject non-owner callers.
- CLIs are launched directly with fixed arguments and without a shell.
- The plugin reads only provider usage data and stores no credentials itself.
