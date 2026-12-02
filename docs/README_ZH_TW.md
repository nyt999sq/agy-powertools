<div align="center">
  <img src="../assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Antigravity 2.0 原生增強外掛</strong></p>
  <p>繁體中文介面、上下文與用量統計、緊湊排版、會話分支與編輯、多帳號切換、免 TUN 代理、SSH 與 WSL2 支援</p>
  <!-- plugin-badges:start -->
  <p>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/releases"><img src="https://img.shields.io/github/v/release/WhiteBr1ck/agy-powertools?label=Release&color=2563eb" height="20" alt="Release" /></a>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WhiteBr1ck/agy-powertools/ci.yml?label=CI" height="20" alt="CI" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/WhiteBr1ck/agy-powertools?label=License&color=16a34a" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Antigravity-2.35.0-0f172a" height="20" alt="Antigravity 2.35.0" />
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933" height="20" alt="Node.js >= 22.13" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL2-475569" height="20" alt="Platform" />
  </p>
  <!-- plugin-badges:end -->
  <p><a href="../README.md">简体中文</a> | <strong>繁體中文</strong> | <a href="../README_EN.md">English</a> | <a href="README_FR.md">Français</a> | <a href="README_JA.md">日本語</a> | <a href="README_KO.md">한국어</a> | <a href="README_DE.md">Deutsch</a> | <a href="README_ES.md">Español</a> | <a href="README_RU.md">Русский</a> | <a href="README_VI.md">Tiếng Việt</a> | <a href="README_PT_BR.md">Português (BR)</a> | <a href="README_TR.md">Türkçe</a></p>
  <p>
    <a href="#介面預覽">介面預覽</a> |
    <a href="#主要功能">主要功能</a> |
    <a href="#安裝與解除安裝">安裝與解除安裝</a> |
    <a href="#設定說明">設定說明</a> |
    <a href="#更新日誌">更新日誌</a>
  </p>
</div>

<p align="center">
  <img src="./images/hero-workspace.png" alt="Agy Powertools 使用介面" width="100%" />
</p>

> 透過本機除錯介面掛載於 Antigravity 2.0 內部，以唯讀方式解析本機 SQLite 與 JSONL 會話檔案，不修改用戶端安裝檔案，也不開啟外部網頁。

---

## 介面預覽

<table>
  <tr>
    <th width="50%">上下文視窗與生成速度</th>
    <th width="50%">右側任務進度與目前額度</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-composer.png" alt="上下文視窗與生成速度" width="100%" />
      <p>在輸入框旁檢視上下文佔用、快取複用與即時生成速度；外框可選顯示目前模型的剩餘額度。</p>
    </td>
    <td>
      <img src="./images/card-overview-panel.png" alt="右側任務進度與目前額度" width="100%" />
      <p>在右側概覽檢視目前執行階段、每步耗時與各模型組剩餘額度，點擊標題即可折疊收合。</p>
    </td>
  </tr>
  <tr>
    <th>用量概覽（淺色）</th>
    <th>用量概覽（深色）</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-dashboard-light.png" alt="用量概覽淺色主題" width="100%" />
      <p>預設依本輪週限額週期統計請求次數、Token、快取命中率、參考費用、53 週熱力圖與模型健康狀態。</p>
    </td>
    <td>
      <img src="./images/card-dashboard-dark.png" alt="用量概覽深色主題" width="100%" />
      <p>隨用戶端自動切換淺色與深色主題，比較各模型的 Token 與費用佔比、快取命中率與平均速度。</p>
    </td>
  </tr>
  <tr>
    <th>請求記錄與快取異常</th>
    <th>多帳號切換與額度（預設關閉）</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-requests.png" alt="請求記錄與快取異常" width="100%" />
      <p>依帳號、模型、會話與狀態篩選單次請求，標記短間隔內異常掉快取的記錄，排除冷啟動與上下文壓縮誤報。</p>
    </td>
    <td>
      <img src="./images/card-accounts.png" alt="多帳號切換與額度管理" width="100%" />
      <p>透過作業系統原生憑證管理員在本機儲存與切換多個 Google 帳號，集中檢視 5 小時與週限額。</p>
    </td>
  </tr>
  <tr>
    <th>多語言與顯示設定</th>
    <th>免 TUN 獨立代理（預設關閉）</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-settings.png" alt="多語言與顯示設定" width="100%" />
      <p>支援九種介面語言切換，包含緊湊排版、使用者訊息底色與額度光環週期等選項。</p>
    </td>
    <td>
      <img src="./images/card-proxy.png" alt="免 TUN 獨立代理設定" width="100%" />
      <p>單獨為 Antigravity 設定 HTTP 或 SOCKS5 代理伺服器，內建連通性測試、強制 HTTP/1.1 與應用內檢查更新。</p>
    </td>
  </tr>
</table>

---

## 主要功能

- **九種介面語言**：翻譯 Antigravity 常用側邊欄、選單、權限彈窗、模型說明、設定頁與 Swarm 面板，不改動聊天正文與程式碼區塊。
- **上下文與速度統計**：在輸入框旁檢視上下文視窗佔用（含快取複用、壓縮次數與 Orchestrator 規劃/執行分模型進度）以及生成速度（`tok/s`、首字延遲、模型/工具耗時與本會話參考費用），支援子智能體統計。
- **本機用量與請求看板**：左側邊欄新增 `Powertools` 頁面，合併統計桌面端與 `agy` CLI 用量，包含用量概覽（熱力圖、模型分布、參考費用）、請求記錄、短間隔快取異常標紅、錯誤一鍵複製、配額估算與官方參考單價更新。
- **緊湊排版與階段回報**：保留用戶端字體大小，收緊正文行高與段落間距；Agent 連續呼叫工具時先簡要回報進度，整輪完成後自動收合進頂部耗時列。
- **會話分支與訊息編輯**：可從任意歷史回覆或會話選單建立分支新會話（完整保留歷史，支援含子智能體的會話）；點擊已傳送訊息旁的編輯按鈕即可於原位修改並重新傳送。
- **多帳號切換（預設關閉）**：透過 Windows 認證管理員、macOS 鑰匙圈或 Linux Secret Service 在本機隔離多個 Google 帳號，不儲存明文權杖；側邊欄底部可直接檢視額度與切換帳號，支援耗盡自動切號。
- **免 TUN 獨立代理（預設關閉）**：無須開啟系統全域代理，單獨為 Antigravity 注入代理參數與環境變數；內建連通性測試、冷啟動未啟用提醒，以及可選 `GODEBUG=http2client=0` 緩解 `EOF` 斷線。
- **SSH 遠端與 WSL2 支援**：桌面端連線 `SSH` 遠端視窗時直接讀取遠端會話與用量統計，無須在伺服器安裝外掛；Windows 版 Antigravity 開啟內建 WSL2 模式時，自動處理跨系統 CDP 連線（相容 NAT 與 Mirrored）、多帳號憑證與重啟。
- **檔案右鍵與其他實用工具**：於訊息中的檔案連結或右側檔案樹按右鍵可引用到輸入框、開啟、在資料夾中顯示、複製檔案或複製路徑（Windows 支援區網 NAS 共享路徑）；右側概覽支援可折疊的任務進度與目前額度，另提供視窗標題未讀數、可選輸入框額度光環與使用者氣泡底色。

---

## 無用但好玩

<p align="center">
  <img src="./images/card-border-beam.webp" alt="工作時輸入框流光預覽" width="100%" />
</p>

- **工作時輸入框流光（預設關閉）**：靈感源自 [border-beam-ios](https://github.com/ismnoiet/border-beam-ios)，基於圓角矩形 SDF 的輕量 WebGL 著色器。Agent 執行期間沿輸入框邊緣等速滑動流光與柔和內暈，結束後平順淡出且閒置零 CPU/GPU 記憶體與運算消耗；與額度光環同時開啟時無縫切換，內建 `Gemini`、`極光`、`炫彩`、`霓虹`、`主題色`、`額度色` 6 套配色與「試用預覽」按鈕。

---

## 安裝與解除安裝

> 環境需求：請先安裝並啟動過一次 Antigravity。優先使用本機 Node.js `>= 22.13`，若未安裝則自動使用用戶端內建的 `agy-node`，無須執行 `npm install` 或系統管理員權限。

### 方式一：交給 Agent 自動安裝（推薦）

將下面這段指令直接傳送給 Antigravity 或其他可執行本機指令的 Agent：

> 請幫我安裝 Agy Powertools：https://github.com/WhiteBr1ck/agy-powertools 。先閱讀 README 與 docs/INSTALL_AGENT.md，使用專案提供的統一安裝程式，優先使用本機 Node.js 或 Antigravity 內建執行環境。保留其他外掛、帳號設定與聊天記錄，不要強制關閉目前用戶端。安裝後確認版本並回報結果；若需要重啟請於最後提醒我。

詳細步驟請見 [Agent 安裝指南](./INSTALL_AGENT.md)。

### 方式二：命令列安裝

從 [Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) 下載最新 ZIP 並解壓縮（或 clone 本儲存庫），於專案目錄執行：

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

覆蓋安裝會保留既有設定，不會強制關閉用戶端。完成目前任務後重啟 Antigravity，左側邊欄出現 **Powertools** 即可使用。macOS 無須建立第二個 `.app` 圖示，正常開啟原版 Antigravity 時若未偵測到除錯連接埠，外掛會自動帶參數重啟一次生效（內建防迴圈保護，亦可於設定或右側「外掛 -> Powertools」關閉自動重啟並改為手動點擊重啟）。

### 更新與解除安裝

- **應用內更新**：開啟 **Powertools -> 設定 -> 關於 -> 檢查更新**，點擊 **立即更新** 自動完成 SHA-256 校驗與替換，啟動失敗會自動回滾舊版。
- **解除安裝**：執行 `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1`（Windows）或 `sh ./uninstall.sh`（macOS / Linux / WSL2）。於指令末尾加上 `--keep-settings` 可保留個人設定。解除安裝不會影響原有聊天記錄、帳號與其他外掛。

---

## 設定說明

所有選項皆在 **Powertools -> 設定** 中即時生效並自動儲存（頁面底部支援恢復預設設定）。

<details>
<summary><strong>展開檢視全部設定項、環境變數與資料目錄</strong></summary>

### 介面與顯示

| 設定項 | 預設值 | 說明 |
| --- | --- | --- |
| 啟用 Powertools | 開啟 | 外掛總開關；關閉後暫停所有介面增強，保留已儲存設定 |
| 語言 | `简体中文` | 可選擇九種介面語言 |
| 本機字體與字重 | 跟隨用戶端 | 依中文名稱或字體族名稱搜尋，選取後立即生效。字重可獨立設定，恢復預設會同時清除兩項設定。內建終端機沿用用戶端字體 |
| 緊湊排版 | 開啟 | 收緊行高至 `1.4`、段落間距與工具列高，字體大小跟隨用戶端設定 |
| 使用者訊息氣泡著色 | 關閉 | 為使用者傳送的訊息加上底色與細邊框，支援強調色、5 套預設、自訂顏色與 10%-100% 混合強度滑桿 |
| 始終顯示會話目錄 | 開啟 | 在多輪對話左側常駐顯示輪次快速跳轉目錄 |
| 切換會話時保持概覽 | 開啟 | 切換會話時保留右側概覽面板的展開狀態 |
| 專案預設顯示會話數 | `預設 (6)` | 控制側邊欄每個專案預設顯示條數（`預設 (6)` / `1-10` / `全部展開`） |
| 拖入資料夾建立專案 | 開啟 | 將本機資料夾拖曳至側邊欄即可建立或開啟專案（僅限本機視窗） |
| 拖入專案自動置頂 | 關閉 | 自動置頂透過拖放建立或開啟的專案 |
| 側邊欄執行中會話流光 | 關閉 | 於側邊欄執行中會話列顯示沿邊緣平滑移動的流光（預設跟隨輸入框配色，亦可獨立選色、隱藏原生四圓點動畫或試用預覽；等待確認時自動切換為琥珀提示色） |
| 側邊欄進行中會話監控分組 | 關閉 | 在側邊欄頂部置頂集中顯示所有進行中的會話、所屬專案、活躍子任務與等待確認提醒，支援折疊，無執行中會話時自動隱藏 |
| 工作列未讀提醒 | 開啟 | 背景對話完成時於視窗與工作列標題前顯示 `(N)` 未讀數，切回後自動清除 |

### 統計與進度

| 設定項 | 預設值 | 說明 |
| --- | --- | --- |
| 概覽預設時間範圍 | `本輪週限額內用量` | 可選本輪週限額內用量、今天、24 小時、昨天、本週、本月、30 天或全部時間 |
| 上下文圓環 | 開啟 | 在輸入框旁顯示上下文佔用圓環、快取複用與 Orchestrator 分模型拆解 |
| 速度與統計 | 開啟 | 顯示生成速度儀表，點擊檢視會話統計與參考費用 |
| 任務進度 | 開啟 | 在右側概覽顯示可折疊的任務清單、執行階段與步驟耗時 |
| 概覽顯示帳號額度 | 關閉 | 在右側概覽底部以可折疊區塊顯示各模型組的 5 小時與週剩餘額度 |
| 標題列快捷概覽 | 關閉 | 開啟後在視窗右上角標題列顯示 Powertools 快捷浮動視窗入口，無須離開目前會話即可檢視與管理全部面板 |
| 輸入框額度光環 | 關閉 | 沿輸入框外框順時針顯示目前所選模型的剩餘額度（青綠 / 琥珀 / 紅） |
| 光環額度週期 | `自動（較低項）` | 開啟光環後可選 `自動（較低項）`、`週限額` 或 `5 小時限額` |
| 工作時輸入框流光 | 關閉 | Agent 執行時沿輸入框邊框平滑旋轉流光（閒置淡出零佔用）；與額度光環同時開啟時自動無縫切換，內建 6 套色板與「試用預覽」按鈕 |
| 子智能體上下文與統計 | 開啟 | 在概覽子智能體清單、子智能體輸入框與主會話浮動視窗顯示子智能體統計 |
| 每輪耗時 / 點擊展開工具 | 開啟 | 在已完成回覆頂部顯示總耗時，點擊展開工具呼叫與階段回報 |
| 每輪底欄統計 | 關閉 | 在已完成回覆底部顯示當輪模型、快取命中率、輸入/輸出 Token 與預估費用，懸停檢視完整明細 |

### 會話增強、帳號、代理與實驗性上下文

| 設定項 | 預設值 | 說明 |
| --- | --- | --- |
| 階段回報 | 開啟 | 執行期間回報目前進度，整輪完成後收合進頂部耗時列 |
| 並行檢索與讀取 | 關閉 | 引導 Agent 在同一輪合併搜尋與讀取檔案，減少往返輪次 |
| 原生搜尋支援全文檢索 | 開啟 | 增強頂部原生搜尋框，搜尋標題的同時檢索歷史對話正文、程式碼區塊與終端機指令，點擊直達對應輪次 |
| 分支會話 / 訊息編輯 / 檔案右鍵 | 開啟 | 原生會話分支、原位訊息編輯與本機 / NAS / 檔案樹右鍵選單（含「開啟方式 >」本機應用與 `#L:C` 跳轉） |
| 辨識貼上的 SSH 指令 | 開啟 | 在「新增專案 -> SSH Host」貼上 `ssh -p 連接埠 使用者@主機` 時自動填入 `使用者@主機:連接埠`（自動忽略密碼） |
| 啟用多帳號切換 | 關閉 | 須確認風險提示；含側邊欄切換器、清單/卡片檢視、5H/週限額切換與耗盡自動切號 |
| 啟用獨立代理（免 TUN） | 關閉 | 協定 / 主機 / 連接埠輸入、連通性測試、冷啟動提醒與強制 HTTP/1.1 |
| 上下文目標（實驗性） | `預設` | 可選 `預設`、`256K`、`500K`、`1M`；`預設` 不更動用戶端原生設定 |

### 環境變數與檔案路徑

| 名稱 / 路徑 | 說明 |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | 使用獨立用戶端設定目錄時指定自訂使用者資料目錄 |
| `ANTIGRAVITY_CLI_DATA_DIR` | 自訂 `agy` CLI 資料目錄路徑（預設自動合併 `~/.gemini/antigravity-cli`） |
| `ANTIGRAVITY_CDP_PORT_FILE` | 明確指定 `DevToolsActivePort` 絕對路徑（相容 `AGY_BROWSER_ACTIVE_PORT_FILE`） |
| `~/.gemini/config/plugins/agy-powertools/` | 外掛程式與執行腳本安裝目錄 |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | 個人設定、帳號記錄、配額採樣與參考單價快取目錄 |

</details>

---

## 更新日誌

### v2.20.0-beta.7

**Beta 專項改進與效能強化**
- `translate` 全面強化翻譯器與串流思考翻譯：批次逾時回退與全半形混合預留位置還原（PR #266）、失敗重試風暴防護 / 控制列 DOM 穩定複用 / 清空快取同步 LRU（PR #267）、取代模式懸停檢視原文（PR #268）、防抖非同步原子快取落盤 / 串流尾端 `useCache: false` 與安全晉升 / 多段免費批次翻譯（PR #269，感謝 @GavinYeow123），以及輕量級裸檔名與程式碼識別符防誤翻保護（#270）
- `beta-ai` 將步驟與命令摘要翻譯（`betaActivityTranslate`）解耦為獨立開關，在手動觸發模式或關閉思考過程翻譯時仍可獨立運作（#271）
- `proxy` 強化 Keep-Alive HTTPS 代理隧道連線池、依代理作用域隔離的 TLS 工作階段重用，以及拆分連線與串流讀取逾時（PR #277，感謝 @Hi-Jiajun）
- `analytics` 為分析快取（`db-events-cache.json`、`usage-history-cache.json`）新增分塊非同步原子寫入，支援 Windows 原子重新命名重試與優雅結束落盤（PR #278，感謝 @Hi-Jiajun）

**包含 v2.19.8 全部穩定改進**
- `paste` 支援 1-32 MiB 超大剪貼簿純文字非同步寫入本機並以檔案參照插入輸入框（自動執行 14 天 / 256 MiB 清理），涵蓋全部 13 種介面語言（PR #265，感謝 @LeonMinGod）
- `composer` 修正速率統計與折線圖輔助/零輸出請求過濾及亞秒級 `xxxms` 首字耗時，修正壓縮後殘留快取占比條、超限錯誤環、1M 上下文 `<0.1%` 顯示、對數刻度 `SpeedIcon`、思考 Token 縮排說明及等比縮放 SVG 懸停座標偏移（PR #260、#261、#262，感謝 @GavinYeow123）
- `overview` 修正費用折線圖壓平、年度熱力圖縮放、未定價與 `__other__` 顯示、`yesterday`/`24h` 彙總、失效篩選回退、逾 10 萬筆請求堆疊溢位及模型列舉回填與備援 ID；區分週額度 `expired` 與 `unstarted` 狀態、新增定向 WAL / 有界同伴手動重新整理、對齊概覽與健康面板 `recorded`/`retryErrors`/`avgTps` 指標，並於視窗隱藏或切換至非儀表板分頁時暫停 15 秒輪詢（PR #273、#274、#276、#275，感謝 @GavinYeow123）
- `session` 將 `telemetry` Token 總量對齊 SQLite `requests`、對 `errorCount` 去重並於 `modelTimeMs` 計入非串流與檢查點耗時，同時依 `mtimeMs:size` 快取價表與匯率讀取（#263，感謝 @GavinYeow123）
- `accounts` 自動切號在候選查詢前後及倒數執行前重新驗證 `stillDepleted()`，並於單分組情境提供 `active` 回退（PR #259，感謝 @yulong-ge）
- `sidebar` 強化多分頁背景 `/btw` 側邊對話追蹤的 DOM / Fiber 識別與共享狀態提供者清理（#272，感謝 @foreverchen9）

### v2.20.0-beta.6

**Beta 專項修正**
- `office` 修正本機桌面視窗回報 `sshKind === 'local'` 時在 Office 預覽、本機 HTML 預覽與提示詞增強中被誤判為遠端 SSH 的問題，並在頁面重新載入後重新探測宿主狀態；還原 Office 預覽的原生連結開啟、延遲同步與兜底掛載，同時防止點擊或懸停非 Office 分頁時誤觸發預載入（PR #251，感謝 @we1jia）
- `ui` 修正設定頁提示詞增強自訂說明文字框上方約 220px 垂直空白（`.pt-enhance-meta { flex: none }`），並為三欄選擇器適配 Codex 已儲存推理強度保留與未設定模型提示（PR #255，感謝 @nyt999sq）

**包含 v2.19.7 全部穩定改進**
- `accounts` 自動切號新增觸發額度分組篩選（`autoSwitchQuotaGroup`：`any` / `active` / `gemini` / `claude`），完整支援全部 13 種介面語言（#250，感謝 @Ceasers）
- `quota` 修正額度估算 `segDelta` 抖動/回彈重複計費問題，並強化 `cycleStartMs` 邊界裁剪邏輯（#253，感謝 @fanchengliu）
- `sidebar` 側邊欄「執行中」分組支援持續追蹤背景 `/btw` 任務並附帶節流狀態檢查與過期清理（#252，感謝 @Ceasers）；Beta AI 輪次執行偵測收斂至目前會話，避免背景會話鎖住空閒或新建對話（PR #257，感謝 @nyt999sq）
- `ui` 為輸入框額度光環新增低干擾全周長背景軌道，並在視窗可見但失焦時將工作流光節流至約 20fps（#254，感謝 @axunhiro-source）；Windows 直連捷徑啟用 `windowsHide: false`（#256，感謝 @sfgawrgarf）
- `subagent` 新增 Codex `models_cache.json` 與 `[desktop]` 推理強度兜底讀取（15 秒降級 TTL），並同步子智能體工作區即時 `phase` 狀態（PR #255，感謝 @nyt999sq）

### v2.20.0-beta.5

**效能最佳化與 Beta 改進**
- `office` 消除 Office 離線預覽效能瓶頸：將 XLSX 預覽與搜尋上限約束至前 256 欄（避免稀疏 `XFD1000` 工作表導致 82 MB JSON 膨脹），新增 30 秒有界已驗證 DOCX 快取以消除分片時的 O(N^2) 磁碟讀取與 SHA-256 重複雜湊，單次解壓 XLSX ZIP 項目，停止於每 500ms 心跳中重寫 380 行樣式表，並為原生與 Sidecar 預覽新增 175ms 搜尋防抖（#245，感謝 @GavinYeow123）
- `perf` 精選並強化 PR #239 的安全效能最佳化（感謝 @Hi-Jiajun）：基於位元組偏移的增量 `transcript.jsonl` 解析（`fstatSync` 短讀保護與 16 MiB 快取上限）及 64 KB 頭部區塊標題掃描；`p50` / `p90` / `last` 首字延遲（TTFT）分位數、依思考檔位隔離快取異常偵測及 TTFT `stateValueSig` 重新整理；增量 `'append'` 思考翻譯 CDP 差量推送與雙路有序免費翻譯；帶 `ino` / `bigint` 戳記的代理設定快取；作用域隔離的 30 分鐘 `temperature` 負快取、官方 `api.openai.com` 的 `prompt_cache_key`、意圖預測推理 `maxTokens: 1024`，以及透過統一 `#228` 推理強度開關關閉 Gemini 2.5 Flash 思考
- 包含 `v2.19.6` 全部穩定功能與修正（`平均首字` / `Avg TTFT` 欄 PR #234、多裝置同步與可選家庭群組共用額度池 #237、Windows `agy-node.cmd` 與 `conhost.exe` 修正 PR #240 / #238、後端 / UI / i18n / 自動放行 / 代理修正 PR #241 / #242 / #243、子智能體 MCP 與 Codex 看門狗穩定性 #244 / #247、停駐子智能體瀏覽器遮擋修正 #248、轉錄搜尋 / 資料庫 LRU / 工作區上限 #245，以及 CDP / SSH / 重新導向 / 啟動器安全強化 #246）

### v2.20.0-beta.4

**新功能（Beta 預發行）**
- `subagent` 子智能體「執行模型」升級為三欄供應商 / 模型 / 思考等級選擇器，支援為自訂供應商模型依四協定（OpenAI / Responses / Anthropic / Gemini）設定思考等級，優先讀取介面能力中繼資料並在缺失時依模型族篩選可用檔位（#228，感謝 @huangjinbo）
- `browser` 對話與輸入增強新增預設關閉的「內建瀏覽器本機 HTML 預覽 (Beta)」開關，於內建瀏覽器網址列旁、`.html` 檔案右鍵選單及網址列本機路徑按 Enter 處提供入口，透過 128 位元隨機權杖受控回環路由安全預覽本機 HTML 與同目錄資源（#233，感謝 @meruchan0623）
- `stats` 速度儀表折線圖新增單次請求快取命中率曲線（0%–100%）與底部雙圖例讀數，長模型名稱不再遮擋序號，無快取資料時自動降級為單曲線（PR #230，感謝 @qimengdunjia）
- `translate` 思考過程翻譯與新會話標題自動翻譯新增共用的「目標語言」選項，預設跟隨介面語言，可單獨指定目標語言並獨立隔離快取（PR #221，感謝 @Aegisir）
- `motion` macOS 端流光與動效新增預設「跟隨螢幕」的「動畫幀率」上限選項（15 / 24 / 30 / 45 / 60 FPS），統一節流狀態動畫與 3D 進度球以降低高更新率螢幕 GPU 佔用（PR #226，感謝 @F1yingWhite）

**改進與相容性**
- `chat` 吸收 PR #219 改進：主對話思考塊與 MCP 卡片自動摺疊改用非冒泡 React `onClick` 並在可見浮層開啟期間暫停掃描；MCP 自動收起下方新增「收起時機」子選項（預設 `完成後自動收起`，可選 `預設立即收起`，始終保護等待確認、出錯與手動展開卡片，感謝 @soaringmz）
- `compat` 在主套件 MutationObserver 與 DOM 掃描器（`native-ui` / `native-beta-ai` / `native-i18n`）中統一忽略 `[data-agy-ext-root]`（及 i18n `[translate="no"]`）節點，保障社群伴生擴充套件安全共存（感謝 @holoiallo）
- 合併 `v2.19.5` 全部穩定改動（泰語與 16 種全球主流幣別 PR #232、保守背景額度同步 #231、設定頁排版與字重統一 #225）

### v2.20.0-beta.3

**新功能（Beta 預發行）**
- `composer` 從系統檔案管理員貼上超過 20 MB 的本機檔案時同樣自動插入原生檔案引用，支援大小檔案混合貼上並在附件上傳期間切換會話時保留原草稿歸屬，同時排除差異評論框並補齊斷線報錯提示（參考 PR #211 並做邊界強化，感謝 @MayIHaveK）
- `chat` 對話增強新增兩個預設關閉開關：「主對話思考塊預設展開」（產生中與完成後保持展開，尊重手動摺疊）與「MCP 工具卡片完成後自動收起」（涵蓋全部原生 MCP 工具卡片，不摺疊執行中、等待審批、出錯或手動展開的卡片，#218，感謝 @soaringmz）
- `sidebar` 側邊欄與布局新增預設關閉的「側邊欄標題顯示建立日期」開關，在側邊欄標題前以同字號淺灰等寬數字顯示 `MM-DD` 建立日期，在專案分組與已有原生副標題的列中自動隱去重複專案名稱，僅對無分組無副標題的孤立列附帶專案名稱且不修改原始標題（基於 PR #216 調整視覺與去重邏輯，感謝 @xiaojinlucky）

**問題修正**
- 包含 `v2.19.4` 全部穩定修正（Windows 熱更新 `/health` 逾時即時渲染器複核與 PID 後置複核 PR #213、PowerShell `ConstrainedLanguage` 安裝與憑證診斷 #210、3D 狀態球在作業系統關閉動畫時繼續播放 #215）

### v2.20.0-beta.2

**新功能（Beta 預發行）**
- `analytics` 為本機、快取、SSH 與多裝置同步的請求事件補充 `App` / `CLI` 來源標記；偵測到 CLI 記錄時於概覽與請求/錯誤清單顯示來源篩選與行內徽章，並於「統計與進度」新增「合併統計 Antigravity CLI 用量」開關（預設開啟，切換後自動重算額度檢查點，#208，感謝 @zxc1518343069）
- `accounts` 多帳號「新增帳號」等待登入介面新增手動輸入授權碼備援入口，複用原生 `authService` 切換至授權碼模式並支援貼上回呼連結自動擷取授權碼，取消登入時自動恢復目前帳號狀態（#195，感謝 @xinjiajuan）
- `beta-ai` 進階功能新增預設關閉的「輸入框提示詞增強」（`Alt+Shift+E`），複用現有四協定自訂供應商原位改寫草稿並支援一鍵還原原文；包含全欄位截斷前脫敏、獨立預設關閉的最近對話開關、不分大小寫的 `.env*` 與符號連結讀取邊界及 fail-closed SSH 處理（參考 PR #196 並做安全強化，感謝 @nyt999sq）
- `office-preview` 對話增強新增預設關閉的「Office 文檔預覽 (Beta)」，支援於原生右側檔案分頁與 Sidecar 面板離線預覽 `.xlsx`、`.csv`、`.tsv` 與 `.docx`（表內搜尋、分頁、工作表切換、目錄大綱、縮放與摘錄引用）；採用離屏先白名單淨化再掛載、ZIP 雙向標頭與實際解壓位元組限額及宿主工作區白名單校驗（參考 PR #164 並做安全強化，感謝 @we1jia）

**問題修正**
- 包含 `v2.19.3` 全部穩定修正（`sync --disable` 與快照循序寫入保護 #180、未定價模型額度統計 #182、子智能體 `waitMs: 0`/`async: true` 與省略 `cwd` 保護 #183）

### v2.19.5

**新功能**
- `i18n` 新增泰語（`ไทย`，第 13 種介面語言），涵蓋原生選單、設定頁、倒數計時與思考翻譯略過偵測（PR #232，感謝 @EEMEEMMEEx）
- `pricing` 擴展即時匯率顯示至 16 種全球主流幣別（`USD`、`CNY`、`HKD`、`TWD`、`EUR`、`GBP`、`JPY`、`KRW`、`THB`、`SGD`、`CAD`、`AUD`、`BRL`、`TRY`、`VND`、`RUB`），`JPY`/`KRW`/`VND` 自動以無小數位格式顯示並相容舊版 `fx-rate.json` 快取（基於 PR #232 擴展，感謝 @EEMEEMMEEx）

**問題修正**
- `quota` 收緊背景額度同步策略：背景定時輪詢、每輪對話結束與一般開啟概覽頁均改為僅讀取用戶端 `language_server` 本機快取，不再於背景自動觸發 `forceRefresh: true`；未開啟額度相關顯示/自動切號且未開啟面板時停止背景輪詢；手動重新整理加入 30 秒冷卻，耗盡自動切號核實加入 5 分鐘冷卻（#231，感謝 @xCube007）
- `ui` 統一設定頁主列與子抽屜標題、滑桿標籤及說明文字的字級、字重與行距層級，避免 macOS 等平台下子項標籤顯得比父列更粗或排版擁擠（#225，感謝 @inkcoalw-arch）

### v2.19.4

**問題修正**
- `updates` 修正 Windows 應用內熱更新在候選 Sidecar `/health` 逾時時誤判回退的問題：逾時後透過本機除錯連接埠複核即時渲染器版本、指令碼指紋與就緒狀態，並在探測前後複核同一候選 Sidecar PID 與身分仍存活（參考 PR #213 並補充 PID 後置複核，感謝 @xiaojinlucky）
- `windows` 修正 PowerShell `ConstrainedLanguage` 受限模式下 `install.ps1` / `uninstall.ps1` 呼叫 `[Environment]::GetFolderPath` 發生錯誤的問題（改用 `$env:APPDATA` 與 `node --version`），並在 `credential-vault` 偵測到 `Add-Type` 遭受限模式原則封鎖時輸出遮罩後的診斷日誌與可操作的介面提示（#210，感謝 @Ceasers）
- `progress` 3D 任務進度狀態球在使用者開啟該選項後，不再因作業系統關閉動畫（`prefers-reduced-motion`）而停止動畫（比照 #174），同時保留視窗失焦或隱藏時的自動暫停（#215，感謝 @Myoontyee）

### v2.19.3

**問題修正**
- `sync` 修正 `scripts/sync.mjs` 傳入 `set-dir --disable` 或 `add-ssh --disable` 時仍執行立即同步的問題；同步協調器現將本機快照匯出排入佇列循序處理，並於發布前重新確認啟用狀態與設定版本（#180，感謝 @csszyft）
- `quota` 修正未收錄定價的新模型請求遭略過導致 Token 數、請求數與檢查點漏計及誤判遠端消耗缺口的問題；週期內含未定價請求時仍維持 Token 估算並暫停美元推算，待定價補齊後自動恢復（#182，感謝 @csszyft）
- `subagent` `external_worker_run` 支援 `waitMs: 0` 與 `async: true` 以在序列式 MCP 派發下立即非阻塞啟動並查詢狀態，且省略 `cwd` 時不再回退至外掛安裝目錄（#183，感謝 @GavinYeow123）

### v2.19.2

**新功能**
- `updates` 於 **設定 -> 關於** 新增「穩定版 (Stable)」與「測試版 (Beta)」雙更新管道，支援 SemVer 2.0 預發行版本比較、依管道隔離快取、切回穩定版不強制降級，以及精簡的 Beta 徽章
- `progress` 於「任務進度」下方新增「顯示 3D 狀態球」（`progressOrb`）子開關，關閉後可停用 3D 狀態球畫布並妥善停止動畫迴圈，同時不造成版面位移（#205，感謝 @lkw0831）

**問題修正**
- `updates` 當 Powertools 免 TUN 代理與環境變數代理皆未設定時，自動回退至作業系統代理（Windows/macOS/Linux），並於系統代理無法連線時自動回退為直連（#203，感謝 @notsoabstract）
- `sidebar` 修正側邊欄懸停回覆預覽卡片於 150ms 內移出或游標移往非列目標時卡住未關閉的問題，新增指標移動邊界防護與孤立卡片清理機制（#207，感謝 @Hibioru421）
- `sidebar` 修正「隱藏原生四圓點旋轉動畫」未能隱藏監控分組旋轉圖示與進行中子任務/子智能體列旋轉圖示的問題（#202，感謝 @foreverchen9）
- `host` 為即時注入加入 `bundleHash` 內容指紋，使同版本覆寫安裝無須重啟即可立即熱重載介面

### v2.19.1

**新功能**
- `custom-css` 新增預設關閉、可持久化並支援熱重載的自訂 CSS 編輯器（`custom.css`）與 AI 提示詞助手（#184 / PR #187，感謝 `@csszyft`）
- `subagent` 新增選取文字浮動「引用」按鈕與追問輸入框引用標籤、原生折疊工具分組、24 項 LRU 詳情快取，以及「清除已完成」按鈕（PR #185，感謝 `@csszyft`）
- `subagent` 新增直連 API 四協定 SSE 串流輸出（含心跳逾時與自動重試），以及搭配模型上下文視窗目錄的自動上下文壓縮（PR #185，感謝 `@csszyft`）
- `turn-meta` 於使用者氣泡下方右對齊顯示獨立手動 `/compact` 輪次費用，並過濾空白、失敗與 429 生成記錄以免拉偏壓縮估算（PR #190，感謝 `@csszyft`）
- `updates` 於 **設定 -> 關於** 依 `docs/README_<LANG>.md` 完整在地化全部 12 種語言的更新日誌，支援雙語回退與非阻塞延遲載入（PR #198，感謝 `@nhattuan612`）

**問題修正**
- `update` 解耦跨版本更新套件校驗（`crossVersion`），發生錯誤時直接呈現錯誤詳情而非停在「正在下載...」，新增 `update-worker.log` 與 Worker 異常終止快速失敗機制，並為下載中更新橫幅新增關閉按鈕（#177、#193、#197 / PR #191，感謝 `@jakero`）
- `subagent` 將右側 Powertools 子智能體概覽與停靠側欄嚴格限定於目前活動會話（切換至空會話時自動隱藏，並支援依會話恢復與內嵌「目前 / 全部」切換），強化併發父會話歸屬判定，修正使用者氣泡圓角裁切與 Flex 橫向溢位，並將「引用」與「網路搜尋」改用內嵌 SVG 圖示
- `subagent` 修正 Windows npm 全域 `codex.exe` 墊片偵測並補上 Store MSIX ACL 權限提示（#176 / PR #186，感謝 `@GavinYeow123`）；移除硬編碼 `maxTokens` 上限並加入空思考保護（PR #178，感謝 `@csszyft`）；保留 Gemini `thoughtSignature` 與原生 `functionCall.id` 並顯式標記 `syntheticId`（#181 / PR #194，感謝 `@BigApple12138`）；允許直連 `http://` 自訂 AI 供應商端點（#201）
- `ssh` & `translate` 還原 `lib/native-client.js` 中遺失的 `reconnectSshWindow` 匯出（#170 / PR #171，感謝 `@qimengdunjia`）、`lib/translator.mjs` 中的 `useCache`/`kind: 'title'` 支援，以及 Sidecar 設定同步（PR #175，感謝 `@everlst`）
- `accounts` 強化 Windows 重啟安全性（Junction/重解析點檢查、回執驗證、`runSwitchExclusive` 互斥鎖與 Win32 `1168` 錯誤區分），並在無須 VBScript 的情況下跨帳號切換重啟保留未傳送的輸入框草稿（#188 / PR #189，感謝 `@csszyft`）
- `ui` & `i18n` 去除 Beta 設定重複區段標題（「翻譯」/「輔助與代理」），修正 QuickPopover 設定項因 flex-shrink 遭裁切、修正各語言下「請求」表格時間戳與模型欄重疊問題（PR #199，感謝 `@jakero`），並補齊全部 12 種語言遺失的原生介面翻譯（PR #192，感謝 `@Assistest`）

### v2.19.0

**新功能**
- `overview` 概覽新增依專案/工作區用量分布圓環圖與 28 格活動熱力清單，支援依 Token、請求數與費用切換（PR #167，感謝 `@hankexu`）
- `ssh` Linux SSH 視窗支援遠端多帳號憑證加密備份、切換重連與依請求時段歸屬用量統計（#170 / PR #171，感謝 `@qimengdunjia`）
- `sidebar` 側欄「進行中」置頂監控分組支援可選保留未讀會話、拖曳或鍵盤調高及懸停回覆預覽（#165 / PR #172，感謝 `@FlowerOfFire`、`@openai0229`）
- `translate` 進階功能新增可選「新會話標題自動翻譯」，直接呼叫本機原生介面重新命名新會話且不覆蓋歷史與手動修改標題（PR #175，感謝 `@everlst`）
- `auto-allow` 統計與增強新增預設關閉的「自動允許權限審批」，支援授權範圍與僅 Turbo 模式限制（PR #166，感謝 `@shusfun`）
- `windows` 免 TUN 代理新增 Windows 桌面一次直啟捷徑，雙擊直接注入代理與除錯埠，免去冷啟動後二次重啟（#168，感謝 `@wuyi-levard`）
- `ui` 最佳化窄視窗排版、分頁內容橫滑切換、統一浮卡收合動效與固定吸頂篩選列（PR #162，感謝 `@ChouChiu`）

**問題修正**
- `subagent` 精簡輔助側欄頂欄僅保留標題與核心按鈕，收窄內容欄與輸入框至 680px 對齊原生風格，並移除頂欄多餘的「子智能體」分頁
- `subagent` 修正 Codex 與直連子智能體上下文視窗誤算：即時讀取 Codex rollout `last_token_usage` 與模型真實視窗，同時修正 Anthropic 分離快取統計
- `subagent` 修正長任務子智能體觸發 3 分鐘 MCP 逾時的問題：背景任務解耦執行、預設 120s 優雅讓出並支援 `waitOnly` 無縫續等，同時引入活躍串流閒置看門狗
- `quota` 修正新環境登入已消耗帳號時額度估算偏低的問題：持久化週期遠端消耗標記（超過 16 個檢查點不遺失），放寬首次採樣遠端判定，並在累積有效本機增量段後優先依真實增量推算
- `accounts` 修正側欄帳號浮層超過 3 個帳號時卡片互相擠壓重疊的問題（#173，感謝 `@onekuta`）
- `tooltip` 修正每輪底欄統計懸停彈窗移出後無法關閉的問題（#169，感謝 `@Hibioru421`）
- `motion` 使用者手動開啟的輸入框與側欄流光不再因 Windows 關閉系統動畫效果而靜止不動（#174，感謝 `@YttriumWillow`）
- `windows` 安裝與熱更新在中文/非 ASCII 使用者名稱或 `agy-node.cmd` 失效時自動回退至本機純 ASCII 路徑 `node.exe`，解決 Sidecar 無法啟動問題（#138，感謝 `@xyjddd`）

**效能最佳化**
- `motion` 視窗失焦或隱藏時自動暫停輸入框流光與 3D 進度球渲染以降低背景資源佔用（PR #162）
- `sidebar` 收窄懸停回覆預覽時的 DOM 觀察範圍，避免監聽全頁節點與重複觸發版面計算

### v2.18.0
- **子智能體 (Powertools)（Beta，預設關閉）**：透過官方 MCP（`agy-powertools_external`）與漸進式 Skill，將本機程式碼庫的讀寫、測試與審查任務委派給本機 OpenAI Codex（自動偵測獨立 `codex` CLI 與 Windows Store / macOS `Codex Desktop` 內建二進位檔，依原始大小寫動態取得模型目錄與單一模型推理強度）或四協定自訂供應商模型；零 `PreInvocation` Hook，不增加一般對話的額外 Token 消耗。
- **原生停靠側欄、分頁與全螢幕工作區**：右側概覽新增 `32px` 單列 `子智能體 (Powertools)` 清單（含上下文圓環與精確模型名稱）；點擊即可於原生輔助分欄停靠檢視並融入原生分頁列，或展開為獨立全螢幕工作區，複用原生 Markdown、折疊區塊與使用者氣泡呈現思考過程、工具呼叫、`+X -Y` 檔案變更、上下文與速度浮動視窗、底部多輪續聊，以及可複製的 Codex 終端機接管指令。
- **工作區工具引擎與四協定原生網路搜尋**：直連 API 供應商子智能體支援行號讀取、glob/grep 全域搜尋、LCS 精確行差異統計、單輪唯讀工具並行執行、逐步驟原子持久化會話狀態，以及 OpenAI / OpenAI Responses / Anthropic / Gemini 四協定原生網路搜尋（不支援時自動降級並快取）。

### v2.17.3
- **新增輸入框貼上長文本自動轉為原生 `.txt` 附件（closes #135）**：在「統計與增強 -> 會話增強」新增預設關閉的「貼上長文本自動轉為附件」開關及可設定觸發閾值（`1,000` / `2,000` / `4,000` / `8,000` 字元）；開啟後於主/子智能體輸入框貼上超長日誌或程式碼自動轉為 Antigravity 原生 `pasted-N.txt` 附件（僅存於會話私有 `.user_uploaded/` 目錄，不污染專案工作區與 Git），內建超過 1MB / 已滿 5 個附件 / 含圖片檔案 / SSH 受限時自動回退原生貼上，以及異常全文恢復保底機制。
- **新增多裝置用量同步與概覽裝置分布（整合並加固 PR #140，感謝 `@oxibys`）**：在「系統與維護」新增預設關閉的「多裝置用量同步」，支援透過共享目錄或 SSH 彙總多台裝置的請求與費用統計（不傳輸聊天正文），同步新增概覽頁「裝置分布」圓環與裝置篩選、請求表裝置標記以及命令列 [scripts/sync.mjs](../scripts/sync.mjs)；加固關閉狀態零 I/O 與零 SSH 掃描、`sync.status` 全非同步非阻塞防 SMB/NAS 卡頓、對端 JSON 白名單校驗與路徑防護、`retryErrors` 與 `CHECKPOINT` 壓縮相容、接入 [atomic-fs.mjs](../lib/atomic-fs.mjs) 原子寫入與全 12 語種對齊。
- **新增免 TUN 代理「一鍵自動檢測本機代理」（參考並精簡重寫 PR #155，感謝 `@x1han`）**：新增純非同步 [proxy-detect.mjs](../lib/proxy-detect.mjs)，僅在點擊「帳號與代理 -> 網路代理」中的「自動檢測」時按需探測系統代理（Windows 完整路徑 `reg.exe`、macOS `scutil`、Linux `gsettings` 手動模式、WSL2 宿主機）、環境變數與 6 個常見代理埠（避開 `8080`/`8888` 開發伺服器），全部經真實 TLS+HTTPS 連通校驗杜絕誤判；切換至不同 `host:port` 候選項時強制清空舊 `authDraft` 防止憑證跨代理外洩，並完整覆蓋 12 種介面語言。

### v2.17.2
- **修正意圖預測未捕獲異常導致伴生程序崩潰及推理模型相容性（closes #152）**：修正 [intent-predictor.mjs](../lib/intent-predictor.mjs) 取消或請求失敗時 `.finally()` 衍生拒絕引發的 Node 24 伴生程序崩潰；`maxTokens` 由 `70` 提升至 `256`、禁止快取空結果並自動剝離 `<think>`/`<thought>` 區塊；[ai-provider.mjs](../lib/ai-provider.mjs) 支援省略 `temperature` 並在介面因 `temperature` 回傳 HTTP 400 時自動無參數重試一次；思維翻譯手動模式下按鈕自動置頂顯示，無需捲動長思考區塊。
- **右側「任務進度」重構並即時解析原生 `update_steps` 清單（closes #139）**：[progress.mjs](../lib/progress.mjs) 解析 `PLANNER_RESPONSE` 中的 `update_steps`（相容 JSON 字串與陣列、對應全部 5 種狀態並與 `task.md` 依最新時間共存、未完成清單跨輪續接）；[native-panels.js](../lib/native-panels.js) 保留無外環純 3D 粒子球，新增 20 點微距點陣膠囊進度條、對齊 Antigravity 原生單色清單圖示（非執行態暫停步驟自動切為雙豎線 `pause` 替代靜止缺口圓），有步驟清單時預設將工具軌跡收納至底部 `工具呼叫 N >` 點擊就地展開。
- **統計並計價 `CHECKPOINT` 上下文壓縮請求（整合並精修 PR #161，感謝 `@csszyft`）**：[database.mjs](../lib/database.mjs)、[analytics.mjs](../lib/analytics.mjs)、[dashboard.mjs](../lib/dashboard.mjs) 與 [session-parser.mjs](../lib/session-parser.mjs) 將真實上下文壓縮請求（`kind: 'compaction'`）納入用量、估算費用與額度估算，補齊真實模型列舉並依前序生成確定性備援、排除壓縮預填充對正常解碼速度 `avgTps` 的拉低、維持單輪費用與 Token 一致，並在請求表展示 `.pt-compaction-tag` 標記與 12 語種懸停明細。
- **全倉原子寫入加固、安全加固與代理/更新/macOS 穩定性修正**：
  - **唯一暫存檔原子寫入（closes #144）**：新增共用 [atomic-fs.mjs](../lib/atomic-fs.mjs)（`${filePath}.${pid}.${uuid}.tmp` + `wx` 獨佔建立 + Windows 重新命名重試 + `finally` 清理），全倉 10 處設定與快取寫入統一遷移，根治多 sidecar 並行 `ENOENT`。
  - **本機輔助頁驗證 fail-closed（closes #146）**：[sidecar-ui.mjs](../lib/sidecar-ui.mjs) 在 `token` 缺失或為空白時對 `/api/*` 一律回傳 `401`，並改用 `crypto.timingSafeEqual` 常數時間校驗。
  - **共享代理檢查更新 Web Releases 備援（closes #151，整合 PR #153，感謝 `@BlankXP`）**：GitHub API 觸發 403/429 限流時自動備援至嚴格校驗網域、重新導向與 4KB `.sha256` 上限的 Web Releases 通道，保留同版本已快取更新日誌並全鏈路多語言化 `RATE_LIMITED` 提示。
  - **代理自動重啟熔斷死鎖修正（closes #141）**：修正偵錯埠就緒誤清除 `lastProxyAutoRelaunchAt` 導致的死鎖，導入 30 分鐘熔斷自動衰減 TTL、修改代理或手動重啟自動清零並在設定頁透出熔斷狀態提示。
  - **macOS Helper 誤判修正（closes #157，整合並補齊 PR #158，感謝 `@xiaozixiaobei`）**：在 `resolveMacSourceApp` 與 `resolveAntigravityExecutable` 兩處統一過濾 `Antigravity Helper.app` 與 `Contents/Frameworks` 內嵌套件。
- **互動體驗打磨與多語言擴展**：
  - **新增土耳其語（`tr`）支援，擴展至 12 種介面語言（整合並補齊 PR #142，感謝 `@brhnshn`）**：補齊全部 9 個外部語言包 100% 詞條對齊、土語翻譯偵測、重建含 `tr` 的日曆元件 [lib/calendar-vendor.js](../lib/calendar-vendor.js)、新增 [docs/README_TR.md](README_TR.md) 並更新全部 12 份 README 頂部語言切換列。
  - **行內步驟與命令摘要翻譯（整合並加固 PR #143，closes #145，整合 PR #156；感謝 `@Hi-Jiajun`、`@oxibys`）**：在思維翻譯下新增預設關閉的「同步翻譯步驟與命令摘要」（`betaActivityTranslate`）子開關與批次翻譯通道（關閉零開銷、保護原文屬性、AI 並行限流），同步補齊遺漏的子智能體與 Swarm 12 語種靜態翻譯；補齊方案升級提示 12 語種翻譯並支援 `custom-i18n.json` 變更 4 秒自動熱重載；修正分支會話預設標題與規則中硬編碼中文。
  - **浮動視窗微互動與狀態修正**：精選吸收 `PR #149`（感謝 `@zhangr930103`）兩項微互動——速度統計浮動視窗新增最近 14 次請求吞吐折線圖與懸停準星、上下文浮動視窗新增堆疊條與圖例雙向懸停高亮及本步快取雙色拆分條；帳號額度浮動視窗進度條最佳化為更俐落清晰的 6px 圓角直線進度條；概覽頁切換非自訂週期自動持久化為預設週期（closes #160）；側邊欄流光同步感知執行中的側邊對話（Side Question）與子智能體（closes #150）。

### v2.17.1
- **輸入框額度指示器支援同心雙環同時顯示 5 小時與週限額（closes #136，吸收 PR #137 思路，感謝 `@CryingCamel`）**：在「設定 -> 統計與增強 -> 額度週期」新增 `5 小時 + 週限額` 選項；採用單一統一按鈕與 `17x17` Apple 風格同心雙環 SVG（外環為 5 小時限額、內環為週限額，雙環與 `94% / 77%` 雙數各自獨立語義著色，點擊開啟唯一「帳號額度」浮動視窗，單池模型自動退化為單環，相容靜謐灰、僅顯示圖示與窄欄響應式排版）。
- **修正開啟子智能體統計後巢狀子智能體展開按鈕消失的問題並新增懸停完整標題浮動提示（closes #132，參考 PR #134，感謝 `@PIGzyj233`）**：維持右側概覽子智能體 32px 單列緊湊版面，為巢狀父節點同行掛載 React 安全展開代理按鈕（含 `expand_more` 備援與即時子數量監聽），並為所有子智能體標題掛載複用主題浮動提示，滑鼠懸停標題向左展示完整未截斷標題。
- **工作時輸入框流光與側邊欄執行中會話流光新增無段調速滑桿（closes #127）**：在「動效與側欄」分別為兩處流光新增 `0.25x - 2.0x` 連續調速滑桿（預設 `1.0x`，步進 `0.05x`，支援設定匯出匯入，並提供即時平滑調速且不重設 WebGL 相位與同步設定預覽）。
- **修正應用程式內更新遇到版本變化陷入重試死循環的問題（closes #124）**：當 12 小時快取落後於最新 Release 時，後端在 `update.install` 回傳結構化 `VERSION_CHANGED` 資訊並立即重新整理 `update-check.json`；「關於」頁、右下角提醒浮卡與伴生輔助頁自動同步為最新版本，同時在安裝失敗狀態補充「重新檢查」按鈕。
- **修正 macOS 一次直啟無回應與冷啟動自動重啟踢掉登入態的問題（closes #126，closes #128，整合 PR #129，感謝 `@statertly-pixel`）**：
  - 過濾指向 Electron Helper（`Antigravity Helper`）的 `RECORDED_NODE` / `nodePath`，並在升級時自動修復先前產生的損壞 `.app` 啟動器（#126 / PR #129）；
  - macOS 冷啟動自動重啟新增啟動寬限期（`missingPortPolls >= 2`），改為先優雅結束主程序並等待整個 `.app/Contents/` 程序樹（含 `Contents/Frameworks/` Helper 與 `language_server`）完全結束後再單實例拉起（自 `/usr/bin/open` 移除 `-n` 並清理 `cleanGuiEnv` 殘留環境變數）。
- **磁碟持久化增量 DB 事件快取與大型歷史紀錄看板效能大幅最佳化（整合並加固 PR #122，感謝 `@lnb-git`）**：在 `plugin_data/agy-powertools/db-events-cache.json` 持久化以 `.db/-wal` 指紋索引的增量事件快取，避免 `dashboard` 與 `quota.observe` 每次非必要地強制全量重掃 SQLite；加固快取檔名正規表示式校驗、反序列化事件欄位結構校驗與標準化，以及顯式 `force: true` 立即落盤。
- **新增巴西葡萄牙語（`pt-BR`）在地化支援，擴展至 11 種介面語言（整合並補齊 PR #123，感謝 `@weesrnp`）**：將 `pt-BR` 補齊至 `v2.17.1` 全部 724 條 `uiEntries` 100% 鍵位對齊、在 [lib/translator.mjs](../lib/translator.mjs) 接入葡語翻譯與跳翻偵測、重建含 `ptBR` 的日曆元件 [lib/calendar-vendor.js](../lib/calendar-vendor.js)、新增 [docs/README_PT_BR.md](README_PT_BR.md) 並於全部 11 份 README 頂部語言切換列加入 `Português (BR)`。

### v2.17.0
- **新增設定頁第 6 分組「進階功能」（實驗性 AI 能力預設全部關閉，零位元組按需延遲載入）**：
  - **思維過程翻譯（Beta）**：預設內建免登入 **Google 翻譯**（Google Translate，`translateHtml` + `gtx` + 微軟 Edge 三級備援，複用外掛獨立代理通道，無需設定即可開箱使用），亦可切換為自訂 AI 模型串流翻譯；嚴格限定僅作用於思考過程折疊區塊，自動佔位保護程式碼區塊、行內程式碼、URL 與識別碼；支援僅顯示譯文 / 雙語對照、自動視埠延遲載入 / 手動點擊、單區塊左對齊「原文 / 譯文」即時切換、串流完成後自動合併整塊快取實現二次點開零重新載入，以及關閉開關自動清除本機 `0600` 7 天快取。
  - **輸入框意圖預測（Beta）**：回覆完成且主輸入框為空時自動按需產生下一步續寫建議，切換至歷史空閒對話僅在主動點擊或鍵盤 `Tab` 聚焦空輸入框時按需觸發（側邊欄翻看歷史零消耗）；產生等待超過 `160ms` 會在行內輪播柔和呼吸的 10 語種俏皮提示，就緒後直接以淺灰字與極簡 `Tab` 標記替換原生佔位符（按 `Tab` 僅填入絕不自動傳送，刪回空輸入框立刻從記憶體恢復本輪建議，打字/貼上/輸入法組字/按 `Esc` 立即取消並中止在途請求，零磁碟持久化）。
  - **多協定「自訂供應商」與統一「模型分配」**：升級底層代理通道 [proxy.mjs](../lib/proxy.mjs) 支援 POST/JSON/SSE 串流傳輸；支援獨立管理多個自訂供應商（存於獨立 `0600` 本機檔案 `ai-providers.json`，不隨設定匯出匯入），彈窗複用價格頁同款分段控制項切換 **OpenAI 相容**、**OpenAI Responses**、**Anthropic 相容**、**Gemini 相容** 四大協定，內建 API 金鑰明文/密文切換眼睛按鈕、一鍵拉取並搜尋勾選模型與連通性測試，並在下方統一為預設模型、思考翻譯與意圖預測分配模型。
- **輸入框底欄指標靜謐化與 MD3 波浪進度條帳號額度浮動視窗（closes #115，closes #116）**：
  - 「統計與增強」新增 **底欄指標樣式**（`語義彩色` / `靜謐灰`）與 **僅顯示圖示**（隱藏行內數字，類似 Codex 極簡底欄，點擊展開完整明細），同步覆蓋主輸入框與子智能體輸入框；「輸入框額度光環」新增 **靜謐單色** 配色選項。
  - 新增可選 **輸入框額度指示器**（預設關閉）及獨立 **額度週期** 選擇（`自動（較低項）` / `5 小時限額` / `週限額`），追蹤目前模型所屬額度池；點擊展開全新重構的 `268px` 緊湊「帳號額度」浮動視窗，採用 **Material 3 Expressive 波浪進度條**（正弦波浪活躍軌、4px 斷口、直線底軌與終點圓點）與清晰的分組字號層級。
- **窄視窗固定右側概覽面板（closes #114）**：在更名後的 **「動效與側欄」** 分組新增「窄視窗固定概覽面板」（預設關閉），並在概覽標題列內建原生風格單色圖釘按鈕（未固定描邊、固定後純色實心無底框）；開啟後在窄視窗下自動保持右側概覽側停不收起，同時尊重手動折疊。
- **設定與快捷浮動視窗體驗統一打磨**：
  - 右上角「標題列快捷概覽」與管理頁支援持久化記憶上次存取的分頁與設定子分組，關閉重開或切換會話後直接回到上次位置；
  - 設定頁第二分組更名為 **「動效與側欄」**，並將翻譯引擎/顯示/觸發方式、底欄指標樣式、光環配色與側邊欄流光樣式等選項按鈕統一收斂為齊整的下拉選擇器；
  - 全部新功能與 10 條載入提示完整同步 10 種介面語言，並補齊繁體中文詞表與全量自動化測試。

### v2.16.14
- **緊急修正 Windows 切號報 `process-list-unavailable` 略過憑證恢復的回歸問題（closes #120）**：重構 [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) 的 `listWindowsCredentialWriters()`，不再呼叫容易在桌面多程序環境下逾時的無映像 `tasklist /FI USERNAME` 掃描；改為先執行快速全量 `tasklist /FO CSV /NH` 並放行非目標 `PID 0`（`System Idle Process`），僅在存在殘留憑證寫入程序時按具體 `IMAGENAME + USERNAME` 窄查詢並相容中文/英文無符合提示。
- **修正 WSL2 模式下代理重啟失敗與 `not-applied` 狀態失配循環（closes #113）**：WSL2 重啟一律將 `relaunch-worker.mjs` 複製至 Windows `%TEMP%` 並切換對應工作目錄（避免 9P UNC 路徑卡頓超過 6 秒 ACK 逾時）；補齊重啟參數 `--wsl-distro=<distro>` 透傳與白名單校驗；在 [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) 針對 WSL2 任務透過 `WSLENV` `/u` 單向透傳代理環境變數、`AGY_POWERTOOLS_PROXY_SPEC` 與 `GODEBUG`，關閉代理時自動清理。
- **SSH 遠端優先探測支援 `node:sqlite` 的 Node 22.5+ 執行環境（整合 PR #117，感謝 `@dubhe`）**：在 [ssh-remote.mjs](../lib/ssh-remote.mjs) 中按版本管理器（`nvm`、`fnm`、`mise`、`asdf`、`volta`）與 `~/.antigravity-hub-server/bin/agy-node` 探測支援 `node:sqlite` 的最高版本 Node，並加固版本號區段錨定比對與 `set -e` 相容性。

### v2.16.13
- **人民幣計價改用背景靜默即時匯率（離線備援 `6.7`，介面零額外設定）**：在 [pricing.mjs](../lib/pricing.mjs) 新增 `createExchangeRateStore`，選擇人民幣顯示時背景經由 `createProxyFetcher()` 自動拉取免費公開即時匯率（主源 `open.er-api.com`、備源 `api.frankfurter.app`，24 小時本機快取，離線或異常靜默備援 `6.7`），並移除設定頁與價格頁的手動匯率輸入框與參考匯率提示。
- **修正 Antigravity 2.35.2 回覆底部操作列未掛載「每輪底欄統計」與「... 回答分支」按鈕（closes #111）**：新增單一職責的 `findResponseActionRow()`，支援在單輪容器內向外回溯（越過 `[data-turn-content]` / `worked-for-collapsible`）並剝離單按鈕 tooltip 包裝層，依屬性、圖示字形、tooltip 關聯節點與 React fiber 分層備援辨識，同時恢復 `responseDoneCache` 快取命中。
- **修正標題列快捷概覽浮動視窗在視窗縮窄時過早按 `64vw` 收縮的問題（closes #110，整合 PR #109，感謝 `@qimengdunjia`）**：將 `.pt-qp-pop` 寬度改為基於觸發器可用左側空間的動態 `--pt-qp-max-w`，在 `960px–1468px` 視窗下充分利用左側餘裕空間維持寬螢幕雙欄排版，並在關閉、停用或卸載時清理屬性。
- **新增越南語（`vi`）在地化與 `docs/README_VI.md`（整合 PR #112，感謝 `@nhattuan612`）**：擴展至 10 種顯示語言，補齊 `v2.16.12`+ 全量 623 條 `uiEntries` 對齊、修正 `Worked for` / `Đã xử lý` 匹配一致性，並在全部 10 份 README 頂部接入 `Tiếng Việt` 語言切換入口。

### v2.16.12
- **全新分層設定介面與即時跨組搜尋**：將設定頁重構為 5 個頂部分段分類（一般與外觀、流光與側邊欄、統計與增強、帳號與網路、系統與維護）並配備右側即時跨組搜尋框；將 4 項從屬開關（四圓點隱藏、光環週期、點擊耗時展開工具、拖入置頂）收進對應父開關抽屜，移除 3 個在頁面內可直接切換的重複偏好列，將匯出/匯入/恢復預設整合為單列並精簡文案，「關於」與更新卡片常駐底部。
- **側邊欄執行中會話流光新增「內發光脈衝」與「外光暈脈衝」動效**：採用 1px 極細彩邊與 3 團互質週期非同步呼吸漂移光斑、多彩配色板連續色相流動以及緊湊防裁切外光暈，統一預覽框尺寸消除切換跳動，完整適配九種語言與淺深色主題，保留「底部掃光」預設樣式。
- **新增 macOS 一次直啟混合方案（closes #87，closes #101，整合 PR #105，感謝 `@puyialeng233-spec`）**：新增共用即時設定直啟引擎 [launch-macos.mjs](../scripts/launch-macos.mjs) 與設定頁僅限 macOS 顯示的「建立啟動圖示 / 在 Finder 中顯示 / 刪除啟動圖示 / 複製直啟指令」，按需在 `~/Applications` 產生 `LSUIElement` 輕量化 `Antigravity (Powertools).app`（自動同步原版 `.icns` 圖示與 `lsregister -f/-u` 快取重新整理，解除安裝零殘留）。
- **新增 Token 計數單位、極簡人民幣計價與小時級時長進位**：
  - 「統計與增強」新增 **Token 計數單位**（國際通用 `K / M / B` 現已對超過 10 億進位為 `B`，可選簡中計數 `万 / 亿` 與繁中 `萬 / 億`）；
  - 新增 **費用顯示幣別**（美元 `$` / 人民幣 `¥`，零外部網路相依、內建參考匯率 `7.2` 並支援於抽屜內手動自訂匯率，全域聯動概覽、請求表、價格頁、會話統計與每輪底列）；
  - 會話統計與子智能體耗時滿 1 小時自動進位為「小時 / 分 / 秒」（如 `21小時53分18秒` / `21h 53m 18s`），任務進度鐘錶滿 60 分鐘同步進位為 `h:mm:ss`。
- **介面細節與互動最佳化**：修正點擊上下文圓環時因自動聚焦導致首個子智能體浮動提示誤彈的問題，並將子智能體浮動提示收窄至僅懸停子智能體名稱時觸發；移除右側「任務進度」圓環與標題的多餘浮動提示；移除會話統計中無用的「快取觀察」列；修正流光「停止預覽」按鈕圖示顯示為 `stop` 文字的問題。
- **後端穩定性與安全邊界加固（選擇性整合 PR #102 / PR #103 / PR #105 / PR #106，感謝 `@puyialeng233-spec`）**：
  - 在 `sidecar.json` 與更新器中明確寫入 `NODE_USE_ENV_PROXY: "0"` 隔離宿主環境變數干擾；
  - Windows 重啟器支援 `language_server_windows_*.exe` / `agy.exe` 辨識與 `tasklist` 異常 fail-closed，保留自訂 `ANTIGRAVITY_USER_DATA_DIR`，憑證信箱空值 fail-closed 並將 Win32 JSON 解析升級為 `.NET JavaScriptSerializer`，補齊多帳號額度歸因保護與切號鎖；
  - 伴生輔助頁更新狀態機新增 `submitting` 階段、單調遞增 `requestId` 與 `lastUpdateActionAt` 消除輪詢競態；
  - [lifecycle.mjs](../lib/lifecycle.mjs) 與 [update-manager.mjs](../lib/update-manager.mjs) 補全 `realpathSync.native` 根路徑 TOCTOU 釘死與全路徑 `assertOwnedPath` 校驗。

<details>
<summary>檢視歷史版本（v2.16.4 - v2.16.11）</summary>

### v2.16.11
- **修正 SOCKS5 代理下伴生程序當機與重啟穩定性（#93，#64）**：移除會使 Node `fetch` 在 SOCKS5 環境下異常的 `NODE_USE_ENV_PROXY`，[pricing.mjs](../lib/pricing.mjs) 統一改走 `createProxyFetcher()`；Windows 重啟 ACK 等待延長至 6 秒並於失敗時清理 `lastRelaunchAt`，支援外部代理設定變更時自動重啟，捷徑修補改為非阻塞執行，且 4 秒除錯連接埠輪詢不再誤清 24 小時重啟熔斷狀態。
- **徹底修正多帳號切換後串號/帳號錯位與 macOS 憑證前綴相容性（#97，#95）**：新增 `refreshHash` 去重與碰撞保護，切號重啟僅在目前使用者作用域內結束殘留 `language_server.exe`，並於退出後動態回填目標憑證及清理 `credential-user-scope`（遇提權程序或暫時性異常絕不使客戶端停在關閉狀態），補充 `fromLsAddress` 校驗與 `switchMismatch` 自癒提示；JS 與 Win32 C# 端統一解包 macOS `go-keyring-base64:` 前綴。
- **修正 Windows `.gemini` 聯接點更新失敗與伴生輔助頁更新狀態卡死（#96，#100）**：[lifecycle.mjs](../lib/lifecycle.mjs) 僅放行 `.gemini` 根目錄 NTFS Junction/符號連結並保留子路徑安全檢查、補充跨磁區 `EXDEV` 回退，於「關於」頁透出安裝錯誤詳情；修正伴生輔助頁在更新狀態從 `installing` 回到 `idle` 後停留在「正在安裝並啟動新版本…」的問題。
- **修正自訂字重下部分標題變細與字寬偏移**：在 [native-ui.js](../lib/native-ui.js) 建立單調遞增字重階梯 `--agy-fw-*`，同步覆寫宿主 Tailwind `--font-weight-*` 與 `body` 的 `font-variation-settings: normal`，並將面板與側邊欄監控樣式的硬編碼字重統一接入 `--agy-fw-*`（關閉自訂字重時維持原預設零變動）。
- **修正 Node 24 Windows 下掃描二進位 `.lnk` 捷徑導致的堆積損毀當機**：將 [launcher.mjs](../lib/launcher.mjs) 的 `.lnk` 預檢由 `utf16le.toLowerCase()` 改為零配置純位元組掃描（`containsFoldedBytes`，相容 ASCII 與奇偶偏移 UTF-16LE）。
- **放寬 `custom-i18n.json` 詞條長度上限並整合三項社群貢獻（#94，整合 PR #98 / PR #86 / PR #83，感謝 `@mutezebra`、`@Nazumeki`、`@Hi-Jiajun`）**：
  - 將自訂詞典單筆文字上限由 400 字元提升至 2000 字元（#94）。
  - 支援將 `file://` 連結末尾 `:line[:col]` 透傳至客戶端編輯器與 SSH 遠端視窗，並妥善處理路徑含 `#`、POSIX 真實 `:數字` 檔名與無效 `:0` 邊界（PR #98）。
  - 設定頁統一為 12px 貼邊排版並移除重複分隔線，側邊欄執行中狀態與設定預覽升級為 6 色對稱流光並調校淺色模式羽化效果，同時即時同步 `quota` 配色（PR #86）。
  - 精選整合 400 條九語種靜態 UI 詞條並新增 `controlOnlyLabels` 標題保護，修正繁體中文詞表；概覽面板原生 `title` 升級為作用域感知的自訂主題浮動提示（PR #83）。

### v2.16.10
- **修正獨立代理下 HTTPS 通道被略過導致檢查更新失敗（PR #92，closes #90，感謝 `@qimengdunjia`）**：改用綁定 `tlsSocket` 的獨立 `https.Agent` 取代 `agent: false`，保留讀取回應期間的中止訊號處理並將更新相關 RPC 逾時對齊至 18 秒。
- **修正長任務每次工具呼叫重繪輸入框底列造成的 Windows IME 閃爍（#89）**：精簡 `composerRingSig` 至底列可見欄位，並讓展開的上下文與會話統計彈窗即時讀取最新狀態。
- **新增個人設定匯出與匯入（#88）**：支援匯出/匯入 JSON 偏好設定，自動剝離代理帳密並排除帳號憑證與本機風險開關，跨系統缺少字體時優雅回退預設。

### v2.16.9
- **將 Windows 重啟器重構為靜態純 Node.js 腳本，消除企業防毒/EDR 誤報特徵**：改用隨包校驗的靜態 `scripts/relaunch-worker.mjs` 與明面可見的 `scripts/relaunch-antigravity.cmd`，移除重啟鏈路中的 PowerShell、動態 `.ps1`/`.lnk`、`WScript.Shell`、隱藏參數與腳本自刪；補齊純 Node `.lnk` 預檢、真實 ACK 校驗與攔截降級手動重啟提示。
- **修正峰值速度（`peakTps`）受緩衝尾包影響而虛高的問題**：對極端短尾緩衝回應回退整包速度口徑（無縫修正既有歷史封存），並以持續流與 Tukey 上籬笆計算 `robustPeakTps`，同時保留真實高速 Flash 模型速度。

### v2.16.8
- **輸入框拖入超過 20 MB 大檔案自動轉為原生檔案引用（#46）**：保留 Antigravity 原生 20 MB 附件限制；超限本機檔案不讀取位元組，直接透過原生 Mention 管道插入為檔案引用標籤，混合拖曳時正常保留一般附件，並隔離側邊欄與 SSH 遠端視窗。
- **側邊欄顯示選單翻譯作用域保護（整合 PR #82，感謝 `@statertly-pixel`）**：將 `Project`、`Sort Conversations`、`Sort Projects`、`Auto Pin`、`Archived Only`、`Subtitles`、`Decorations` 限定於選單上下文內生效，避免同名會話或專案標題被誤翻。

### v2.16.7
- **新增六語種原生在地化（共九種介面語言，整合法語 PR #80，感謝 `@oxibys`）**：新增法語、日語、韓語、德語、西班牙語與俄語，採模組化按需載入架構（`lib/locales/` 與 `i18n.pack` RPC），涵蓋外掛面板、原生介面、Swarm、伴生輔助頁與日曆，並同步補齊九語種說明文件。
- **補齊側邊欄排序與篩選選單翻譯（#79）**：補上 `Sort Conversations`、`Sort Projects`、`Auto Pin`、`Archived Only`、`Subtitles`、`Decorations` 與選單內 `Project` 詞條。
- **徹底修正 Windows 11 重啟後 Windows Terminal 殘留與關窗連帶退出客戶端（#61 後續，感謝 `@poneisme`）**：透過無視窗 CUI `-LaunchOnly` 子程序搭配 `Start-Process` 徹底切斷 ConPTY 控制碼繼承與控制台附著，同時維持殺毒軟體相容性。

### v2.16.6
- **修正側邊欄執行中會話開啟流光後無法點擊的問題**：移除覆蓋原生側邊欄列子元素 `position` 的樣式規則，恢復整列 `<a href>` 連結與懸停操作按鈕的正常點擊。
- **最佳化側邊欄底部流光層級與邊緣漸隱**：將 `pointer-events: none` 的流光層提升至懸停操作列上方（`z-index: 20`），消除右側圖示背景區塊對光暈的生硬裁切；新增左右兩端漸隱遮罩（`.agy-sb-fade`），使流光進出底邊更加平滑。

### v2.16.5
- **修正週額度與歷史統計偏差（#63）**：
  - `lib/quota.mjs`：攔截歸零或回退掃描寫入異常檢查點，並於本機歷史回退時保留已測進度。
  - `lib/dashboard.mjs`：依請求所屬配額池（Gemini / Claude / Argon）獨立比對各自週重置週期的上下界，避免多池重置時間不同造成跨週期多算。
  - `lib/analytics.mjs`：新增依設定檔隔離的原子請求封存（保留 90 天、最多 20,000 筆），清理舊 `.db` 檔案後週統計不再驟降。
- **介面精簡與原生設定補齊翻譯**：
  - 移除輸入框上下文視窗圓環、子智能體圓環與速度統計按鈕上的冗餘懸停提示（保留 `aria-label`），避免展開彈窗時遮擋內容。
  - 精簡概覽「費用」卡片與模型統計表頭：移除冗長懸停提示、估算口徑副標題與表頭虛線，僅保留總費用與單次均價。
  - 補齊 5 處 Antigravity 2.35.2 原生設定詞條（`Search shortcuts...`、`Settings for conversations outside of projects`、`Hide breakdown`、`Notification settings`、`Automatic check for updates`）與輸入框 `placeholder` 還原。
- **社群 PR 合併與精進**：
  - **本機字體與字重選擇（PR #78，感謝 `@awei84`）**：採用單列原生下拉選單選擇本機字體與字重，透過 OpenType `name` 表與內建對照自動顯示中文字體名稱並支援中英文混合搜尋；僅顯示所選字體實際具備的字重（不支援時灰顯停用），並排除圖示字體與終端機。
  - **側邊欄執行中底部流光與「進行中」置頂監控分組（PR #76，感謝 `@whitzard0421`）**：皆預設關閉；流光採用純 CSS 底部由左至右柔光滑動與 1px 微光邊線（零 WebGL 佔用，遵循減少動態效果偏好），「進行中」分組沿用原生側邊欄排版。
  - **拖曳資料夾到側邊欄建立專案（PR #73，感謝 `@niuanhua-ydy`）**：支援將本機資料夾直接拖放至側邊欄建立專案，包含目錄與符號連結檢查及 SSH 遠端視窗隔離。
  - **每輪回覆底部統計（PR #65，感謝 `@wwwsideexiecom-boop`）**：預設關閉；開啟後於回覆底部與懸停明細顯示模型、快取命中率、輸入/輸出 Token 與當輪估算費用。

### v2.16.4
- **修正 Windows 重啟閃現黑框與程序工作階段繼承（#61）**：重啟腳本改用 `ProcessStartInfo`（`UseShellExecute = $false`、`CreateNoWindow = $true`）啟動 `Antigravity.exe`，避免新執行個體繼承 PowerShell 主控台工作階段。
- **修正 macOS 大型 OAuth 憑證寫入超限並避免密文進入命令列（#75）**：當 `/usr/bin/security -i` 的十六進位指令接近 4096 位元組上限時，改以 `/usr/bin/osascript -l JavaScript` 透過標準輸入呼叫 `Security.framework`（`SecItemUpdate` / `SecItemAdd` 並設定 `/usr/bin/security` 存取控制清單），任意大小憑證均不會出現在 `argv` 中。
- **降低長會話輪詢的解析與傳輸開銷（#62）**：伴生程序依檔案指紋（含 `task.md`）、完整執行狀態、費率與設定快取解析結果，前端攜帶 `knownRev` 且狀態未變動時直接回傳 `{ unchanged: true, stateRev }`，並由前端依 `phaseStartedAtMs` 本機推進階段計時。
- **修正 macOS 冷啟動自動重啟冷卻殘留與並行競態（#64）**、**修正原位編輯快速鍵與草稿復原（#70）**、**消除切換會話時備用目錄閃爍（#74）**，以及**支援自訂翻譯字典 `custom-i18n.json`、補齊 2.35 斜線指令說明並依作業系統語系初始化預設語言（#68、#69）**。
- **社群 PR 合併**：SSH 遠端視窗早期啟動復原（PR #67，感謝 `@qimengdunjia`）、合併 Antigravity CLI 統計與 Argon 獨立額度池（PR #71，感謝 `@zhangyu-ch`）、管理頁頂列與篩選列捲動吸頂（PR #72，感謝 `@niuanhua-ydy`）。

</details>

檢視完整歷史版本請見 [README.md](../README.md#更新日志)。

---

## 授權與連結

- **開源授權**：[MIT License](../LICENSE)（日期範圍日曆互動改編自 HextaUI，基於 `react-day-picker` 與 `date-fns`，授權聲明見 [lib/vendor/NOTICE.txt](../lib/vendor/NOTICE.txt)）
- **問題回報**：[GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues)（提交時請附上作業系統、Antigravity 版本與外掛版本）
- **社群連結**：[LINUX DO](https://linux.do/)
