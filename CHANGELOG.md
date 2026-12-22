# Changelog

All notable changes to this project are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project uses [Semantic Versioning](https://semver.org/).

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
