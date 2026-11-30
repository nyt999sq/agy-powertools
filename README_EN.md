<div align="center">
  <img src="assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Native enhancement plugin for Antigravity 2.0</strong></p>
  <p>12 UI languages, context &amp; usage stats, compact layout, session branching &amp; editing, multi-account switching, no-TUN proxy, multi-device sync, SSH &amp; WSL2 support</p>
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
  <p><a href="README.md">简体中文</a> | <a href="docs/README_ZH_TW.md">繁體中文</a> | <strong>English</strong> | <a href="docs/README_FR.md">Français</a> | <a href="docs/README_JA.md">日本語</a> | <a href="docs/README_KO.md">한국어</a> | <a href="docs/README_DE.md">Deutsch</a> | <a href="docs/README_ES.md">Español</a> | <a href="docs/README_RU.md">Русский</a> | <a href="docs/README_VI.md">Tiếng Việt</a> | <a href="docs/README_PT_BR.md">Português (BR)</a> | <a href="docs/README_TR.md">Türkçe</a></p>
  <p>
    <a href="#screenshots">Screenshots</a> |
    <a href="#features">Features</a> |
    <a href="#installation">Installation</a> |
    <a href="#configuration">Configuration</a> |
    <a href="#changelog">Changelog</a>
  </p>
</div>

<p align="center">
  <img src="docs/images/hero-workspace.png" alt="Agy Powertools workspace" width="100%" />
</p>

> Attaches to Antigravity 2.0 over the local debugging interface and reads local SQLite and JSONL session files in read-only mode. It does not patch client installation files or open external web pages.

---

## Screenshots

<table>
  <tr>
    <th width="50%">Context, Speed &amp; Dual-Ring Quota</th>
    <th width="50%">Overview Progress, Quota &amp; Subagents</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-composer.png" alt="Context window, speed sparkline, and dual-ring quota" width="100%" />
      <p>Inspect context breakdown, recent throughput sparkline, and concentric 5h + weekly quota rings next to the model selector, with an optional perimeter quota halo.</p>
    </td>
    <td>
      <img src="docs/images/card-overview-panel.png" alt="Overview task progress, quota, and subagents" width="100%" />
      <p>Parses live step checklists with a 3D particle orb, 20-dot pill progress bar, collapsible quotas, narrow-window pin, and single-line subagent summaries.</p>
    </td>
  </tr>
  <tr>
    <th>Usage Overview (Light)</th>
    <th>Usage Overview (Dark)</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-dashboard-light.png" alt="Usage overview in light theme" width="100%" />
      <p>Defaults to the current weekly quota cycle, displaying request counts, tokens, cache hit rate, estimated cost, a 53-week heatmap, and model health.</p>
    </td>
    <td>
      <img src="docs/images/card-dashboard-dark.png" alt="Usage overview in dark theme" width="100%" />
      <p>Follows the client light and dark themes, comparing token share, cost share, cache hit rate, and speed across models.</p>
    </td>
  </tr>
  <tr>
    <th>Requests &amp; Cache Anomalies</th>
    <th>Multi-Account &amp; Quota Manager (Off by default)</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-requests.png" alt="Request events and cache anomalies" width="100%" />
      <p>Filter requests by account, device, model, conversation, and status, flagging short-interval cache drops and context compactions.</p>
    </td>
    <td>
      <img src="docs/images/card-accounts.png" alt="Multi-account switching and quota management" width="100%" />
      <p>Store and switch multiple Google accounts locally via OS native keyrings, with 5-hour and weekly quota views in one place.</p>
    </td>
  </tr>
  <tr>
    <th>Categorized Settings &amp; 12 Languages</th>
    <th>No-TUN Proxy &amp; Auto-Detect (Off by default)</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-settings.png" alt="Categorized settings and 12 UI languages" width="100%" />
      <p>Six categorized tabs with cross-category live search, 12 interface languages, local font and weight controls, compact layout, and user bubble tinting.</p>
    </td>
    <td>
      <img src="docs/images/card-proxy.png" alt="No-TUN application proxy with auto-detection" width="100%" />
      <p>Route only Antigravity through HTTP or SOCKS5 with one-click local proxy auto-detection, connectivity checks, Force HTTP/1.1, and in-app updates.</p>
    </td>
  </tr>
  <tr>
    <th colspan="2">Thinking Translation &amp; Composer Intent Prediction (Beta, off by default)</th>
  </tr>
  <tr>
    <td colspan="2">
      <img src="docs/images/card-ai-assist.png" alt="Bilingual thinking translation and Tab intent prediction" width="100%" />
      <p>Translates thinking blocks into your UI language (built-in free translation or custom AI models while keeping code blocks intact), and displays inline Tab follow-up suggestions in idle empty composers.</p>
    </td>
  </tr>
</table>

---

## Features

- **12 UI languages**: Supports Simplified/Traditional Chinese, English, French, Japanese, Korean, German, Spanish, Russian, Vietnamese, Brazilian Portuguese, and Turkish across menus, dialogs, settings, and Swarm panels while leaving chat text and code blocks untouched; supports hot-reloading `custom-i18n.json`.
- **Context, speed, and dual-ring quota**: Adds a context usage ring (category breakdown, step cache reuse, compaction count, and Orchestrator per-model bars), a speed dial (14-request throughput sparkline, TTFT, and estimated session cost), and an optional concentric `5h + Weekly` quota indicator next to the composer, with muted-gray and icon-only styles.
- **Local usage dashboard and multi-device sync**: Adds a `Powertools` sidebar page (and optional titlebar quick popover) combining Desktop and `agy` CLI usage, with a 53-week heatmap, compaction accounting, short-interval cache drop flags, one-click error copy, USD/CNY live exchange rates, and optional shared-folder or SSH multi-device aggregation (never syncing chat bodies).
- **Compact layout, stage updates, and full-text search**: Tightens line height and spacing while keeping your client font size; reports short progress updates during multi-step tool runs and folds them into the top duration header when finished; extends the native search picker to match message bodies, code blocks, and commands.
- **Session branching, inline editing, and input helpers**: Fork a new chat from any reply or menu with full history preserved (including subagent sessions); edit sent messages in place via the native composer; supports auto-attaching long pasted text as `.txt` (off by default), converting >20 MB drops to native file mentions, folder-drop project creation, and a dynamic file context menu with **Open with >** (`#L:C` jump).
- **Overview progress and taskbar unread badges**: Parses native step checklists in Overview with a 3D particle orb, 20-dot progress bar, collapsible quotas, narrow-window pinning, and single-line subagent stats; shows `(N)` unread counts in the window title when background chats finish.
- **Multi-account switching and no-TUN proxy (off by default)**: Isolates multiple Google accounts locally via Windows Credential Manager, macOS Keychain, or Linux Secret Service (with optional auto-switch on depletion); routes only Antigravity through HTTP/SOCKS5 with one-click proxy auto-detection, connectivity testing, and Force HTTP/1.1.
- **SSH remote and WSL2 support**: Reads remote session and dashboard telemetry in desktop `SSH` windows over local OpenSSH without installing anything on the server; handles Windows + WSL2 cross-system CDP bridging (NAT and Mirrored), credential isolation, and relaunches.
- **Experimental AI features (off by default)**: Includes **Subagents (Powertools)** (delegate local repository tasks via official MCP to local OpenAI Codex or custom provider models with a docked side pane, full-screen workspace, context ring, speed telemetry, and provider-native web search), Thinking translation (built-in login-free translation or custom AI streaming, bilingual view, optional step summary translation), composer `Tab` intent prediction, and multi-protocol custom providers (OpenAI, OpenAI Responses, Anthropic, Gemini).

---

## Useless Features (But Cool)

<p align="center">
  <img src="docs/images/card-border-beam.webp" alt="Working composer border beam preview" width="100%" />
</p>

<p align="center">
  <img src="docs/images/card-sidebar-beam.webp" alt="Sidebar running border beam preview" width="100%" />
</p>

- **Working composer border beam (off by default)**: Inspired by [border-beam-ios](https://github.com/ismnoiet/border-beam-ios), powered by a rounded-rectangle SDF WebGL shader. Animates around the composer while the agent is working and fades out to zero idle cost when finished, with 6 palettes (`Gemini`, `Aurora`, `Colorful`, `Neon`, `Accent`, `Quota`), a `0.25x - 2.0x` speed slider, and live preview.
- **Sidebar running border beam (off by default)**: Highlights active sidebar conversations with **Bottom sweep**, **Inner pulse**, or **Outer pulse** styles (switching to amber when waiting for approval), with independent palette selection, speed control, and live preview.

---

## Installation

> Requirements: Antigravity installed and started at least once. Uses local Node.js `>= 22.13` or falls back to Antigravity's bundled `agy-node`. No `npm install` or admin privileges needed.

### Option 1: Let an Agent install it (recommended)

Send this prompt to Antigravity or another local coding agent:

> Please install Agy Powertools from https://github.com/WhiteBr1ck/agy-powertools . Read README_EN.md and docs/INSTALL_AGENT.md first, and run the unified installer provided by the project using local Node.js or Antigravity's bundled runtime. Keep all other plugins, account settings, and chat history intact, and do not force-close the running client. Verify the installed version afterward and remind me if a client restart is needed.

See [Agent installation guide](docs/INSTALL_AGENT.md) for details.

### Option 2: Command line

Download and extract the latest ZIP from [Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) (or clone this repository), then run:

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

Reinstalling keeps your saved settings and does not force-close Antigravity. Restart Antigravity once you finish your current task; **Powertools** will appear in the left sidebar. On macOS, opening the original `Antigravity.app` automatically relaunches once with the debug flag when needed (or create a direct-launch app in `~/Applications` from Settings).

### Updates and uninstall

- **In-app updates**: Go to **Powertools -> Settings -> About -> Check for updates** and click **Install update**. Packages are SHA-256 verified and roll back automatically if startup fails.
- **Uninstall**: Run `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1` (Windows) or `sh ./uninstall.sh` (macOS / Linux / WSL2). Append `--keep-settings` to keep your preferences. Native chat history, accounts, and other plugins are untouched.

---

## Configuration

Every option applies live across the 6 categorized tabs in **Powertools -> Settings** with cross-category search, JSON export/import, and restore defaults.

<details>
<summary><strong>Expand all settings, environment variables, and paths</strong></summary>

### General

| Setting | Default | Description |
| --- | --- | --- |
| Enable Powertools | On | Master switch; pauses all UI enhancements while keeping saved settings |
| Language | System locale | Choose from 12 interface languages |
| Local font and weight | Client defaults | Search local fonts and set independent font weight (built-in terminal keeps client font) |
| Compact layout | On | Tightens line height (`1.4`), block spacing, and tool rows while keeping client font size |
| Tint user message bubbles | Off | Adds tint and border to user bubbles (Accent, 5 presets, custom color, `10%-100%` blend slider) |
| Titlebar quick overview | Off | Adds a top-right titlebar trigger to open the full 6-tab popover over your current chat |

### Motion & Sidebar

| Setting | Default | Description |
| --- | --- | --- |
| Working composer border beam | Off | WebGL border beam while working with 6 palettes, `0.25x - 2.0x` speed slider, and live preview |
| Composer quota halo | Off | Draws remaining quota around the composer card (selectable window and semantic/monochrome tone) |
| Sidebar running border beam | Off | Bottom sweep, Inner pulse, or Outer pulse on active sidebar chats (amber on approval wait) |
| Sidebar running conversations group | Off | Pins active chats, subagents, and approval alerts at the top of the sidebar; hides when idle |
| Conversations per project | `Default (6)` | Controls visible chats per project in the sidebar (`Default (6)`, `1-10`, or `Show all`) |
| Taskbar unread badge | On | Shows `(N)` unread count in the window and taskbar title when background chats finish |
| Persistent outline / Keep Overview | On | Keeps the turn navigation rail visible and preserves Overview panel state across chats |
| Pin Overview in narrow windows | Off | Keeps the right Overview panel docked in narrow windows (also toggleable via the Overview pin) |

### Stats & Chat

| Setting | Default | Description |
| --- | --- | --- |
| Cost basis / Token unit / Currency | Standard / `K/M/B` / `USD` | Switch standard/promo rates, international/Chinese units, and USD/CNY with live exchange rates |
| Context ring / Speed & statistics | On | Context breakdown ring and speed dial (with throughput sparkline), supporting muted and icon-only modes |
| Composer quota indicator | Off | Displays active model quota beside the context ring (`Auto`, `5h`, `Weekly`, or concentric `5h + Weekly`) |
| Task progress / Show quota in Overview | On / Off | 3D particle orb, 20-dot bar, live step checklist, and collapsible quota section in Overview |
| Subagent stats / Turn duration / Footer | On / On / Off | Per-subagent telemetry, turn duration headers (click for tools), and optional reply footer stats |
| Stage updates / Parallel search & read | On / Off | Short progress updates folded on completion; optional guidance to batch file searches and reads |
| Full-text search in native picker | On | Searches message bodies, code blocks, and terminal commands inside the native search modal |
| Branching / Edit / File menu / SSH paste | On | Native fork, inline edit, dynamic Open With file menu (`#L:C`), and `ssh` command paste parsing |
| Auto-attach long pasted text | Off | Converts plain-text pastes above threshold (`1K-8K` chars) into private `.txt` attachments |
| Drop folders onto sidebar | On | Drag local folders onto the sidebar to create or open projects (optional auto-pin) |

### Accounts & Proxy

| Setting | Default | Description |
| --- | --- | --- |
| Enable multi-account switching | Off | Opt-in with risk notice; sidebar switcher, list/card views, and optional auto-switch on depletion |
| Application proxy (no TUN) | Off | HTTP / SOCKS5 / HTTPS proxy with one-click local auto-detection, connectivity check, and Force HTTP/1.1 |

### System

| Setting | Default | Description |
| --- | --- | --- |
| macOS auto-relaunch / Direct-launch app | On / Opt-in | Auto-relaunches once with debug flag on cold start, or generates a `~/Applications` launcher |
| Context target (Experimental) | `Default` | Choose `Default`, `256K`, `500K`, or `1M` (`Default` leaves native settings unchanged) |
| Multi-device usage sync | Off | Aggregates usage across devices via shared folder or SSH (no chat bodies) with privacy-safe export |
| Settings backup & reset | - | Export/import portable JSON settings (excluding proxy credentials and account secrets) or reset |

### Advanced (Beta)

| Setting | Default | Description |
| --- | --- | --- |
| Thinking translation | Off | Translates thinking blocks via built-in free engine or custom AI model (translated-only or bilingual, optional step summary translation) |
| Composer intent prediction | Off | Shows inline `Tab` follow-up suggestions in idle empty composers (requires a custom AI model) |
| Prompt enhancement | Off | Adds a one-click Enhance button (`Alt+Shift+E`) next to Send to rewrite your draft in place using project rules, workspace context, and optional user global rules, with one-click Restore (requires a custom AI model) |
| Subagents (Powertools) | Off | Delegates local repository tasks via official MCP to local OpenAI Codex (dynamic models & per-model reasoning effort) or custom providers, with docked pane, native tab, and full-screen workspace |
| Custom providers & model selection | - | Manage OpenAI, OpenAI Responses, Anthropic, and Gemini providers and assign models per task |

### Environment variables & paths

| Name / Path | Description |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | Custom Antigravity user-data directory for isolated profiles |
| `ANTIGRAVITY_CLI_DATA_DIR` | Custom `agy` CLI data directory (defaults to `~/.gemini/antigravity-cli`) |
| `ANTIGRAVITY_CDP_PORT_FILE` | Explicit path to `DevToolsActivePort` (also honors `AGY_BROWSER_ACTIVE_PORT_FILE`) |
| `~/.gemini/config/plugins/agy-powertools/` | Installed plugin files and runtime scripts |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | Saved settings, account metadata, quota samples, and pricing cache |

</details>

---

## Changelog

### v2.19.0

**Features**
- `overview` Add a project/workspace usage donut chart and 28-slot activity heatmap list with Token, Requests, and Cost metrics (PR #167, thanks `@hankexu`)
- `ssh` Support remote multi-account encrypted backup, switching with reconnect, and per-request usage attribution in Linux SSH windows (#170 / PR #171, thanks `@qimengdunjia`)
- `sidebar` Add optional unread chat retention, resizable list height, and hover reply previews to the pinned running monitor group (#165 / PR #172, thanks `@FlowerOfFire`, `@openai0229`)
- `translate` Add opt-in auto-translation for newly created conversation titles via native local rename without overwriting existing or user-edited titles (PR #175, thanks `@everlst`)
- `auto-allow` Add opt-in auto-approval for permission prompts with configurable scope and Turbo-only restriction (PR #166, thanks `@shusfun`)
- `windows` Add a one-step Windows Desktop direct-launch shortcut in No-TUN proxy settings to apply proxy and debug flags on cold start without relaunching (#168, thanks `@wuyi-levard`)
- `ui` Refine narrow-window layouts, directional tab content transitions, unified popover exit motion, and sticky filter bars (PR #162, thanks `@ChouChiu`)

**Bug Fixes**
- `subagent` Align the docked subagent pane to native styling with a minimal title-only header and centered 680px column, and remove the redundant top-bar Subagents tab
- `subagent` Fix subagent context window telemetry by reading live Codex rollout `last_token_usage` and `model_context_window` and summing separated Anthropic cache tokens
- `subagent` Prevent long-running external subagents from aborting at the 3-minute MCP limit via decoupled background execution, `waitOnly` resumption, and an inactivity watchdog
- `quota` Fix low quota estimates on newly logged-in already-spent accounts by persisting remote-gap flags past 16 checkpoints, relaxing first-sample gap detection, and prioritizing verified local incremental segments
- `accounts` Prevent sidebar account popover rows from squashing and overlapping when more than 3 accounts are saved (#173, thanks `@onekuta`)
- `tooltip` Ensure turn footer hover tooltips always close when leaving the target or window (#169, thanks `@Hibioru421`)
- `motion` Play explicitly enabled composer and sidebar beam animations even when OS reduced-motion is active (#174, thanks `@YttriumWillow`)
- `windows` Auto-patch installed `sidecar.json` to a local ASCII `node.exe` when non-ASCII usernames break Antigravity's `agy-node.cmd` (#138, thanks `@xyjddd`)

**Performance**
- `motion` Pause composer working beam and 3D progress orb rendering while the window is hidden or unfocused (PR #162)
- `sidebar` Scope hover preview observation narrowly instead of observing the full `document.body` subtree

### v2.18.0
- **Subagents (Powertools) (Beta, off by default)**: Delegates local repository read/write, test, and review tasks via official MCP (`agy-powertools_external`) and a progressive Skill to local OpenAI Codex (auto-detecting standalone `codex` CLI and Windows Store / macOS `Codex Desktop` binaries with exact-case dynamic model discovery and per-model reasoning effort) or 4-protocol custom providers, with zero `PreInvocation` hook overhead.
- **Native docked side pane, tabs, and full-screen workspace**: Adds a compact 32px `Subagents (Powertools)` section in Overview with context rings and exact model pills; clicking opens a docked pane integrated with the native aux-pane tab bar or expands to a full-screen workspace reusing native Markdown, collapsibles, and user bubbles for thinking, tool calls, `+X -Y` file diffs, context/speed popovers, follow-up messaging, and copyable Codex terminal resume commands.
- **Upgraded Direct-API workspace tools & provider-native web search**: Direct-API subagents feature line-numbered reads, glob/grep search, LCS line-diff accounting, parallel read-only tool calls, atomic per-step session persistence, and provider-native web search across OpenAI, OpenAI Responses, Anthropic, and Gemini with automatic fallback caching.

### v2.17.3
- **Auto-attach long pasted text (#135)**: Off by default; configurable threshold (`1,000`–`8,000` chars) under **Stats & Chat**. Converts long pasted logs or code into private `.txt` attachments without touching the workspace, falling back to native paste on oversized or restricted inputs.
- **Multi-device usage sync (PR #140, thanks `@oxibys`)**: Off by default under **System**; aggregates usage and cost across machines via shared folders or SSH (never syncing chat text), adds a Device Distribution donut and filters, and includes `scripts/sync.mjs`.
- **Local proxy auto-detection (PR #155, thanks `@x1han`)**: Adds an **Auto-detect** button in No-TUN proxy settings to probe OS proxy config, env vars, and common local ports with connectivity checks, clearing old auth drafts when switching hosts.

### v2.17.2
- **Task Progress panel update (#139)**: Parses native `update_steps` checklists alongside `task.md`, introducing a 3D particle orb, 20-dot pill progress bar, and native monochrome icons; collapses recent tool traces behind a bottom toggle when steps exist.
- **Context compaction accounting (PR #161, thanks `@csszyft`)**: Includes genuine compaction requests in usage, cost, and quota tracking without skewing decode speed averages, and marks compaction rows in Requests.
- **Popovers and localization (PR #142 / #143 / #149 / #156, #145; thanks `@brhnshn`, `@Hi-Jiajun`, `@zhangr930103`, `@oxibys`)**: Adds Turkish for 12 supported languages; adds a 14-request throughput sparkline to Session Stats and linked hover highlights to Context Details; adds opt-in step/command summary translation, `custom-i18n.json` hot-reload, and Overview range persistence (#160).
- **Reliability and security fixes (#141 / #144 / #146 / #150 / #151 / #152 / #157; thanks `@BlankXP`, `@xiaozixiaobei`)**: Fixes intent predictor sidecar crashes and reasoning-model compatibility; unifies atomic file writes and fail-closed local UI auth; adds GitHub Web Releases fallback on API rate limits; fixes proxy breaker deadlocks, macOS Helper detection, and sidebar beam state sync.

### v2.17.1
- **Dual-ring composer quota indicator (#136, thanks `@CryingCamel`)**: Adds `5h + Weekly` under Quota window, showing both limits together in one concentric dual-ring button.
- **Subagent rows and beam speed sliders (#127 / #132, thanks `@PIGzyj233`)**: Restores nested subagent expand toggles with hover full-title tooltips; adds `0.25x - 2.0x` speed sliders for composer and sidebar border beams.
- **Performance, localization, and macOS fixes (#122 / #123 / #124 / #126 / #128 / #129; thanks `@lnb-git`, `@weesrnp`, `@statertly-pixel`)**: Adds persistent incremental DB event caching; adds Brazilian Portuguese for 11 languages; fixes update cache retry loops, macOS direct-launch wrappers, and cold-start relaunch logouts.

### v2.17.0
- **Advanced tab (Beta, off by default)**: Adds Thinking translation (built-in free engine or custom AI streaming, bilingual view), composer `Tab` intent prediction, and multi-protocol custom providers (OpenAI, Responses, Anthropic, Gemini).
- **Quiet indicators and quota popover (#115 / #116)**: Adds muted-gray and icon-only composer footer styles plus an opt-in composer quota indicator and compact Account Quota popover.
- **Narrow-window Overview pin and UI polish (#114)**: Adds narrow-window Overview pinning with an inline header pin toggle and remembers the last visited tab and Settings category.

<details>
<summary>View earlier releases (v2.10.0 - v2.16.14)</summary>

- **v2.16.14**: Fixed Windows account-switch process check timeouts (#120) and WSL2 proxy relaunch staging/env propagation (#113); preferred `node:sqlite`-capable Node 22.5+ on SSH hosts (PR #117, thanks `@dubhe`).
- **v2.16.13**: Switched CNY conversion to automatic background rates; fixed Antigravity 2.35.2 reply footer mounting (#111) and narrow Quick Popover width (#110, thanks `@qimengdunjia`); added Vietnamese localization (PR #112, thanks `@nhattuan612`).
- **v2.16.12**: Reorganized Settings into categorized tabs with live search; added sidebar Inner/Outer pulse styles, macOS one-step launcher controls (#87/#101, thanks `@puyialeng233-spec`), Chinese token units, CNY display, and backend hardening.
- **v2.16.11**: Fixed SOCKS5 proxy crashes, multi-account credential isolation, Windows `.gemini` junction updates, Node 24 `.lnk` scanning, and custom font weights; raised custom dictionary limit and merged community PRs (#83/#86/#94/#98, thanks `@Hi-Jiajun`, `@Nazumeki`, `@mutezebra`).
- **v2.16.10**: Fixed proxied HTTPS update checks (#90, thanks `@qimengdunjia`) and Windows IME flicker (#89); added settings export/import (#88).
- **v2.16.9**: Replaced Windows PowerShell relauncher with a static Node worker to prevent AV false positives; fixed inflated peak speed outliers.
- **v2.16.8**: Converted oversized (>20 MB) file drops into native file references (#46); scoped sidebar display menu translations (PR #82, thanks `@statertly-pixel`).
- **v2.16.7**: Added modular 6-language localization pack (French, Japanese, Korean, German, Spanish, Russian; PR #80, thanks `@oxibys`) and fixed lingering Windows Terminal windows (#61).
- **v2.16.0 - v2.16.6**: Added `agy` CLI usage merging, local font/weight picker, sidebar folder-drop project creation, running conversations group and beam, per-turn footer telemetry, and cross-platform fixes.
- **v2.15.0 - v2.15.2**: Added working composer WebGL border beam, titlebar quick overview popover (#32, thanks `@Hi-Jiajun`), full-text search in the native picker (#24, thanks `@wangbingnan136`), and dynamic Open With file menu.
- **v2.14.0 - v2.14.3**: Added Antigravity 2.35.0 support, Windows + WSL2 backend support (#21, thanks `@Hopeless`), and multi-account add / subagent progress fixes (#22/#23).
- **v2.13.0 - v2.13.9**: Added Antigravity 2.34.0 support, multi-account switching, no-TUN proxy, SSH remote stats, NAS file context menu, cache anomaly flags, Traditional Chinese, composer quota halo, and user bubble tinting.
- **v2.10.0 - v2.12.10**: Added Antigravity 2.32/2.33 support, verified in-app updater, component cache, inline message editing, split context/speed popovers, taskbar unread badges, and local file context menu.

</details>

---

## License & Links

- **License**: [MIT License](LICENSE) (custom date-range calendar adapted from HextaUI using `react-day-picker` and `date-fns`; see [lib/vendor/NOTICE.txt](lib/vendor/NOTICE.txt))
- **Issues**: [GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues) (please include OS, Antigravity version, and plugin version)
- **Community**: [LINUX DO](https://linux.do/)
