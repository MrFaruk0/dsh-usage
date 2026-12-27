# dsh-usage

[English](README.md) · 简体中文 · [更新日志](CHANGELOG.md) · [安全策略](SECURITY.md)

**不用离开对话，就能查看 DeepSeek 余额、Codex 和 Antigravity 的剩余额度，以及距离下次重置还有多久。**

这是由社区独立开发和维护的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）非官方插件，与 DeepSeek、OpenAI 或 Google 无隶属关系。

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/demo.png"><img src="docs/demo.gif" width="560" alt="打开用量面板，查看余额与剩余额度，然后在 Codex 重置确认界面中取消操作。"></picture></p>

[查看静态截图](docs/demo.png) · 演示使用真实插件组件、模拟输入框和虚构数据，不含真实账户信息。

## 安装

1. 先核对下方的版本要求，再将仓库克隆到自己的目录：

   ```sh
   git clone https://github.com/MrFaruk0/dsh-usage.git
   ```

2. 在 DSH 中打开 **插件 → 添加插件**，选择刚克隆的 `dsh-usage` 文件夹。按提示重新加载。依赖由 DSH 解析，无需自行构建，也不需要从 npm 安装本插件。
3. 点击输入框下方的 **用量**。右上角的调节图标可打开服务商管理视图。也可以进入 **设置 → 用量与限额**，查看连接状态、具体重置时间，或单独刷新某个服务商。

更新前请先查看变更，在仓库目录中运行 `git pull --ff-only` 后重启 DSH。`main` 分支可能包含尚未发布的改动。请勿绕过版本兼容性提示。

## 兼容性与配置

各服务商互不依赖，只配置自己使用的即可。

| 组件 | 要求与验证范围 |
| --- | --- |
| dsh-usage 0.3.0 | 要求 DSH `^0.4.0-rc.1`。已在 Windows 上核对 DSH 0.4.0-rc.1 的服务接口和插槽。界面测试使用隔离的 Brave 环境和模拟 RPC，未连接真实账户。其他版本和操作系统尚未验证。 |
| 旧版 DSH | DSH 0.3.0-rc.4 用户请继续使用 [v0.2.0](https://github.com/MrFaruk0/dsh-usage/tree/v0.2.0)。 |
| DeepSeek API | 在 **设置 → 模型** 中配置官方 API 密钥。DSH 通过凭据服务解析密钥引用，默认名称为 `DEEPSEEK_API_KEY`。如需使用环境变量，请在启动 DSH 前安全地设置。不要把密钥粘贴到聊天或插件配置中。 |
| DeepSeek 账户 | 在 **设置 → 账户** 中登录。没有可用的官方 API 密钥时，插件可通过 DSH 的账户服务读取充值余额和赠送余额。该接口不提供权威总额或 API 可用状态。 |
| Codex | 安装 CLI 并运行 `codex login`。需要 `codex app-server --stdio` 支持 `account/rateLimits/read`。使用重置机会还需支持 `account/rateLimitResetCredit/consume`。 |
| Antigravity | 登录 `agy` CLI，并确认在 DSH 的运行环境中可以执行 `agy usage --json`。 |

**显示的是哪个账户？** 官方 API 密钥优先。若密钥被拒绝，插件会提示错误，不会悄悄切换到另一个账户。Host 仅向 DSH 请求授权访问 `https://api.deepseek.com` 的 [GET /user/balance](https://api-docs.deepseek.com/zh-cn/api/get-user-balance/)，不跟随重定向。通过代理或第三方使用 DeepSeek 模型，并不意味着可以查询该服务商的余额。若另外登录了 DeepSeek 账户，其余额会标为“账户钱包”。插件不会根据模型名称推断计费账户。

美元和人民币分开显示，不折算、不相加。金额按十进制字符串处理，保留小额余额，不虚构额度百分比。“API 可用”表示账户余额足以调用 API，不代表服务健康状态。

## 日常使用

- 进度条表示**剩余**而非已用额度。剩余不超过 10% 时会突出显示。时间窗口和分组来自 CLI。将鼠标悬停在时钟上或打开详情，可查看本地时区的重置日期和时间。
- 成功结果在 15 秒内可直接复用。重新打开面板时，可先显示不到 5 分钟的缓存。手动刷新会跳过新鲜度检查，但不会重复发起相同的进行中请求。刷新失败会标明“上次数据”。倒计时在本地更新，不在后台轮询。
- **在用量面板中显示** 只控制紧凑视图。设置页和文本命令仍会读取隐藏的服务商。浏览器只保存隐藏的服务商标识。
- 在 Codex 区域点击 **重置次数: N** 展开可用的重置机会列表。点击某一项旁的 **使用** 会展开确认框，仅点击 **确认使用** 才会发起不可撤销的 Codex 重置。点击 **取消** 或按 Escape 不会消耗次数。插件不会自动重置，也不会自动重试重置操作。若结果不确定，请先核对剩余次数。
- `/kotalar` 和 `/usage`（名称未被占用时）可直接返回文本摘要，不调用模型。仅所有者可用。**DSH 可能将命令结果保存在会话历史中**；共享会话时建议使用弹出面板。

### Host 选项

优先级：插件显式配置 → 环境变量 → 默认值。请填写可执行文件路径，不要填写 shell 命令。

| 选项 | 环境变量 | 默认值 |
| --- | --- | --- |
| `codexBinary` | `DSH_USAGE_CODEX_BINARY` | `codex` |
| `agyBinary` | `DSH_USAGE_AGY_BINARY` | `agy` |
| `timeoutMs` | 无 | 每个服务商 `20000` 毫秒，含最多一次瞬时错误重试，最小值为 `3000` |
| `locale` | `DSH_USAGE_LOCALE` | 命令输出默认为 `en`，也支持 `tr` 和 `zh-CN`。界面跟随 DSH 语言，缺少翻译时回退到英文。 |

## 隐私与常见问题

Host 以固定参数直接启动本机 CLI，不经过 shell。CLI 会访问各自的服务商。账户凭据及过期会话由 DSH 管理。插件不读取凭据文件、浏览器 Cookie 或会话日志，不发起模型生成请求，不收集遥测数据，也不提供充值或支付功能。仅所有者可调用的 Typert RPC 传输的是展示数据，不包含密钥和原始错误信息。成功结果缓存在进程内存中。详见[安全策略](SECURITY.md)。

| 问题 | 处理方法 |
| --- | --- |
| 找不到按钮或服务商 | 核对 DSH 版本，重新加载并新建会话。在设置中检查显示偏好和连接状态。 |
| 升级后只有 DeepSeek 刷新失败 | 请完全退出 DSH（包括托盘进程）后重新打开。刷新页面或用量数据不会重启旧版 Host；v0.2 的 RPC 不识别新增的服务商。 |
| 无法获取钱包余额 | 请检查 DSH 的 **设置 → 账户**。插件使用同一个钱包服务，登录账户后无需额外填写密钥。 |
| 找不到 CLI | 修改 `PATH` 后重启 DSH，或指定可信可执行文件的绝对路径。 |
| 无法获取余额 | 检查官方地址及密钥，或登录 DeepSeek 账户。遇到 401/403 请检查密钥，遇到 429 请稍后重试。缺少数据不等于余额为零。 |
| 显示上次数据或请求超时 | 单独刷新该服务商。某个 CLI 响应较慢不会阻塞其他行。插件超时后，DSH 自身的钱包请求可能仍在进行。 |
| 没有重置按钮 | Codex 必须返回可用次数，且数据已通过刷新验证。暂不支持 Antigravity 重置。 |
| `/usage` 不可用 | 请使用 `/kotalar`，别名可能已被其他命令占用。 |

## 开发

使用 Node.js 24，依次运行 `npm ci`、`npm run check`、`npm test`。测试使用模拟数据和授权服务。若环境禁止子进程管道，相关测试可能跳过。

如需在 Windows 上重新生成演示，请准备 Brave、Python 3 和 Pillow：

```sh
npm install --prefix node_modules/demo-tools react@18 react-dom@18 playwright-core
node docs/capture-demo.mjs --all
```

若 Brave 不在默认位置，请设置 `DSH_DEMO_BRAVE`。演示仅通过本机回环地址提供所需文件，使用临时浏览器配置和模拟服务加载真实客户端组件。

[MIT 许可证](LICENSE)。请在问题报告、测试和截图中使用虚构数据。
