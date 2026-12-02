<div align="center">
  <img src="assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Antigravity 2.0 原生增强插件</strong></p>
  <p>13 种界面语言、上下文与用量统计、紧凑排版、会话分支与编辑、多账号切换、免 TUN 代理、多设备同步、SSH 与 WSL2 支持</p>
  <!-- plugin-badges:start -->
  <p>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/releases"><img src="https://img.shields.io/github/v/release/WhiteBr1ck/agy-powertools?label=Release&color=2563eb" height="20" alt="Release" /></a>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WhiteBr1ck/agy-powertools/ci.yml?label=CI" height="20" alt="CI" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/WhiteBr1ck/agy-powertools?label=License&color=16a34a" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Antigravity-2.35.x-0f172a" height="20" alt="Antigravity 2.35.x" />
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933" height="20" alt="Node.js >= 22.13" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL2-475569" height="20" alt="Platform" />
  </p>
  <!-- plugin-badges:end -->
  <p><strong>简体中文</strong> | <a href="docs/README_ZH_TW.md">繁體中文</a> | <a href="README_EN.md">English</a> | <a href="docs/README_FR.md">Français</a> | <a href="docs/README_JA.md">日本語</a> | <a href="docs/README_KO.md">한국어</a> | <a href="docs/README_DE.md">Deutsch</a> | <a href="docs/README_ES.md">Español</a> | <a href="docs/README_RU.md">Русский</a> | <a href="docs/README_VI.md">Tiếng Việt</a> | <a href="docs/README_PT_BR.md">Português (BR)</a> | <a href="docs/README_TR.md">Türkçe</a></p>
  <p>
    <a href="#界面预览">界面预览</a> |
    <a href="#主要功能">主要功能</a> |
    <a href="#安装与卸载">安装与卸载</a> |
    <a href="#配置说明">配置说明</a> |
    <a href="#更新日志">更新日志</a>
  </p>
</div>

<p align="center">
  <img src="docs/images/hero-workspace.png" alt="Agy Powertools 使用界面" width="100%" />
</p>

> 通过本机调试接口挂载在 Antigravity 2.0 内部，只读解析本地 SQLite 和 JSONL 会话记录，不修改客户端安装文件，也不打开外部网页。

---

## 界面预览

<table>
  <tr>
    <th width="50%">上下文、生成速度与双环额度</th>
    <th width="50%">右侧任务进度、当前额度与子智能体</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-composer.png" alt="上下文窗口、速度趋势与双环额度" width="100%" />
      <p>在输入框旁查看上下文拆解、近期吞吐折线图、同心双环 5 小时与周限额，外框可选显示剩余额度光环。</p>
    </td>
    <td>
      <img src="docs/images/card-overview-panel.png" alt="右侧任务进度、当前额度与子智能体" width="100%" />
      <p>实时解析步骤清单并展示 3D 粒子球、20 点阵进度条、当前额度与子智能体摘要，支持折叠与窄窗固定。</p>
    </td>
  </tr>
  <tr>
    <th>用量概览（浅色）</th>
    <th>用量概览（深色）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-dashboard-light.png" alt="用量概览浅色主题" width="100%" />
      <p>默认按本轮周限额周期统计请求次数、Token、缓存命中率、参考费用、53 周热力图和模型健康状态。</p>
    </td>
    <td>
      <img src="docs/images/card-dashboard-dark.png" alt="用量概览深色主题" width="100%" />
      <p>随客户端切换浅色和深色主题，对比各模型的 Token 与费用占比、缓存命中率和平均速度。</p>
    </td>
  </tr>
  <tr>
    <th>请求记录与缓存异常</th>
    <th>多账号切换与额度（默认关闭）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-requests.png" alt="请求记录与缓存异常" width="100%" />
      <p>按账号、设备、模型、会话和状态筛选单次请求，标出短间隔异常掉缓存和上下文压缩记录。</p>
    </td>
    <td>
      <img src="docs/images/card-accounts.png" alt="多账号切换与额度管理" width="100%" />
      <p>通过系统凭据管理器本地保存和切换多个 Google 账号，集中查看 5 小时和周限额。</p>
    </td>
  </tr>
  <tr>
    <th>分层设置与 13 种语言</th>
    <th>免 TUN 独立代理与自动检测（默认关闭）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-settings.png" alt="分层设置与多语言外观" width="100%" />
      <p>按 6 个分类整理设置并支持跨组搜索，提供 13 种界面语言、本地字体字重、紧凑排版与用户气泡着色。</p>
    </td>
    <td>
      <img src="docs/images/card-proxy.png" alt="免 TUN 独立代理与自动检测" width="100%" />
      <p>单独为 Antigravity 配置 HTTP 或 SOCKS5 代理，内置一键自动检测、连通性测试、强制 HTTP/1.1 与应用内更新。</p>
    </td>
  </tr>
  <tr>
    <th colspan="2">思维过程翻译与输入框意图预测（Beta，默认关闭）</th>
  </tr>
  <tr>
    <td colspan="2">
      <img src="docs/images/card-ai-assist.png" alt="思维过程双语翻译与输入框意图预测" width="100%" />
      <p>支持将思考块翻译为目标语言（默认跟随界面语言，内置免费翻译或自定义 AI 模型，保留代码块与标识符）；空闲空输入框按需显示下一步续写提示，按 Tab 填入。</p>
    </td>
  </tr>
</table>

---

## 主要功能

- **13 种界面语言**：支持简/繁中文、英、法、日、韩、德、西、俄、越、巴西葡语、土耳其语与泰语，翻译侧栏、菜单、权限弹窗、设置页与 Swarm 面板，不改动聊天正文和代码块，支持 `custom-i18n.json` 自定义词典热重载。
- **上下文、速度与双环额度**：在输入框旁查看上下文占用（含分类拆解、本步缓存复用、压缩次数与 Orchestrator 分模型进度）、速度码表（含近期吞吐折线图、首字延迟与会话参考费用）以及可选的 `5 小时 + 周限额` 同心双环指示器；支持静谧灰与仅图标样式。
- **本地用量看板与多设备同步**：左侧栏新增 `Powertools` 页面（支持标题栏快捷浮窗直接打开），合并桌面端与 `agy` CLI 用量（可按来源筛选或单独关闭合并），包含 53 周热力图、压缩请求计价、短间隔缓存异常标红、报错复制、16 种主流币种实时汇率与 `万/亿` 单位；可选通过共享目录或 SSH 汇总多设备统计（不同步聊天正文）。
- **紧凑排版、阶段汇报与全文检索**：保留客户端字号，收紧行高与间距；Agent 调工具时简短汇报进度，完成后自动折进顶部用时栏；增强原生放大镜搜索，同步检索历史对话正文、代码块与终端命令并跳转对应轮次。
- **会话分支、原位编辑与输入效率**：可从任意历史回答或菜单无损分支出新会话（支持含子智能体的会话）；点击已发消息直接在原位用原生输入框修改重发；支持粘贴长文本自动转 `.txt` 附件（默认关闭）、离线 Office 文档预览（`.xlsx` / `.csv` / `.tsv` / `.docx`，默认关闭）、拖入或粘贴超过 20 MB 本地文件自动转原生引用、拖拽文件夹创建项目，以及文件右键「打开方式 >」（含 `#L:C` 行号跳转）。
- **右侧概览增强与未读提醒**：右侧概览实时解析原生步骤清单，展示 3D 粒子球、20 点阵进度条、可折叠账号额度与单行子智能体统计，支持窄窗口固定图钉；后台对话完成时在窗口标题显示未读计数。
- **多账号切换与免 TUN 代理（均默认关闭）**：基于 Windows 凭据管理器、macOS 钥匙串或 Linux Secret Service 本地隔离并切换多个 Google 账号（支持耗尽自动切号与手动授权码登录兜底）；独立代理无需全局 TUN，内置一键自动检测、连通性测试与强制 HTTP/1.1。
- **SSH 远程与 WSL2 支持**：桌面端连 `SSH` 远端窗口时直接读取远端会话与用量统计，不需要在服务器装插件；Windows + WSL2 模式下自动处理跨系统 CDP 连接（兼容 NAT 和 Mirrored）、凭据隔离与重启。
- **实验性 AI 高级功能（默认关闭）**：在设置页「高级功能」中提供**子智能体 (Powertools)**（通过官方 MCP 将本地代码库任务委派给本机 OpenAI Codex 或自定义供应商模型，支持按当前会话隔离、划词引用追问、原生折叠工具组、四协议 SSE 流式输出、自动上下文压缩、停靠侧栏与全屏工作区及四协议原生联网搜索）、思维过程翻译（内置免登录免费翻译或自定义 AI 模型、双语对照、可选同步翻译步骤摘要）、新会话标题自动翻译、输入框 `Tab` 意图预测、输入框提示词增强（`Alt+Shift+E` 原位改写草稿并支持一键还原），以及兼容 OpenAI / OpenAI Responses / Anthropic / Gemini 四协议（支持直连 `http://` 与 `https://`）的自定义供应商管理。

---

## 没什么用的功能（但很帅）

<p align="center">
  <img src="docs/images/card-border-beam.webp" alt="工作时输入框流光预览" width="100%" />
</p>

<p align="center">
  <img src="docs/images/card-sidebar-beam.webp" alt="侧栏运行中会话流光预览" width="100%" />
</p>

- **工作时输入框流光（默认关闭）**：灵感来自 [border-beam-ios](https://github.com/ismnoiet/border-beam-ios)，基于圆角矩形 SDF 的轻量 WebGL 着色器。Agent 工作时沿输入框边框匀速旋转，结束后淡出停止渲染（空闲零占用）；内置 `Gemini`、`极光`、`炫彩`、`霓虹`、`主题色`、`额度色` 6 套配色与 `0.25x - 2.0x` 速度滑条。
- **侧栏运行中会话流光（默认关闭）**：围绕侧栏正在运行的会话显示流光提示，提供「底部扫光」、「内发光脉冲」和「外光晕脉冲」3 种动效，等待操作确认时自动切换为琥珀色，同样支持独立配色、无级调速与试用预览。

---

## 安装与卸载

> 环境要求：先安装并启动过一次 Antigravity。优先使用本机 Node.js `>= 22.13`，没有时自动使用客户端自带的 `agy-node`，无需 `npm install` 或管理员权限。

### 方式一：发给 Agent 自动安装（推荐）

把下面这段话直接发给 Antigravity 或其他可执行本地命令的 Agent：

> 请帮我安装 Agy Powertools：https://github.com/WhiteBr1ck/agy-powertools 。先阅读 README 和 docs/INSTALL_AGENT.md，使用项目提供的统一安装器，优先使用已有 Node.js 或 Antigravity 自带运行环境。保留其他插件、账户设置和聊天记录，不要强制退出当前客户端。安装后核对版本并告诉我结果；需要重启时最后提醒我。

详细步骤见 [Agent 安装指南](docs/INSTALL_AGENT.md)。

### 方式二：命令行安装

从 [Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) 下载最新 ZIP 解压（或克隆本仓库），在项目目录运行：

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

覆盖安装会保留已有设置，不会强制关闭客户端。完成当前任务后重启 Antigravity，左侧栏出现 **Powertools** 即可使用。macOS 正常打开原版 Antigravity 时若未检测到调试端口，插件会自动带参数重启一次生效（亦可在设置页生成 `~/Applications` 一次直启图标或改为手动重启）。

### 更新与卸载

> [!IMPORTANT]
> **v2.17.3 及更早版本升级提示**：由于 `v2.18.0+` 新增了顶层 `mcp_config.json`，旧版本内置校验器会拦截应用内热更新。请直接复制下方提示词发给 Agent 执行一次覆盖升级（保留全部设置、账号与聊天记录，详见 [#193](https://github.com/WhiteBr1ck/agy-powertools/issues/193)），`v2.19.1+` 已彻底修复跨版本热更新校验与悬浮弹窗关闭体验：
>
> ```text
> 请帮我覆盖升级 Agy Powertools 到最新版本：https://github.com/WhiteBr1ck/agy-powertools 。先阅读 README 和 docs/INSTALL_AGENT.md，使用项目统一安装器覆盖安装，保留已有设置、多账号和聊天记录，不要强制退出当前客户端；安装后核对版本号并提醒我重启。
> ```
>
> 如需手动升级，也可运行上方 `install.ps1` / `install.sh` 完成覆盖安装。

- **应用内更新**：打开 **Powertools -> 设置 -> 关于 -> 检查更新**，点击 **立即更新** 完成 SHA-256 校验与替换，启动失败会自动回滚旧版。
- **卸载**：运行 `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1`（Windows）或 `sh ./uninstall.sh`（macOS / Linux / WSL2）。末尾加 `--keep-settings` 可保留个人配置。卸载不会影响原有聊天记录、账号和其他插件。

---

## 配置说明

所有选项都在 **Powertools -> 设置** 的 6 个分类页签中实时生效并支持跨组搜索（底部支持配置导出、导入与恢复默认）。

<details>
<summary><strong>展开查看全部设置项、环境变量与数据目录</strong></summary>

### 常规与外观

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| 启用 Powertools | 开启 | 插件总开关；关闭后暂停所有界面增强，保留已保存设置 |
| 语言 | 跟随系统 | 支持 13 种界面语言（简/繁中、英、法、日、韩、德、西、俄、越、葡、土、泰） |
| 本地字体与字重 | 跟随客户端 | 按本地名或字体族搜索并设置界面与代码字体及字重，内置终端保持默认 |
| 紧凑排版 | 开启 | 收紧行高至 `1.4`、段落间距与工具行高，字号跟随客户端设置 |
| 用户消息气泡着色 | 关闭 | 为用户消息添加底色和细边框，支持强调色、5 套预设、自定义颜色与 `10%-100%` 混合强度 |
| 自定义样式 (CSS) | 关闭 | 统一单层 CSS 主题管理，内置「默认 / 暖纸书卷 / 莫兰迪矿物」并支持自定义主题独立 `.css` 文件、热重载、还原预设与一键复制 Agent 提示词 |
| 标题栏快捷概览 | 关闭 | 在窗口右上角标题栏显示 Powertools 快捷浮窗入口，无需离开当前会话 |

### 动效与侧栏

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| 动画帧率 | 跟随屏幕 | 可设为 15、24、30、45 或 60 FPS，控制 macOS 本地及 SSH 窗口中的状态动效、3D 小球和执行轨迹脉冲 |
| 工作时输入框流光 | 关闭 | Agent 工作时沿输入框边框旋转流光，支持 6 套配色、`0.25x - 2.0x` 调速与试用预览 |
| 输入框额度光环 | 关闭 | 沿输入框外框显示当前模型剩余额度，可选额度周期与语义彩色/静谧单色 |
| 侧栏运行中会话流光 | 关闭 | 运行中侧栏会话显示扫光或内外脉冲光效（等待确认切琥珀色），支持调速与隐藏原生四圆点 |
| 侧栏标题显示创建日期 | 关闭 | 在侧栏标题前显示浅灰等宽 `MM-DD` 创建日期，仅对无分组无原生副标题的行附带项目名，不修改原始标题 |
| 侧栏进行中会话监控分组 | 关闭 | 在侧栏顶部集中置顶显示运行中会话、子任务与等待确认提醒，空闲自动隐藏 |
| 项目默认显示会话数 | `默认 (6)` | 控制侧栏每个项目默认展示条数（`默认 (6)` / `1-10` / `全部展开`） |
| 任务栏未读提醒 | 开启 | 后台对话完成时在窗口与任务栏标题前显示 `(N)` 未读数，切回后消除 |
| 始终显示会话目录 / 保持概览 | 开启 | 多轮对话左侧常驻轮次目录，切换会话时保留右侧概览展开状态 |
| 窄窗口固定概览面板 | 关闭 | 窗口缩窄时保持右侧概览侧停不收起，也可通过概览标题栏图钉切换 |

### 统计与增强

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| 费用口径 / 计数单位 / 显示币种 | 标准价 / `K/M/B` / `USD` | 切换标准价或首发优惠、国际或中文 `万/亿` 单位，以及 16 种主流币种显示（USD/CNY/HKD/TWD/EUR/GBP/JPY/KRW/THB 等，自动拉取实时汇率） |
| 合并统计 Antigravity CLI 用量 | 开启 | 合并桌面端与 `agy` CLI 用量并支持按 `App` / `CLI` 来源筛选，切换后自动重算额度检查点 |
| 上下文圆环 / 速度与统计 | 开启 | 输入框旁显示上下文拆解圆环与速度码表（含近期吞吐折线图），支持静谧灰与仅图标模式 |
| 输入框额度指示器 | 关闭 | 在上下文圆环旁显示当前模型额度，支持 `自动`、`5 小时`、`周限额` 或 `5 小时 + 周限额` 同心双环 |
| 任务进度 / 概览显示账号额度 | 开启 / 关闭 | 右侧概览显示 3D 粒子球（可单独关闭）、点阵进度条、步骤清单与可折叠账号额度 |
| 子智能体统计 / 每轮用时 / 底栏统计 | 开启 / 开启 / 关闭 | 展示子智能体用量、已完成回复顶部用时（点击展开工具）及底部单轮统计 |
| 阶段汇报 / 并行检索与读取 | 开启 / 关闭 | 工作时汇报进展并在完成后折叠；可选引导模型同轮合并搜索和读取文件 |
| 主对话思考块默认展开 | 关闭 | 主对话中的思考块在生成期间及完成后保持展开，尊重手动折叠 |
| MCP 工具卡片完成后自动收起 | 关闭 | 全部原生 MCP 工具卡片完成后自动折叠，不收起运行中、等待审批、出错或手动展开的卡片 |
| 原生搜索支持全文检索 | 开启 | 在顶部原生搜索弹窗中同步检索对话正文、代码块与终端命令并跳转轮次 |
| 分支 / 编辑 / 文件右键 / SSH 粘贴 | 开启 | 原生分支、原位消息编辑、右键「打开方式 >」（含行号）与粘贴 `ssh` 命令解析 |
| 粘贴长文本自动转为附件 | 关闭 | 粘贴超过设定阈值（`1K-8K` 字符）的纯文本时自动转为会话私有 `.txt` 附件 |
| Office 文档预览 (Beta) | 关闭 | 在原生文件标签页与 Sidecar 面板离线预览 `.xlsx`、`.csv`、`.tsv` 与 `.docx`（搜索、分页、工作表切换、大纲与摘录引用） |
| 内置浏览器本地 HTML 预览 (Beta) | 关闭 | 在「对话与输入增强」中开启后，可通过地址栏旁的 HTML 按钮、文件右键菜单或直接在地址栏输入绝对路径或 `file://` URL 打开本机 `.html` 和 `.htm` 文件。预览链接使用随机令牌，可加载文件所在目录及其子目录中的资源，仅在本地窗口可用。 |
| 拖拽文件夹到侧边栏创建项目 | 开启 | 拖入本地文件夹直接创建或打开项目，可选自动置顶 |

### 账号与网络

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| 启用多账号切换 | 关闭 | 需确认风险提示；含侧栏切换器、列表/卡片视图与额度耗尽自动切号 |
| 启用独立代理（免 TUN） | 关闭 | 支持 HTTP / SOCKS5 / HTTPS、一键自动检测本机代理、连通性测试与强制 HTTP/1.1 |

### 系统与维护

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| macOS 冷启动自动重启 / 直启图标 | 开启 / 按需 | 无调试端口冷启动时自动带参重启一次，或按需生成 `~/Applications` 直启图标 |
| 上下文目标（实验性） | `默认` | 可选 `默认`、`256K`、`500K`、`1M`；`默认` 不改动客户端原生设置 |
| 多设备用量同步 | 关闭 | 通过共享目录或 SSH 汇总多设备用量统计（不同步聊天内容），支持隐私脱敏导出 |
| 配置迁移与重置 | - | 支持导入/导出 JSON 个人设置（不含代理凭据与账号密钥）及恢复默认 |
| 更新渠道 | `稳定版 (Stable)` | 在「关于」页签切换稳定版 (Stable) 或测试版 (Beta) 预发布渠道，切回稳定版不强制降级 |

### 高级功能（Beta）

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| 思维过程翻译 | 关闭 | 翻译思考过程折叠块，支持自选目标语言（默认跟随界面语言）、内置免费翻译或自定义 AI 模型、仅译文/双语对照及同步翻译步骤摘要 |
| 新会话标题自动翻译 | 关闭 | 自动将后续新建会话的外语标题翻译为目标语言（默认跟随界面语言）并直接重命名，不改动历史与手改标题 |
| 输入框意图预测 | 关闭 | 空闲且主输入框为空时在行内显示下一步续写提示，按 `Tab` 填入（需配置自定义 AI 模型） |
| 输入框提示词增强 (Beta) | 关闭 | 按 `Alt+Shift+E` 复用现有自定义供应商原位改写草稿，支持项目规则上下文与一键还原原文 |
| 子智能体 (Powertools) | 关闭 | 通过官方 MCP 将本地代码库任务委派给本机 OpenAI Codex 或自定义供应商模型，支持按会话隔离、划词引用、折叠工具组、四协议 SSE 流式与自动上下文压缩 |
| 自定义供应商与模型分配 | - | 支持 OpenAI / OpenAI Responses / Anthropic / Gemini 四协议（兼容 `http://` 与 `https://`），分别指定翻译、预测、提示词增强与子智能体模型 |

### 环境变量与文件路径

| 名称 / 路径 | 说明 |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | 使用独立客户端配置目录时指定自定义用户数据目录 |
| `ANTIGRAVITY_CLI_DATA_DIR` | 自定义 `agy` CLI 数据目录路径（默认自动合并 `~/.gemini/antigravity-cli`） |
| `ANTIGRAVITY_CDP_PORT_FILE` | 显式指定 `DevToolsActivePort` 绝对路径（兼容 `AGY_BROWSER_ACTIVE_PORT_FILE`） |
| `~/.gemini/config/plugins/agy-powertools/` | 插件程序与运行脚本安装目录 |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | 个人设置、账号记录、配额采样与参考单价缓存目录 |

</details>

---

## 社区伴生扩展

下列扩展由社区作者在独立仓库维护和发布，不包含在 Powertools 官方发行包内。它们通过约定边界（如以 `data-agy-ext-root` 标记自身注入节点）与 Powertools 协同运行；安装方式、兼容范围与问题反馈请以对应仓库说明为准，使用第三方扩展前请自行评估代码与风险。

- **[agy-supplier-models](https://github.com/holoiallo/agy-supplier-models)**（作者 [`@holoiallo`](https://github.com/holoiallo)，[Releases](https://github.com/holoiallo/agy-supplier-models/releases)）：独立安装的伴生插件，复用 Powertools 自定义供应商配置，将第三方模型接入原生模型选择器，用于在主对话中直连、调用工具及与原生模型混用。

---

## 更新日志

### v2.20.0-beta.7

**Beta 专项改进与性能加固**
- `translate` 全面加固翻译器与流式思考翻译：批量超时回退与全半角混合占位符还原（PR #266）、失败重试风暴防护 / 控制栏 DOM 稳定复用 / 清空缓存同步 LRU（PR #267）、替换模式悬停查看原文（PR #268）、防抖异步原子缓存落盘 / 流式尾部 `useCache: false` 与安全晋升 / 多段免费批量翻译（PR #269，感谢 @GavinYeow123），以及轻量级裸文件名与代码标识符防误翻保护（#270）
- `beta-ai` 解耦步骤与命令摘要翻译（`betaActivityTranslate`）为独立开关，在手动触发模式或关闭思考过程翻译时依然可独立生效（#271）
- `proxy` 加固 Keep-Alive HTTPS 代理隧道连接池、按代理作用域隔离的 TLS 会话复用，以及拆分连接与流式读取超时（PR #277，感谢 @Hi-Jiajun）
- `analytics` 为分析缓存（`db-events-cache.json`、`usage-history-cache.json`）新增分块异步原子写入，支持 Windows 原子重命名重试与优雅退出落盘（PR #278，感谢 @Hi-Jiajun）

**合并 v2.19.8 全部稳定改进**
- `paste` 支持 1-32 MiB 超大剪贴板纯文本异步落盘并以文件引用形式插入输入框（自动执行 14 天 / 256 MiB 清理），覆盖全部 13 种界面语言（PR #265，感谢 @LeonMinGod）
- `composer` 修复速率统计与折线图辅助/零输出请求过滤及亚秒级 `xxxms` 首字耗时，修复压缩后残留缓存占比条、超限错误环、1M 上下文 `<0.1%` 显示、对数刻度 `SpeedIcon`、思考 Token 缩进说明及等比缩放 SVG 悬停坐标偏移（PR #260、#261、#262，感谢 @GavinYeow123）
- `overview` 修复费用折线图压平、年度热力图缩放、未定价与 `__other__` 展示、`yesterday`/`24h` 汇总、失效筛选回退、超 10 万条请求栈溢出及模型枚举回填与兜底 ID；区分周额度 `expired` 与 `unstarted` 状态、新增定向 WAL / 有界同伴手动刷新、对齐概览与健康面板 `recorded`/`retryErrors`/`avgTps` 指标，并在隐藏或切离仪表盘标签页时暂停 15 秒轮询（PR #273、#274、#276、#275，感谢 @GavinYeow123）
- `session` 将 `telemetry` Token 总量对齐 SQLite `requests`、去重 `errorCount` 并在 `modelTimeMs` 中纳入非流式与检查点耗时，同时按 `mtimeMs:size` 缓存价表与汇率读取（#263，感谢 @GavinYeow123）
- `accounts` 自动切号在候选查询前后及倒计时执行前复核 `stillDepleted()`，并在单分组场景补充 `active` 回退（PR #259，感谢 @yulong-ge）
- `sidebar` 加固多标签页后台 `/btw` 侧边对话跟踪的 DOM / Fiber 识别与共享状态提供方清理（#272，感谢 @foreverchen9）

### v2.20.0-beta.6

**Beta 专项修复**
- `office` 修复本地桌面窗口上报 `sshKind === 'local'` 时在 Office 预览、本地 HTML 预览与提示词增强中被误判为远程 SSH 的问题，并在页面重载后重新探测宿主状态；恢复 Office 预览的原生链接打开、延迟同步与兜底挂载，同时防止点击或悬停非 Office 标签页时误触发预加载（PR #251，感谢 @we1jia）
- `ui` 修复设置页提示词增强自定义说明文本框上方约 220px 垂直空白（`.pt-enhance-meta { flex: none }`），并为三栏选择器适配 Codex 已保存推理强度保留与未配置模型提示（PR #255，感谢 @nyt999sq）

**合并 v2.19.7 全部稳定改进**
- `accounts` 自动切号新增触发额度分组筛选（`autoSwitchQuotaGroup`：`any` / `active` / `gemini` / `claude`），完整适配全部 13 种界面语言（#250，感谢 @Ceasers）
- `quota` 修复额度估算 `segDelta` 抖动/回弹重复计费问题，并加固 `cycleStartMs` 边界裁剪逻辑（#253，感谢 @fanchengliu）
- `sidebar` 侧栏「运行中」分组支持持续跟踪后台 `/btw` 任务并带节流状态检查与过期清理（#252，感谢 @Ceasers）；Beta AI 轮次运行检测收敛至当前会话，避免后台会话锁住空闲或新建对话（PR #257，感谢 @nyt999sq）
- `ui` 为输入框额度光环新增低干扰全周长背景轨道，并在窗口可见但失焦时将工作流光节流至约 20fps（#254，感谢 @axunhiro-source）；Windows 直连快捷方式启用 `windowsHide: false`（#256，感谢 @sfgawrgarf）
- `subagent` 新增 Codex `models_cache.json` 与 `[desktop]` 推理强度兜底读取（15 秒降级 TTL），并同步子智能体工作区实时 `phase` 状态（PR #255，感谢 @nyt999sq）

### v2.20.0-beta.5

**性能优化与 Beta 改进**
- `office` 消除 Office 离线预览性能瓶颈：将 XLSX 预览与搜索上限约束至前 256 列（避免稀疏 `XFD1000` 工作表导致 82 MB JSON 膨胀），新增 30 秒有界已校验 DOCX 缓存以消除分片时的 O(N^2) 磁盘读取与 SHA-256 重复哈希，单次解压 XLSX ZIP 条目，停止在每 500ms 心跳中重写 380 行样式表，并为原生与 Sidecar 预览新增 175ms 搜索防抖（#245，感谢 @GavinYeow123）
- `perf` 精选并加固 PR #239 的安全性能优化（感谢 @Hi-Jiajun）：基于字节偏移的增量 `transcript.jsonl` 解析（`fstatSync` 短读保护与 16 MiB 缓存上限）及 64 KB 头部块标题扫描；`p50` / `p90` / `last` 首字延迟（TTFT）分位数、按思考档位隔离缓存异常检测及 TTFT `stateValueSig` 刷新；增量 `'append'` 思考翻译 CDP 差量推送与双路有序免费翻译；带 `ino` / `bigint` 戳记的代理设置缓存；作用域隔离的 30 分钟 `temperature` 负缓存、官方 `api.openai.com` 的 `prompt_cache_key`、意图预测推理 `maxTokens: 1024`，以及通过统一 `#228` 推理强度开关关闭 Gemini 2.5 Flash 思考
- 合并 `v2.19.6` 全部稳定功能与修复（`平均首字` / `Avg TTFT` 列 PR #234、多设备同步与可选家庭组共享额度池 #237、Windows `agy-node.cmd` 与 `conhost.exe` 修复 PR #240 / #238、后端 / UI / i18n / 自动放行 / 代理修复 PR #241 / #242 / #243、子智能体 MCP 与 Codex 看门狗稳定性 #244 / #247、停靠子智能体浏览器遮挡修复 #248、转录搜索 / 数据库 LRU / 工作区上限 #245，以及 CDP / SSH / 重定向 / 启动器安全加固 #246）

### v2.20.0-beta.4

**新功能（Beta 预发布）**
- `subagent` 子智能体「执行模型」升级为三栏供应商 / 模型 / 思考级别选择器，支持为自定义供应商模型按四协议（OpenAI / Responses / Anthropic / Gemini）配置思考级别，优先读取接口能力元数据并在缺失时按模型族过滤可用档位（#228，感谢 @huangjinbo）
- `browser` 对话与输入增强新增默认关闭的「内置浏览器本地 HTML 预览 (Beta)」开关，在内置浏览器地址栏旁、`.html` 文件右键菜单及地址栏本地路径回车处提供入口，通过 128 位随机令牌受控回环路由安全预览本地 HTML 与同目录资源（#233，感谢 @meruchan0623）
- `stats` 速度码表折线图新增单次请求缓存命中率曲线（0%–100%）与底部双图例读数，长模型名不再遮挡序号，无缓存数据时自动降级为单曲线（PR #230，感谢 @qimengdunjia）
- `translate` 思考过程翻译与新会话标题自动翻译新增共享的「目标语言」选项，默认跟随界面语言，可单独指定目标语言并独立隔离缓存（PR #221，感谢 @Aegisir）
- `motion` macOS 端流光与动效新增默认「跟随屏幕」的「动画帧率」上限选项（15 / 24 / 30 / 45 / 60 FPS），统一节流状态动画与 3D 进度球以降低高刷屏 GPU 占用（PR #226，感谢 @F1yingWhite）

**改进与兼容性**
- `chat` 吸收 PR #219 改进：主对话思考块与 MCP 卡片自动折叠改用非冒泡 React `onClick` 并在可见浮层打开期间暂停扫描；MCP 自动收起下方新增「收起时机」子选项（默认 `完成后自动收起`，可选 `默认立即收起`，始终保护等待确认、出错与手动展开卡片，感谢 @soaringmz）
- `compat` 在主包 MutationObserver 与 DOM 扫描器（`native-ui` / `native-beta-ai` / `native-i18n`）中统一忽略 `[data-agy-ext-root]`（及 i18n `[translate="no"]`）节点，保障社区伴生扩展安全共存（感谢 @holoiallo）
- 合并 `v2.19.5` 全部稳定改动（泰语与 16 种全球主流币种 PR #232、保守后台额度同步 #231、设置页排版与字重统一 #225）

### v2.20.0-beta.3

**新功能（Beta 预发布）**
- `composer` 从系统文件管理器粘贴超过 20 MB 的本地文件时同样自动插入原生文件引用，支持大小文件混合粘贴并在附件上传期间切换会话时保留原草稿归属，同时排除差异评论框并补全断连报错提示（参考 PR #211 并做边界加固，感谢 @MayIHaveK）
- `chat` 对话增强新增两个默认关闭开关：「主对话思考块默认展开」（生成中与完成后保持展开，尊重手动折叠）与「MCP 工具卡片完成后自动收起」（覆盖全部原生 MCP 工具卡片，不折叠运行中、等待审批、出错或手动展开的卡片，#218，感谢 @soaringmz）
- `sidebar` 侧栏与布局新增默认关闭的「侧栏标题显示创建日期」开关，在侧栏标题前以同字号浅灰等宽数字显示 `MM-DD` 创建日期，在项目分组与已有原生副标题的行中自动隐去重复项目名，仅对无分组无副标题的孤立行附带项目名且不修改原始标题（基于 PR #216 调整视觉与去重逻辑，感谢 @xiaojinlucky）

**问题修复**
- 合并 `v2.19.4` 全部稳定修复（Windows 热更新 `/health` 超时渲染器复核与 PID 后置校验 PR #213、PowerShell `ConstrainedLanguage` 安装与凭据诊断 #210、3D 状态球在系统关闭动画时继续播放 #215）

### v2.20.0-beta.2

**新功能（Beta 预发布）**
- `analytics` 为本地、缓存、SSH 与多设备同步的请求事件补充 `App` / `CLI` 来源标记；检测到 CLI 记录时在概览与请求/错误列表显示来源筛选和行内徽章，并在「统计与进度」新增「合并统计 Antigravity CLI 用量」开关（默认开启，切换后自动重算额度检查点，#208，感谢 @zxc1518343069）
- `accounts` 多账号「添加账号」等待登录界面新增手动输入授权码兜底入口，复用原生 `authService` 切换至授权码模式并支持粘贴回调链接自动提取授权码，取消登录时自动恢复当前账号状态（#195，感谢 @xinjiajuan）
- `beta-ai` 高级功能新增默认关闭的「输入框提示词增强」（`Alt+Shift+E`），复用现有四协议自定义供应商原位改写草稿并支持一键还原原文；包含全字段截断前脱敏、独立默认关闭的最近对话开关、`.env*` 与符号链接读取边界及 fail-closed SSH 处理（参考 PR #196 并做安全加固，感谢 @nyt999sq）
- `office-preview` 对话增强新增默认关闭的「Office 文档预览 (Beta)」，支持在原生右侧文件标签页与 Sidecar 面板离线预览 `.xlsx`、`.csv`、`.tsv` 与 `.docx`（表内搜索、分页、工作表切换、目录大纲、缩放与摘录引用）；采用离屏先白名单净化再挂载、ZIP 双向头与实际解压字节限额及宿主工作区白名单校验（参考 PR #164 并做安全加固，感谢 @we1jia）

**问题修复**
- 合并 `v2.19.3` 全部稳定修复（`sync --disable` 与快照串行写保护 #180、未定价模型额度统计 #182、子智能体 `waitMs: 0`/`async: true` 与缺省 `cwd` 保护 #183）

### v2.20.0-beta.1

**新功能（Beta 预发布）**
- `custom-css` 推出统一单层「自定义样式 (CSS)」主题管理器：内置「默认」、「暖纸书卷」与「莫兰迪矿物」三套预设主题（感谢 @ningyanhui 在 PR #204 中的配色灵感），支持 `+ 新建` / `删除` 自定义主题、独立持久化 `.css` 文件、自动兼容迁移旧版 `custom.css`、`还原预设` 一键重置以及「复制 Agent 提示词」引导 AI 定制专属样式，全程不覆盖内置字体且保持无 DOM 冲突
- `i18n` 同步补全单层主题管理器全部 12 种语言文案与繁体中文转换

### v2.19.5

**新功能**
- `i18n` 新增泰语（`ไทย`，第 13 种界面语言），覆盖原生菜单、设置页、倒计时与思考翻译跳过检测（PR #232，感谢 @EEMEEMMEEx）
- `pricing` 扩展实时汇率显示至 16 种全球主流币种（`USD`、`CNY`、`HKD`、`TWD`、`EUR`、`GBP`、`JPY`、`KRW`、`THB`、`SGD`、`CAD`、`AUD`、`BRL`、`TRY`、`VND`、`RUB`），`JPY`/`KRW`/`VND` 自动按无小数位格式化并兼容旧 `fx-rate.json` 缓存（基于 PR #232 扩展，感谢 @EEMEEMMEEx）

**问题修复**
- `quota` 收紧后台额度同步策略：后台定时轮询、每轮对话结束与普通打开概览页均改为只读客户端 `language_server` 本地缓存，不再后台自动触发 `forceRefresh: true`；未开启额度相关显示/自动切号且未打开面板时停止后台轮询；手动刷新加入 30 秒冷却，耗尽自动切号核实加入 5 分钟冷却（#231，感谢 @xCube007）
- `ui` 统一设置页主行与子抽屉标题、滑条标签及说明文字的字号、字重与行距层级，避免 macOS 等平台下子项标签显得比父行更粗或排版拥挤（#225，感谢 @inkcoalw-arch）

### v2.19.4

**问题修复**
- `updates` 修复 Windows 应用内热更新在候选 Sidecar `/health` 超时时误判回滚的问题：超时后通过本地调试端口复核在线渲染器版本、脚本指纹与就绪状态，并在探测前后复核同一候选 Sidecar PID 与身份仍存活（参考 PR #213 并补充 PID 后置复核，感谢 @xiaojinlucky）
- `windows` 修复 PowerShell `ConstrainedLanguage` 受限模式下 `install.ps1` / `uninstall.ps1` 调用 `[Environment]::GetFolderPath` 报错的问题（改用 `$env:APPDATA` 与 `node --version`），并在 `credential-vault` 识别受限模式拒绝时输出脱敏诊断日志与界面提示（#210，感谢 @Ceasers）
- `progress` 3D 任务进度状态球在用户开启该选项后不再因 Windows 关闭系统动画（`prefers-reduced-motion`）而静默跳帧静态，同时保留窗口失焦/隐藏时的自动暂停（#215，感谢 @Myoontyee）

### v2.19.3

**问题修复**
- `sync` 修复 `scripts/sync.mjs` 使用 `set-dir --disable` 或 `add-ssh --disable` 时仍执行立即同步的问题；协调器现对快照写入做串行队列保护，并在写入前复核同步开关与配置版本（#180，感谢 @csszyft）
- `quota` 修复未收录在价表中的新模型请求被跳过导致 Token 与请求数漏计及误判远端缺口的问题；周期含未定价请求时仍保留 Token 估算并暂停美元估算，价表补齐后自动恢复（#182，感谢 @csszyft）
- `subagent` `external_worker_run` 支持 `waitMs: 0` 与 `async: true` 立即返回 `sessionId`，避免宿主串行派发 MCP 调用时多路子智能体排队等待；省略 `cwd` 时仅在所属会话工作区明确唯一时推断路径，不再回退至插件目录（#183，感谢 @GavinYeow123）

### v2.19.2

**新功能**
- `updates` 设置页「关于」新增「更新渠道」切换（稳定版 (Stable) / 测试版 (Beta)），内置完整 SemVer 2.0 预发布版本比对、按渠道隔离更新缓存、切回稳定版不强制降级，并在测试版更新卡片与悬浮条中展示简洁 Beta 标签
- `progress` 任务进度新增「显示 3D 状态球」（`progressOrb`）子开关，关闭后卸载 3D 粒子球画布并停止动画循环，同时保持标题栏布局无抖动（#205，感谢 @lkw0831）

**问题修复**
- `updates` 未开启免 TUN 代理且未配置环境变量代理时，自动回退读取操作系统代理（Windows / macOS / Linux）完成版本检查与更新包下载，系统代理不可达时自动降级直连（#203，感谢 @notsoabstract）
- `sidebar` 修复侧栏「进行中」分组悬停回复预览卡在 150ms 内快速移出或跨非会话行离开时偶发卡死不消失的问题，补充指针越界守卫与孤立浮卡清理（#207，感谢 @Hibioru421）
- `sidebar` 修复「隐藏原生四圆点」未隐藏进行中监控分组与运行中子任务/子智能体行原生旋转动画的问题（#202，感谢 @foreverchen9）
- `host` 为注入脚本新增 `bundleHash` 内容指纹校验，同版本覆盖安装后无需重启客户端即可触发在线界面热重载

### v2.19.1

**新功能**
- `custom-css` 常规与外观新增默认关闭的「自定义样式 (CSS)」编辑器，持久化保存本地 `custom.css`、更新插件不覆盖、4 秒热重载并提供恢复提示与 AI 定制提示词（#184 / PR #187，感谢 `@csszyft`）
- `subagent` 子智能体工作区新增划词悬浮「引用」按钮与底部追问引用标签、原生可折叠工具组、24 项详情 LRU 缓存及清理已完成记录按钮（PR #185，感谢 `@csszyft`）
- `subagent` 直连子智能体全面升级为四协议默认 SSE 流式输出（含首包/空闲心跳超时与瞬态重试），新增模型上下文目录与高水位/超限自动上下文压缩（PR #185，感谢 `@csszyft`）
- `turn-meta` 独立手动 `/compact` 轮次在用户消息气泡下方右对齐展示压缩统计与费用，并过滤空白/失败/429 生成以免污染压缩估算（PR #190，感谢 `@csszyft`）
- `updates` 设置页「关于」中的更新说明支持 12 种语言本地化展示，自动按需读取 `docs/README_<LANG>.md` 并保留双语回退（PR #198，感谢 `@nhattuan612`）

**问题修复**
- `update` 解耦跨版本更新包校验（`crossVersion`），透传更新失败提示不再卡死在「正在下载…」，新增 `update-worker.log` 与异常退出快速失败，并为下载中悬浮条补充关闭按钮（#177 / #193 / #197 / PR #191，感谢 `@jakero`）
- `subagent` 右侧概览与停靠辅助侧栏严格按当前会话隔离（切空会话自动隐藏、切回自动恢复并支持当前/全部切换），加固并发父会话归属判定，修复用户气泡圆角裁切与长 URL 横向溢出，并将引用与联网搜索图标改为内联 SVG
- `subagent` 修复 Windows npm 全局 `codex.exe` 垫片探测并补充 Store MSIX 权限提示（#176 / PR #186，感谢 `@GavinYeow123`）；移除硬编码 `maxTokens` 上限并防空推理输出（PR #178，感谢 `@csszyft`）；保留 Gemini `thoughtSignature` 与原生 `functionCall.id`（#181 / PR #194，感谢 `@BigApple12138`）；支持自定义供应商直连 `http://` 接口（#201）
- `ssh` / `translate` 补齐 `v2.19.0` 遗漏的 `reconnectSshWindow` 导出（#170 / PR #171，感谢 `@qimengdunjia`）、翻译器 `useCache`/`kind: 'title'` 参数及 Sidecar 设置同步与 `paths.home` 传递（PR #175，感谢 `@everlst`）
- `accounts` 加固 Windows 切号重启安全性（Junction/重解析点拦截、回执路径校验、`runSwitchExclusive` 互斥锁、Win32 `1168` 错误区分），支持重启前保留未发送输入框草稿并彻底移除 VBScript 依赖（#188 / PR #189，感谢 `@csszyft`）
- `ui` / `i18n` 修复请求记录表在韩语等语言下时间戳与模型列重叠（PR #199，感谢 `@jakero`），补全 WSL、终端快捷键与自动化空状态等 12 语原生界面翻译（PR #192，感谢 `@Assistest`），并修复标题栏快捷浮窗设置页底部卡片被压缩裁切的问题

**体验与性能优化**
- `settings` 高级功能页签按「翻译」与「辅助与代理」合并分组，消除单开关外层重复标题
- `updates` 后台自动检查更新保持零阻塞，更新说明按语言切换防旧闭包覆盖并对未命中结果做短期负缓存与并发去重

### v2.19.0

**新功能**
- `overview` 概览新增按项目/工作区用量分布环图与 28 格活动热力清单，支持按 Token、请求数与费用切换（PR #167，感谢 `@hankexu`）
- `ssh` Linux SSH 窗口支持远端多账号凭据加密备份、切换重连与按请求时段归属用量统计（#170 / PR #171，感谢 `@qimengdunjia`）
- `sidebar` 侧栏「进行中」置顶监控分组支持可选保留未读会话、拖拽或键盘调高及悬停回复预览（#165 / PR #172，感谢 `@FlowerOfFire`、`@openai0229`）
- `translate` 高级功能新增可选「新会话标题自动翻译」，直接调用本地原生接口重命名新会话且不覆盖历史与手改标题（PR #175，感谢 `@everlst`）
- `auto-allow` 统计与增强新增默认关闭的「自动允许权限审批」，支持授权范围与仅 Turbo 模式限制（PR #166，感谢 `@shusfun`）
- `windows` 免 TUN 代理新增 Windows 桌面一次直启快捷方式，双击直接注入代理与调试端口，免去冷启动后二次重启（#168，感谢 `@wuyi-levard`）
- `ui` 优化窄窗布局、页签内容横滑切换、统一浮卡收起动效与固定吸顶筛选栏（PR #162，感谢 `@ChouChiu`）

**问题修复**
- `subagent` 精简辅助侧栏顶栏仅保留标题与核心按钮，收窄内容列与输入框至 680px 对齐原生风格，并移除顶栏多余的「子智能体」页签
- `subagent` 修复 Codex 与直连子代理上下文窗口误算：实时读取 Codex rollout `last_token_usage` 与模型真实窗口，同时修正 Anthropic 分离缓存统计
- `subagent` 修复长任务子代理触发 3 分钟 MCP 超时的问题：后台任务解耦运行、默认 120s 优雅让出并支持 `waitOnly` 无缝续等，同时引入活跃流式空闲看门狗
- `quota` 修复新环境登录已消耗账号时额度估算偏低的问题：持久化周期远程消耗标记（超过 16 个检查点不丢失），放宽首采样远程判定，并在积累有效本机增量段后优先按真实增量推算
- `accounts` 修复侧栏账号浮层超过 3 个账号时卡片互相挤压重叠的问题（#173，感谢 `@onekuta`）
- `tooltip` 修复每轮底栏统计悬停弹窗移出后无法关闭的问题（#169，感谢 `@Hibioru421`）
- `motion` 用户手动开启的输入框与侧栏流光不再因 Windows 关闭系统动画效果而静止不动（#174，感谢 `@YttriumWillow`）
- `windows` 安装与热更新在中文/非 ASCII 用户名或 `agy-node.cmd` 失效时自动回退至本机纯 ASCII 路径 `node.exe`，解决 Sidecar 无法启动问题（#138，感谢 `@xyjddd`）

**性能优化**
- `motion` 窗口失焦或隐藏时自动暂停输入框流光与 3D 进度球渲染以降低后台资源占用（PR #162）
- `sidebar` 收窄悬停回复预览时的 DOM 观察范围，避免监听全页节点与重复触发布局计算

### v2.18.0
- **子智能体 (Powertools)（Beta，默认关闭）**：通过官方 MCP（`agy-powertools_external`）与渐进式 Skill 将本地代码库读写、测试与审查委派给本机 OpenAI Codex（自动探测独立 `codex` CLI 与 Windows Store / macOS `Codex Desktop` 内置二进制，按原始大小写动态拉取模型目录与单模型推理强度）或四协议自定义供应商模型；零 `PreInvocation` Hook，不增加常规对话额外 Token。
- **原生停靠侧栏、标签页与全屏工作区**：右侧概览新增 32px 单行 `子智能体 (Powertools)` 列表（带上下文圆环与精确模型名）；点击即可在原生辅助分栏中停靠查看并融入原生标签栏，或展开独立全屏工作区，复用原生 Markdown、折叠块与用户气泡展示思考过程、工具调用、`+X -Y` 文件变更、上下文圆环弹窗、生成速度、底部多轮续聊以及 Codex 终端接管命令复制。
- **工作区工具引擎与四协议原生联网搜索**：直连供应商子智能体支持行号读取、全局搜索、LCS 精确 diff 统计、单轮只读并行执行，以及 OpenAI / OpenAI Responses / Anthropic / Gemini 四协议原生联网搜索（不支持时自动降级缓存），会话状态按步原子持久化。

### v2.17.3
- **长文本粘贴转附件（#135）**：默认关闭，在「统计与增强」开启后可设阈值（`1,000`–`8,000` 字符）；粘贴大段日志或代码时自动转为 `.txt` 附件存放在会话私有目录，不写入项目工作区，超限或受限场景自动回退原生粘贴。
- **多设备用量同步（PR #140，感谢 `@oxibys`）**：默认关闭，在「系统与维护」支持通过共享目录或 SSH 汇总多设备用量与费用统计（不同步聊天内容），概览与请求页新增设备分布圆环和筛选，并提供 `scripts/sync.mjs` CLI。
- **本机代理自动检测（PR #155，感谢 `@x1han`）**：免 TUN 代理设置新增「自动检测」按钮，点击后异步探测系统代理、环境变量与常见本地端口并验证连通性，切换不同候选主机时自动清空旧认证信息。

### v2.17.2
- **任务进度面板更新（#139）**：实时解析原生 `update_steps` 步骤清单并与 `task.md` 共存，采用 3D 粒子球、20 点阵进度条和原生单色图标；有步骤清单时默认将工具调用收纳至底部点击展开。
- **统计上下文压缩请求（PR #161，感谢 `@csszyft`）**：将真实上下文压缩请求纳入用量、费用和额度估算，排除预填充对解码速度均值的影响，并在请求表中标注压缩标签。
- **浮窗与多语言更新（PR #142 / #143 / #149 / #156，#145，感谢 `@brhnshn`、`@Hi-Jiajun`、`@zhangr930103`、`@oxibys`）**：新增土耳其语支持至 12 种语言；速度浮窗新增近期吞吐折线图，上下文浮窗支持分段与图例双向悬停高亮；新增可选步骤与命令摘要翻译、`custom-i18n.json` 热重载与概览时间范围持久化（#160）。
- **稳定性与安全修复（#141 / #144 / #146 / #150 / #151 / #152 / #157，感谢 `@BlankXP`、`@xiaozixiaobei`）**：修复意图预测异常导致的伴生进程退出和推理模型兼容性；统一全仓原子文件写入与本地辅助页鉴权校验；GitHub API 限流时自动回退 Web Releases；修复代理重启熔断、macOS Helper 误判与侧栏运行流光状态同步。

### v2.17.1
- **输入框双环额度指示器（#136，感谢 `@CryingCamel`）**：额度周期新增 `5 小时 + 周限额` 选项，以同心双环按钮同时展示两项额度。
- **子智能体行与流光调速（#127 / #132，感谢 `@PIGzyj233`）**：修复嵌套子智能体展开按钮并新增悬停完整标题提示；输入框与侧栏流光新增 `0.25x - 2.0x` 速度滑条。
- **性能、多语言与 macOS 修复（#122 / #123 / #124 / #126 / #128 / #129，感谢 `@lnb-git`、`@weesrnp`、`@statertly-pixel`）**：新增磁盘增量 DB 事件缓存降低面板扫描耗时；新增巴西葡萄牙语支持至 11 种语言；修复更新缓存过期重试循环、macOS 一次直启异常与冷启动重启掉登录问题。

### v2.17.0
- **高级功能分组（Beta，默认关闭）**：新增思维过程翻译（内置免登录免费翻译与自定义 AI 流式翻译、双语对照）、输入框 `Tab` 意图预测，以及兼容 OpenAI / Responses / Anthropic / Gemini 四协议的自定义供应商管理。
- **底栏静谧指标与额度浮窗（#115 / #116）**：新增静谧灰、仅图标底栏模式与可选输入框额度指示器，点击展开紧凑账号额度浮窗。
- **窄窗口固定概览与设置体验（#114）**：新增窄窗口固定概览开关与顶栏图钉按钮；快捷浮窗与管理页记住上次打开的页签与设置分类。

<details>
<summary>查看历史版本（v2.10.0 - v2.16.14）</summary>

- **v2.16.14**：修复 Windows 切号凭据恢复超时（#120）与 WSL2 代理重启路径及环境变量透传（#113）；SSH 远端优先探测支持 `node:sqlite` 的 Node 22.5+ 运行时（PR #117，感谢 `@dubhe`）。
- **v2.16.13**：人民币计价改用后台自动汇率；修复 Antigravity 2.35.2 回复底部操作栏挂载（#111）与窄窗快捷浮窗宽度（#110，感谢 `@qimengdunjia`）；新增越南语支持（PR #112，感谢 `@nhattuan612`）。
- **v2.16.12**：设置页重构为分层分类与实时搜索；新增侧栏内/外脉冲流光样式、macOS 一次直启选项（#87/#101，感谢 `@puyialeng233-spec`）、Token 中文单位、人民币显示与多项安全稳定性加固。
- **v2.16.11**：修复 SOCKS5 代理崩溃、多账号凭据隔离、Windows `.gemini` 联接点更新、Node 24 `.lnk` 扫描与自定义字重偏移；放宽自定义词典长度上限并合并社区贡献（#83/#86/#94/#98，感谢 `@Hi-Jiajun`、`@Nazumeki`、`@mutezebra`）。
- **v2.16.10**：修复独立代理 HTTPS 隧道检查更新（#90，感谢 `@qimengdunjia`）与 Windows 输入法闪烁（#89）；新增配置导出/导入（#88）。
- **v2.16.9**：Windows 重启器改为静态 Node 脚本消除杀软误报；修正短流缓冲尾包导致的峰值速度虚高。
- **v2.16.8**：拖入超过 20 MB 本地文件自动转为原生文件引用（#46）；侧栏显示菜单翻译作用域隔离（PR #82，感谢 `@statertly-pixel`）。
- **v2.16.7**：新增法、日、韩、德、西、俄六语种模块化语言包（PR #80，感谢 `@oxibys`），修复 Windows Terminal 残留（#61）。
- **v2.16.0 - v2.16.6**：合并 `agy` CLI 用量统计、本地字体与字重设置、拖拽文件夹建项目、侧栏运行中监控分组与流光、每轮底栏统计与多项跨平台修复。
- **v2.15.0 - v2.15.2**：新增工作时输入框 WebGL 流光、标题栏快捷概览浮窗（#32，感谢 `@Hi-Jiajun`）、原生搜索全文检索（#24，感谢 `@wangbingnan136`）与文件右键动态「打开方式 >」。
- **v2.14.0 - v2.14.3**：适配 Antigravity 2.35.0、Windows + WSL2 后端支持（#21，感谢 `@Hopeless`）、修复多账号添加回退（#22/#23）与子智能体进度状态。
- **v2.13.0 - v2.13.9**：适配 Antigravity 2.34.0、多账号切换、免 TUN 独立代理、SSH 远端统计、NAS 路径右键菜单、缓存异常标红、繁體中文、输入框额度光环与用户消息气泡着色。
- **v2.10.0 - v2.12.10**：适配 Antigravity 2.32/2.33、应用内校验更新、组件声明缓存、原位消息编辑、上下文与速度双浮窗、任务栏未读数与本地文件右键菜单。

</details>

---

## 协议与链接

- **开源协议**：[MIT License](LICENSE)
- **问题反馈**：[GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues)（提交时请附上操作系统、Antigravity 版本和插件版本）
- **友情链接**：[LINUX DO](https://linux.do/) - 新的理想型社区
