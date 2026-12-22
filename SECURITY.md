# Security policy

## Supported versions

The latest published release in the `0.1.x` line receives security fixes.

## Report a vulnerability privately

Please use **GitHub private vulnerability reporting** from the repository's **Security** tab. Do not open a public issue for a vulnerability.

Include, where possible:

- the affected `dsh-usage` version and your DSH version;
- your operating system;
- a minimal reproduction using **synthetic** quota data;
- the impact and any suggested mitigation.

Never include access tokens, credential files, OAuth material, account identifiers or unredacted CLI output. If you cannot access private reporting, open a small public issue asking for a private channel and leave the details out until one is arranged.

## Scope

In scope: code in this repository, including option resolution, child-process invocation, the Host remote's owner authorization, reset-credit confirmation logic, and the Client bundle.

Out of scope: vulnerabilities in the Codex CLI, the Antigravity CLI, DeepSeek Harness itself, or the providers' services. Report those to their respective maintainers. If a problem in this bundle depends on one of those components, mention it clearly in your report.

## Security model in brief

- Only the DSH owner principal may call the usage remote operations.
- The plugin does not read or store credential files itself; it relies on the existing sign-ins of the CLIs it launches. Those CLIs necessarily use their own stored credentials.
- CLI executables are spawned directly with fixed arguments, without a shell.
- Reset spending is available only through the interactive two-step confirmation in the Client. There is no automatic reset, scheduled action or agent tool.
- Usage snapshots are cached in process memory for 15 seconds and are not persisted to disk.
