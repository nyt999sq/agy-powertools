<div align="center">
  <img src="assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Native enhancement plugin for Antigravity 2.0</strong></p>
  <p>13 UI languages, context &amp; usage stats, compact layout, session branching &amp; editing, multi-account switching, no-TUN proxy, multi-device sync, SSH &amp; WSL2 support</p>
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
    <th>Categorized Settings &amp; 13 Languages</th>
    <th>No-TUN Proxy &amp; Auto-Detect (Off by default)</th>
  </tr>
  <tr>
    <td>
      <img src="docs/images/card-settings.png" alt="Categorized settings and 13 UI languages" width="100%" />
      <p>Six categorized tabs with cross-category live search, 13 interface languages, local font and weight controls, compact layout, and user bubble tinting.</p>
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
      <p>Translates thinking blocks into your chosen target language (follows UI language by default, using built-in free translation or custom AI models while keeping code blocks intact), and displays inline Tab follow-up suggestions in idle empty composers.</p>
    </td>
  </tr>
</table>

---

## Features

- **13 UI languages**: Supports Simplified/Traditional Chinese, English, French, Japanese, Korean, German, Spanish, Russian, Vietnamese, Brazilian Portuguese, Turkish, and Thai across menus, dialogs, settings, and Swarm panels while leaving chat text and code blocks untouched; supports hot-reloading `custom-i18n.json`.
- **Context, speed, and dual-ring quota**: Adds a context usage ring (category breakdown, step cache reuse, compaction count, and Orchestrator per-model bars), a speed dial (14-request throughput sparkline, TTFT, and estimated session cost), and an optional concentric `5h + Weekly` quota indicator next to the composer, with muted-gray and icon-only styles.
- **Local usage dashboard and multi-device sync**: Adds a `Powertools` sidebar page (and optional titlebar quick popover) combining Desktop and `agy` CLI usage (with source filters and an independent merge toggle), with a 53-week heatmap, compaction accounting, short-interval cache drop flags, one-click error copy, 16 global display currencies with live exchange rates, and optional shared-folder or SSH multi-device aggregation (never syncing chat bodies).
- **Compact layout, stage updates, and full-text search**: Tightens line height and spacing while keeping your client font size; reports short progress updates during multi-step tool runs and folds them into the top duration header when finished; extends the native search picker to match message bodies, code blocks, and commands.
- **Session branching, inline editing, and input helpers**: Fork a new chat from any reply or menu with full history preserved (including subagent sessions); edit sent messages in place via the native composer; supports auto-attaching long pasted text as `.txt` (off by default), offline Office preview for `.xlsx`, `.csv`, `.tsv`, and `.docx` (off by default), converting dropped or pasted local files over 20 MB to native file mentions, folder-drop project creation, and a dynamic file context menu with **Open with >** (`#L:C` jump).
- **Overview progress and taskbar unread badges**: Parses native step checklists in Overview with a 3D particle orb, 20-dot progress bar, collapsible quotas, narrow-window pinning, and single-line subagent stats; shows `(N)` unread counts in the window title when background chats finish.
- **Multi-account switching and no-TUN proxy (off by default)**: Isolates multiple Google accounts locally via Windows Credential Manager, macOS Keychain, or Linux Secret Service (with optional auto-switch on depletion and manual OAuth code fallback); routes only Antigravity through HTTP/SOCKS5 with one-click proxy auto-detection, connectivity testing, and Force HTTP/1.1.
- **SSH remote and WSL2 support**: Reads remote session and dashboard telemetry in desktop `SSH` windows over local OpenSSH without installing anything on the server; handles Windows + WSL2 cross-system CDP bridging (NAT and Mirrored), credential isolation, and relaunches.
- **Experimental AI features (off by default)**: Includes **Subagents (Powertools)** (delegate local repository tasks via official MCP to local OpenAI Codex or custom provider models with per-conversation scoping, selection Quote chips, native collapsible tool groups, 4-protocol SSE streaming, automatic context compaction, docked side pane, full-screen workspace, and provider-native web search), Thinking translation (built-in login-free translation or custom AI streaming, bilingual view, optional step summary translation), auto-translate new conversation titles, composer `Tab` intent prediction, composer prompt enhancer (`Alt+Shift+E` in-place draft rewrite with one-click restore), and multi-protocol custom providers (OpenAI, OpenAI Responses, Anthropic, Gemini over `http://` or `https://`).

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

> [!IMPORTANT]
> **Upgrading from v2.17.3 or earlier**: Because `v2.18.0+` introduced a top-level `mcp_config.json`, older local updaters reject in-app hot updates. Copy and send the prompt below to your Agent for a one-time overwrite upgrade (keeps all settings, accounts, and chat history; see [#193](https://github.com/WhiteBr1ck/agy-powertools/issues/193)). Cross-version validation and banner dismissal are permanently fixed in `v2.19.1+`:
>
> ```text
> Please overwrite-upgrade Agy Powertools to the latest version from https://github.com/WhiteBr1ck/agy-powertools . Read README_EN.md and docs/INSTALL_AGENT.md first, run the unified installer without force-closing Antigravity, preserve all existing settings, accounts, and chats, verify the installed version, and remind me to restart.
> ```
>
> Prefer a manual upgrade? Run `install.ps1` / `install.sh` above to overwrite-install once.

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
| Language | System locale | Choose from 13 interface languages |
| Local font and weight | Client defaults | Search local fonts and set independent font weight (built-in terminal keeps client font) |
| Compact layout | On | Tightens line height (`1.4`), block spacing, and tool rows while keeping client font size |
| Tint user message bubbles | Off | Adds tint and border to user bubbles (Accent, 5 presets, custom color, `10%-100%` blend slider) |
| Custom CSS | Off | Unified single-layer CSS theme manager with built-in Default, Warm paper, and Morandi mineral presets, per-theme `.css` files, hot reload, preset reset, and copyable Agent prompt |
| Titlebar quick overview | Off | Adds a top-right titlebar trigger to open the full 6-tab popover over your current chat |

### Motion & Sidebar

| Setting | Default | Description |
| --- | --- | --- |
| Animation frame rate | Match display | Optionally cap status indicators, the 3D orb, and task trail pulses at 15, 24, 30, 45, or 60 FPS in both local and SSH windows on macOS |
| Working composer border beam | Off | WebGL border beam while working with 6 palettes, `0.25x - 2.0x` speed slider, and live preview |
| Composer quota halo | Off | Draws remaining quota around the composer card (selectable window and semantic/monochrome tone) |
| Sidebar running border beam | Off | Bottom sweep, Inner pulse, or Outer pulse on active sidebar chats (amber on approval wait) |
| Show creation date in sidebar titles | Off | Shows a muted tabular `MM-DD` date prefix before sidebar titles, appending the project name only on ungrouped rows without a native subtitle while keeping saved titles unchanged |
| Sidebar running conversations group | Off | Pins active chats, subagents, and approval alerts at the top of the sidebar; hides when idle |
| Conversations per project | `Default (6)` | Controls visible chats per project in the sidebar (`Default (6)`, `1-10`, or `Show all`) |
| Taskbar unread badge | On | Shows `(N)` unread count in the window and taskbar title when background chats finish |
| Persistent outline / Keep Overview | On | Keeps the turn navigation rail visible and preserves Overview panel state across chats |
| Pin Overview in narrow windows | Off | Keeps the right Overview panel docked in narrow windows (also toggleable via the Overview pin) |

### Stats & Chat

| Setting | Default | Description |
| --- | --- | --- |
| Cost basis / Token unit / Currency | Standard / `K/M/B` / `USD` | Switch standard/promo rates, international/Chinese units, and 16 global display currencies (USD, CNY, HKD, TWD, EUR, GBP, JPY, KRW, THB, and more) with live exchange rates |
| Merge Antigravity CLI usage | On | Merges desktop and `agy` CLI usage with `App` / `CLI` source filters, recalculating quota checkpoints on toggle |
| Context ring / Speed & statistics | On | Context breakdown ring and speed dial (with throughput sparkline), supporting muted and icon-only modes |
| Composer quota indicator | Off | Displays active model quota beside the context ring (`Auto`, `5h`, `Weekly`, or concentric `5h + Weekly`) |
| Task progress / Show quota in Overview | On / Off | 3D particle orb (individually toggleable), 20-dot bar, live step checklist, and collapsible quota section in Overview |
| Subagent stats / Turn duration / Footer | On / On / Off | Per-subagent telemetry, turn duration headers (click for tools), and optional reply footer stats |
| Stage updates / Parallel search & read | On / Off | Short progress updates folded on completion; optional guidance to batch file searches and reads |
| Auto-expand thinking blocks | Off | Keeps main-chat thinking blocks expanded during and after generation while respecting manual collapse |
| Auto-collapse finished MCP tool cards | Off | Collapses completed native MCP tool cards without folding running, waiting/approval, errored, or manually expanded cards |
| Full-text search in native picker | On | Searches message bodies, code blocks, and terminal commands inside the native search modal |
| Branching / Edit / File menu / SSH paste | On | Native fork, inline edit, dynamic Open With file menu (`#L:C`), and `ssh` command paste parsing |
| Auto-attach long pasted text | Off | Converts plain-text pastes above threshold (`1K-8K` chars) into private `.txt` attachments |
| Office preview (Beta) | Off | Offline `.xlsx`, `.csv`, `.tsv`, and `.docx` preview in native file tabs and Sidecar (search, pagination, sheets, outline, and excerpt attach) |
| Local HTML preview in built-in browser (Beta) | Off | Enable it in Conversation & Input. Open local `.html` and `.htm` files from the HTML toolbar button, the file context menu, or by entering a full path or `file://` URL in the address bar. Each preview uses a random loopback token and can load resources from the file's directory and its subdirectories. Available in local windows. |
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
| Update channel | `Stable` | Switch between Stable and Beta pre-release channels in About without downgrading when returning to Stable |

### Advanced (Beta)

| Setting | Default | Description |
| --- | --- | --- |
| Thinking translation | Off | Translates thinking blocks into a selectable target language (follows UI language by default) via built-in free engine or custom AI model (translated-only or bilingual, optional step summary translation) |
| Auto-translate new conversation titles | Off | Translates auto-generated non-target-language titles of new conversations into the target language (follows UI language by default) without touching history or user edits |
| Composer intent prediction | Off | Shows inline `Tab` follow-up suggestions in idle empty composers (requires a custom AI model) |
| Composer prompt enhancer (Beta) | Off | `Alt+Shift+E` draft rewrite using existing custom providers with workspace rule context and one-click restore |
| Subagents (Powertools) | Off | Delegates local repository tasks via official MCP to local OpenAI Codex or custom providers with per-session isolation, selection quote chips, collapsible tool groups, 4-protocol SSE streaming, and auto-compaction |
| Custom providers & model selection | - | Manage OpenAI, OpenAI Responses, Anthropic, and Gemini providers (`http://` and `https://`) and assign models per task |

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

## Community Extensions

The extensions listed below are maintained and distributed independently by community authors and are not bundled with official Powertools releases. They coexist with Powertools through documented boundaries (such as marking injected DOM roots with `data-agy-ext-root`); installation, compatibility, and issue tracking belong to each project's repository. Review third-party code and risks before installing.

- **[agy-supplier-models](https://github.com/holoiallo/agy-supplier-models)** (by [`@holoiallo`](https://github.com/holoiallo), [Releases](https://github.com/holoiallo/agy-supplier-models/releases)): Standalone companion plugin that reuses Powertools custom provider configurations to surface third-party models in the native model selector for direct main-chat use, tool calling, and mixed-model workflows.

---

## Changelog

### v2.20.0-beta.7

**Beta Improvements & Performance Hardening**
- `translate` Harden the translator and streaming thinking translation: batch timeout fallback and mixed full/halfwidth placeholder restoration (PR #266), failure retry storm guard / control-bar DOM stability / cache-purge LRU sync (PR #267), original text on hover in replace mode (PR #268), debounced async atomic cache flush / streaming tail `useCache: false` & safe promotion / multi-paragraph free batching (PR #269, thanks @GavinYeow123), and lightweight bare-filename and code-identifier protection (#270)
- `beta-ai` Decouple step and command summary translation (`betaActivityTranslate`) into an independent toggle that works in manual mode and even with thinking translation disabled (#271)
- `proxy` Harden Keep-Alive HTTPS proxy tunnel pooling, proxy-scoped TLS session reuse, and split connect/stream timeouts (PR #277, thanks @Hi-Jiajun)
- `analytics` Add chunked async atomic writes for analytics caches (`db-events-cache.json`, `usage-history-cache.json`) with Windows rename retries and graceful shutdown flush (PR #278, thanks @Hi-Jiajun)

**Includes All v2.19.8 Stable Improvements**
- `paste` Support 1-32 MiB oversized clipboard plain-text paste saved asynchronously as a local file reference with automatic 14-day / 256 MiB pruning across all 13 UI languages (PR #265, thanks @LeonMinGod)
- `composer` Fix speed/telemetry filtering and sub-second `xxxms` TTFT, stale pre-compact cache bars, full over-capacity error ring, 1M `<0.1%` display, logarithmic `SpeedIcon`, indented thinking tokens with 13-language notes, and letterboxed SVG hover coordinates (PRs #260, #261, #262, thanks @GavinYeow123)
- `overview` Fix Overview charts, filters, >100k stack overflow, alias translation guard, and model/ID fallbacks; separate weekly `expired` vs `unstarted` states, add targeted WAL/folder-peer manual refresh, align Overview/Health `recorded`/`retryErrors`/`avgTps` metrics, and pause 15s dashboard polling when hidden or on non-dashboard tabs (PRs #273, #274, #276, #275, thanks @GavinYeow123)
- `session` Align `telemetry` token totals to SQLite `requests`, deduplicate `errorCount`, include non-streaming/checkpoint durations in `modelTimeMs`, and cache pricing/FX reads by `mtimeMs:size` (#263, thanks @GavinYeow123)
- `accounts` Re-check `stillDepleted()` before/after candidate lookup and before auto-switch countdown execution, with a single-group `active` fallback (PR #259, thanks @yulong-ge)
- `sidebar` Harden multi-tab `/btw` side-question tracking DOM/fiber recognition and shared provider cleanup (#272, thanks @foreverchen9)

### v2.20.0-beta.6

**Beta Fixes**
- `office` Fix local desktop windows reporting `sshKind === 'local'` being misclassified as remote SSH in Office Preview, Local HTML Preview, and Prompt Enhance, and re-probe the host after page reload; restore Office Preview native link opening, delayed sync, and fallback mounting while preventing premature loads on non-Office tab clicks or hovers (PR #251, thanks @we1jia)
- `ui` Fix ~220px vertical whitespace above the Prompt Enhancer custom instructions textarea in Settings (`.pt-enhance-meta { flex: none }`), and adapt Codex saved-effort preservation and unconfigured model warning for the 3-column picker (PR #255, thanks @nyt999sq)

**Includes All v2.19.7 Stable Improvements**
- `accounts` Add an auto-switch trigger quota group filter (`autoSwitchQuotaGroup`: `any` / `active` / `gemini` / `claude`) localized across all 13 UI languages (#250, thanks @Ceasers)
- `quota` Fix quota estimation bounce/jitter double-counting in `segDelta` and harden `cycleStartMs` clipping (#253, thanks @fanchengliu)
- `sidebar` Keep background `/btw` tasks tracked in the Sidebar Running Group with throttled status checks and expiry (#252, thanks @Ceasers); scope Beta AI turn checks to the current conversation so background sessions do not lock idle or new chats (PR #257, thanks @nyt999sq)
- `ui` Add a subtle full-perimeter background track to the composer quota halo and throttle the working beam to ~20fps when visible but blurred (#254, thanks @axunhiro-source); launch Windows direct shortcuts with `windowsHide: false` (#256, thanks @sfgawrgarf)
- `subagent` Add Codex `models_cache.json` and `[desktop]` effort fallbacks with a 15s degraded TTL, and sync live `phase` updates in the Subagent workspace (PR #255, thanks @nyt999sq)

### v2.20.0-beta.5

**Performance & Beta Refinements**
- `office` Eliminate Office offline preview bottlenecks: cap XLSX preview and search to the first 256 columns (preventing 82 MB JSON blowup on sparse `XFD1000` sheets), add a 30s bounded validated-DOCX cache eliminating O(N^2) disk reads and SHA-256 rehashing across chunks, inflate XLSX ZIP entries in a single pass, stop rewriting the 380-line stylesheet on every 500ms heartbeat, and add 175ms search debounce in both native and Sidecar previews (#245, thanks @GavinYeow123)
- `perf` Cherry-pick and harden safe optimizations from PR #239 (thanks @Hi-Jiajun): incremental byte-offset `transcript.jsonl` parsing (`fstatSync` short-read guard + 16 MiB cache cap) and 64 KB head-chunk title scanning; `p50`/`p90`/`last` TTFT percentiles, reasoning-tier cache-anomaly separation, and TTFT `stateValueSig` refresh; incremental `'append'` thinking-translation CDP deltas and 2-way ordered free translation; `ino`/`bigint`-stamped proxy settings caching; scoped 30-minute `temperature` negative cache, official `api.openai.com` `prompt_cache_key`, reasoning `maxTokens: 1024` for intent prediction, and Gemini 2.5 Flash thinking-off via unified `#228` reasoning effort
- Includes all stable features and fixes from `v2.19.6` (`Avg TTFT` column PR #234, multi-device sync & opt-in family-group shared quota pool #237, Windows `agy-node.cmd` & `conhost.exe` fix PR #240 / #238, backend/UI/i18n/auto-allow/proxy fixes PRs #241/#242/#243, subagent MCP & Codex watchdog reliability #244/#247, docked subagent browser occlusion #248, transcript search/DB LRU/workspace caps #245, and CDP/SSH/redirect/launcher security hardening #246)

### v2.20.0-beta.4

**Features (Beta Pre-release)**
- `subagent` Upgrade the subagent `Execution model` picker to a 3-column provider / model / thinking-level selector supporting 4-protocol reasoning levels (`OpenAI` / `Responses` / `Anthropic` / `Gemini`) for custom provider models, reading API capability metadata first and falling back to model-family level filtering when metadata is absent (#228, thanks @huangjinbo)
- `browser` Add a default-off `Local HTML preview in built-in browser (Beta)` toggle under Conversation & Input, providing entry points beside the built-in browser address bar, in `.html` file context menus, and via local paths entered in the address bar, serving local HTML and same-directory assets over a 128-bit random-token loopback route (#233, thanks @meruchan0623)
- `stats` Add a per-request cache hit rate curve (`0%–100%`) and bottom dual-legend readouts to the speed dial sparkline, prevent long model names from overlapping request numbers, and fall back automatically to a single throughput curve when no cache data is present (PR #230, thanks @qimengdunjia)
- `translate` Add a shared `Target language` option (default `Follow UI language`) for thinking translation and automatic new-conversation title translation, allowing an independent target language with isolated translation caches (PR #221, thanks @Aegisir)
- `motion` Add a macOS `Animation frame rate` cap option under Glow & Motion (default `Match display`, selectable `15` / `24` / `30` / `45` / `60 FPS`) that uniformly throttles status animations and the 3D progress orb to reduce GPU usage on high-refresh displays (PR #226, thanks @F1yingWhite)

**Improvements & Compatibility**
- `chat` Absorb PR #219 improvements: switch main-chat thinking-block and MCP card auto-collapse to non-bubbling React `onClick` handlers and pause DOM scanning while visible popovers are open; add a `Collapse timing` sub-option under MCP auto-collapse (default `Collapse when finished`, optional `Collapse immediately`, always preserving waiting, errored, and manually expanded cards; thanks @soaringmz)
- `compat` Ignore `[data-agy-ext-root]` nodes uniformly across core MutationObservers and DOM scanners (`native-ui` / `native-beta-ai` / `native-i18n`, plus `[translate="no"]` in i18n) so community companion extensions coexist safely (thanks @holoiallo)
- Includes all stable changes from `v2.19.5` (Thai language and 16 global display currencies PR #232, conservative background quota sync #231, and unified settings typography and font weights #225)

### v2.20.0-beta.3

**Features (Beta Pre-release)**
- `composer` Insert native file references when pasting local files over 20 MB from the OS file manager, supporting mixed-size multi-file pastes and preserving target drafts across chat switches while excluding diff comment boxes and surfacing disconnect failures (adapted and hardened from PR #211, thanks @MayIHaveK)
- `chat` Add two default-off toggles under Conversation Enhancements: `Auto-expand thinking blocks` (keeps main-chat thinking blocks open during and after generation while respecting manual collapse) and `Auto-collapse finished MCP tool cards` (collapses completed native MCP tool cards without touching running, waiting/approval, errored, or manually expanded cards; #218, thanks @soaringmz)
- `sidebar` Add a default-off `Show creation date in sidebar titles` toggle displaying a same-size muted tabular `MM-DD` date prefix, hiding duplicate project names on grouped or subtitled rows and appending clamped project names only on ungrouped rows without a native subtitle while leaving saved titles untouched (adapted and refined from PR #216, thanks @xiaojinlucky)

**Bug Fixes**
- Includes all fixes from `v2.19.4` (Windows update `/health` timeout live renderer fallback with post-probe PID verification PR #213, PowerShell `ConstrainedLanguage` installer and credential vault diagnostics #210, and 3D progress orb animation under OS reduced-motion #215)

### v2.20.0-beta.2

**Features (Beta Pre-release)**
- `analytics` Attribute desktop (`App`) and `agy` CLI (`CLI`) sources across local, cached, SSH, and synced usage events; show source filters and row badges automatically when CLI records exist, and add a `Merge Antigravity CLI usage` toggle under Telemetry & progress (on by default, recalculating quota checkpoints on toggle; #208, thanks @zxc1518343069)
- `accounts` Add a manual OAuth authorization code fallback inside the Add Account modal using native `authService` auth-code mode, supporting direct code or callback URL paste and restoring active auth state on cancel (#195, thanks @xinjiajuan)
- `beta-ai` Add an opt-in Composer prompt enhancer (`Alt+Shift+E`, default off) under Advanced (Beta) using existing custom providers with one-click draft restore, hardened with pre-trim secret redaction across all fields, an independent opt-in recent-turn history toggle, case-insensitive `.env*` / bounded symlink checks, and fail-closed SSH handling (adapted and hardened from PR #196, thanks @nyt999sq)
- `office-preview` Add an opt-in Office preview (Beta) (default off) under Conversation Enhancements for offline `.xlsx`, `.csv`, `.tsv`, and `.docx` viewing in native file tabs and Sidecar (sheet search, pagination, outline, zoom, and excerpt attach), hardened with inert offscreen allowlist sanitization before DOM mount, ZIP dual-header and actual inflated-byte limits, and host-owned workspace root enforcement (adapted and hardened from PR #164, thanks @we1jia)

**Bug Fixes**
- Includes all fixes from `v2.19.3` (`sync --disable` & snapshot serialization #180, unpriced quota tracking #182, and subagent `waitMs: 0`/`async: true` & omitted `cwd` guard #183)

### v2.20.0-beta.1

**Features (Beta Pre-release)**
- `custom-css` Introduce a unified single-layer Custom CSS Theme Manager with built-in `Default`, `Warm paper`, and `Morandi mineral` presets (inspired by PR #204, thanks @ningyanhui), custom theme create/delete (`+ New` / `Delete`), isolated per-theme `.css` files with automatic legacy `custom.css` migration, one-click `Reset preset`, and `Copy Agent prompt` for AI-assisted styling without proprietary font overrides or DOM conflicts
- `i18n` Complete 12-language localization and Traditional Chinese parity for the single-layer Custom CSS theme controls

### v2.19.5

**Features**
- `i18n` Add Thai (`ไทย`, 13th UI language) covering native menus, settings, countdowns, and thinking-translation skip detection (PR #232, thanks @EEMEEMMEEx)
- `pricing` Expand live exchange-rate display to 16 global currencies (`USD`, `CNY`, `HKD`, `TWD`, `EUR`, `GBP`, `JPY`, `KRW`, `THB`, `SGD`, `CAD`, `AUD`, `BRL`, `TRY`, `VND`, `RUB`), with automatic zero-decimal formatting for `JPY`/`KRW`/`VND` and backward compatibility with legacy `fx-rate.json` caches (extended from PR #232, thanks @EEMEEMMEEx)

**Bug Fixes**
- `quota` Tighten background quota sync policy: periodic polling, post-turn sync, and normal Overview opens now read only the client `language_server` local cache instead of triggering `forceRefresh: true` automatically in the background; stop background polling when quota indicators and auto-switch are off and the panel is closed; add a 30-second cooldown to manual refresh and a 5-minute cooldown to exhausted auto-switch verification (#231, thanks @xCube007)
- `ui` Unify font size, weight, and line-height hierarchy across settings primary rows, sub-drawer titles, slider labels, and descriptions so sub-item labels no longer appear bolder than parent rows or cramped on macOS and other platforms (#225, thanks @inkcoalw-arch)

### v2.19.4

**Bug Fixes**
- `updates` Fix false rollbacks on Windows in-app updates when the candidate sidecar `/health` check times out: fall back to verifying the live renderer version, bundle fingerprint, and healthy state over loopback CDP while confirming the same candidate sidecar PID and identity remain alive before and after verification (adapted from PR #213 with post-probe PID verification, thanks @xiaojinlucky)
- `windows` Fix `install.ps1` / `uninstall.ps1` failing under PowerShell `ConstrainedLanguage` mode by using `$env:APPDATA` and `node --version`, and add redacted diagnostics plus actionable UI notices in `credential-vault` when `Add-Type` is blocked by ConstrainedLanguage policy (#210, thanks @Ceasers)
- `progress` Keep the 3D task progress orb animating when enabled even if OS reduced-motion is active (matching #174), while preserving automatic pause on window blur or hide (#215, thanks @Myoontyee)

### v2.19.3

**Bug Fixes**
- `sync` Fix `scripts/sync.mjs` running an immediate sync when `set-dir --disable` or `add-ssh --disable` is passed; serialize local snapshot exports in the sync coordinator and re-check the enabled flag and config version before publishing (#180, thanks @csszyft)
- `quota` Stop dropping unpriced model requests from token counts, request counts, and checkpoints so newly added models do not trigger false remote-gap detection; keep token estimates active while pausing USD extrapolation until pricing is available (#182, thanks @csszyft)
- `subagent` Support `waitMs: 0` and `async: true` in `external_worker_run` for immediate non-blocking launch and status checks under serial MCP dispatch, and prevent omitted `cwd` from falling back to the plugin install directory (#183, thanks @GavinYeow123)

### v2.19.2

**Features**
- `updates` Add Stable / Beta dual update channels in Settings -> About with full SemVer 2.0 pre-release comparison, per-channel update cache isolation, non-downgrading switch back to Stable, and compact Beta badges in About and floating update banners
- `progress` Add a `Show 3D status orb` (`progressOrb`) sub-toggle under Task Progress to unmount the 3D particle orb canvas and stop its animation loop cleanly without layout shifts (#205, thanks @lkw0831)

**Bug Fixes**
- `updates` Automatically fall back to the OS system proxy (Windows/macOS/Linux) for update checks and downloads when Powertools No-TUN proxy and env proxies are unset, falling back to direct connections if the system proxy is unreachable (#203, thanks @notsoabstract)
- `sidebar` Fix sidebar hover reply preview cards getting stuck open when leaving within 150ms or across non-row targets, adding pointer-move bounds guards and orphan cleanup (#207, thanks @Hibioru421)
- `sidebar` Fix `Hide native 4-dot spinner` failing to hide the monitoring group spinner and active subtask/subagent row spinners (#202, thanks @foreverchen9)
- `host` Add `bundleHash` content fingerprinting to live injection so same-version overwrite installs hot-reload the UI immediately without restarting

### v2.19.1

**Features**
- `custom-css` Add an opt-in (off by default) persistent hot-reloaded Custom CSS editor (`custom.css`) under General settings with inline recovery tip and AI prompt helper (#184 / PR #187, thanks `@csszyft`)
- `subagent` Add a floating selection Quote pill and follow-up composer quote chips, native collapsible tool groups, a 24-item LRU detail cache, and clear-completed controls in Subagent Workspace (PR #185, thanks `@csszyft`)
- `subagent` Upgrade Direct-API subagents to 4-protocol SSE streaming with heartbeat timeouts and transient retries, plus a model context window catalog and automatic context compaction (PR #185, thanks `@csszyft`)
- `turn-meta` Display standalone manual `/compact` turn cost right-aligned under the user bubble and filter empty/failed/429 generations from skewing compaction estimates (PR #190, thanks `@csszyft`)
- `updates` Localize release notes in Settings -> About across all 12 languages from `docs/README_<LANG>.md` with bilingual fallback and non-blocking lazy loading (PR #198, thanks `@nhattuan612`)

**Bug Fixes**
- `update` Decouple cross-version package validation (`crossVersion`), surface update errors instead of hanging on "Downloading...", add `update-worker.log` and dead-worker fast-fail, and add a close button to the downloading banner (#177 / #193 / #197 / PR #191, thanks `@jakero`)
- `subagent` Strictly scope right-hand Powertools subagents and docked pane per active conversation (auto-hiding on empty sessions with per-chat restore and Current/All toggle), harden concurrent parent attribution, fix user bubble corner clipping and flex horizontal overflow, and render inline SVG Quote and Web Search icons
- `subagent` Fix Windows npm global `codex.exe` shim detection with Store MSIX ACL hints (#176 / PR #186, thanks `@GavinYeow123`), remove hardcoded `maxTokens` caps with empty-reasoning guards (PR #178, thanks `@csszyft`), preserve Gemini `thoughtSignature` and native `functionCall.id` with explicit `syntheticId` tagging (#181 / PR #194, thanks `@BigApple12138`), and allow direct `http://` custom provider endpoints (#201)
- `ssh` / `translate` Restore missing `reconnectSshWindow` export (#170 / PR #171, thanks `@qimengdunjia`), translator `useCache`/`kind: 'title'` options, and sidecar settings sync plus `paths.home` propagation (PR #175, thanks `@everlst`)
- `accounts` Harden Windows account-switch relaunches (Junction/reparse-point blocking, receipt validation, `runSwitchExclusive` mutex, Win32 `1168` error handling) and preserve unsent composer drafts across relaunches without VBScript (#188 / PR #189, thanks `@csszyft`)
- `ui` / `i18n` Prevent Requests table timestamp and model column overlap across locales (PR #199, thanks `@jakero`), complete missing native UI translations across all 12 languages (PR #192, thanks `@Assistest`), and prevent QuickPopover Settings cards from flex-shrink clipping

**Improvements**
- `settings` Group Beta Settings toggles under Translation and Assistance & agents to remove redundant outer section headings
- `updates` Keep background `update.autoCheck` non-blocking, prevent stale-closure clobbering across language switches, and add TTL negative caching plus in-flight deduplication for localized release notes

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
