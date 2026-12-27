# dsh-usage v0.3.0 · Launch drafts

Drafts only. Publish the release only after tagging and verifying the package. Use **one** [Plugins discussion](https://github.com/deepseek-ai/deepseek-harness/discussions/2004), with either language or both in the same thread. If a project thread already exists, update it instead.

## 1. GitHub Release · English

### dsh-usage v0.3.0 | DeepSeek balances and a new Usage panel

How much quota is left, and when does it reset? Open **Usage** below the DeepSeek Harness composer to check without leaving your conversation.

- **DeepSeek:** See the official API balance, including topped-up and granted amounts, or view the wallets returned by your DSH sign-in. USD and CNY stay separate. No invented spending limits.
- **Codex and Antigravity:** Compare remaining percentages and reset countdowns. Open Settings for exact local times, individual refresh and provider visibility.
- **Safer recovery & Codex resets:** A slow provider no longer holds up the view. Last-known data is marked, and unverified Codex data cannot start a reset. Under Codex, click **Resets: N** to view available reset credits and redeem a specific credit through a two-step inline confirmation.
- **Languages:** English, Turkish and Simplified Chinese. Use `/kotalar` or `/usage` when the alias is free.

![Usage panel with synthetic balances and quotas](https://raw.githubusercontent.com/MrFaruk0/dsh-usage/main/docs/demo.png)

**Compatibility:** Targets DSH `^0.4.0-rc.1`. For DSH 0.3.0-rc.4, use v0.2.0. Download and extract the source, then choose the folder under **Plugins → Add plugin**. No npm publish or build step required.

[Setup and privacy](https://github.com/MrFaruk0/dsh-usage#readme) · [简体中文](https://github.com/MrFaruk0/dsh-usage/blob/main/README.zh-CN.md)

Independent, unofficial community plugin. Screenshots use synthetic data. Please redact account details and keys when reporting issues.

## 2. Plugins Discussion · English

### DSH | dsh-usage | Check DeepSeek balances and Codex & Antigravity quotas in the composer

> Unofficial project, independently developed and maintained by a community member. Not affiliated with or endorsed by DeepSeek, OpenAI or Google.

**Project:** https://github.com/MrFaruk0/dsh-usage

I built dsh-usage because I kept switching to a terminal just to see whether I could finish a task before my quota reset.

Click **Usage** below the composer to see remaining quota and time to reset alongside your DeepSeek balance. **Settings → Usage & limits** shows exact local times and lets you refresh or hide individual providers.

This is a Cordis bundle for DSH `^0.4.0-rc.1`. It registers a composer control and a Settings section. Owner-only Host RPCs read the local Codex and Antigravity CLIs and use DSH’s DeepSeek authorization or account service. No session-log analysis, telemetry or background polling. Codex resets require explicit confirmation.

**Try it:** Clone the repository, then choose the folder in **Plugins → Add plugin**. You can use just one provider. The UI supports English, Turkish and Simplified Chinese.

![Real UI with synthetic provider data; the reset confirmation is cancelled](https://raw.githubusercontent.com/MrFaruk0/dsh-usage/main/docs/demo.gif)

The demo uses fictional data. I’d especially appreciate feedback on narrow windows and quota groups that look different from these examples. Please leave account identifiers and keys out of screenshots.

## 3. 插件专区 · 简体中文

### DSH｜dsh-usage｜在输入框下方查看 DeepSeek 余额和 Codex、Antigravity 剩余额度

> 非官方项目，由社区成员独立开发和维护，与 DeepSeek、OpenAI 或 Google 无隶属关系，也未获得这些公司的官方背书。

**项目地址：** https://github.com/MrFaruk0/dsh-usage

以前写代码写到一半，想知道剩下的额度够不够用、还要多久才重置，我总得切到终端去查。于是我做了 dsh-usage，把这些信息放到了 DSH 的输入框下方。

点击 **用量**，就能看到各个时间窗口的剩余额度、重置倒计时和 DeepSeek 余额。进入 **设置 → 用量与限额**，还可以查看本地时区的具体重置时间，单独刷新某个服务商，或将它从弹出面板中隐藏。

插件基于 Cordis，适用于 DSH `^0.4.0-rc.1`，通过输入框和设置页的扩展插槽接入。仅所有者可调用的 Host RPC 负责读取本机 Codex 和 Antigravity CLI 的数据，并通过 DSH 的官方授权或账户服务获取 DeepSeek 余额。不分析会话日志，不收集遥测数据，也不在后台轮询。使用 Codex 重置机会前需要再次确认。

**安装：** 克隆仓库，在 **插件 → 添加插件** 中选择项目文件夹即可。只使用一个服务商也没问题。界面支持简体中文、英文和土耳其文。

![真实插件界面，数据均为虚构；演示中取消了重置操作](https://raw.githubusercontent.com/MrFaruk0/dsh-usage/main/docs/demo.gif)

欢迎反馈小窗口下的显示效果，或者你遇到的其他额度分组方式。分享截图前，请先隐去账户信息和密钥。

## 4. X · English

How much quota is left? When does it reset?

dsh-usage v0.3.0 puts DeepSeek balances and Codex + Antigravity limits right under the DeepSeek Harness composer.

EN / TR / 简体中文 · No telemetry · Unofficial, open source

https://github.com/MrFaruk0/dsh-usage

## 5. Architecture

The DSH Client mounts one React view in `conversation.input.left` and `settings.section`. The Host exposes three owner-only Typert methods. Each provider has its own in-flight promise, deadline and memory cache. The official API route is authorized for one fixed HTTPS URL; native account wallets stay behind the DSH account service. CLI reads use fixed arguments without a shell. Reset requests use a separate, non-retried path with an idempotency key. Only visibility preferences persist in the browser; DSH can retain slash-command results in session history.
