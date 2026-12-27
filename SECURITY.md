# Security policy

## Supported versions

Report issues in the latest published release or the current development branch.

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
- DeepSeek API credentials are resolved through DSH on the Host for the exact official HTTPS destination. Redirects are disabled. No generic model keys, cookies, private account grants or credential files are read. Signed-in account wallets come from the native account service, which manages its own expiry and sign-out policy.
- The plugin caches successful reads in Host memory (15 seconds fresh, less than five minutes for reopening). Browser storage holds only hidden provider IDs. DSH can retain slash-command results, including balance amounts, in session history. Use the popover instead in a shared session.
- The Client confirmation protects against accidental use, not a compromised owner or malicious installed code. Install only trusted bundles and CLI executables. No automatic retries for a reset. After a timeout, check the account before trying again.
