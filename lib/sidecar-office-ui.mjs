import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLocalFile } from './launcher.mjs';
import { getLocalePack, SUPPORTED_LANGUAGES } from './locales/index.mjs';
import {
  listWorkspaceOfficeFiles,
  OFFICE_EXTENSIONS,
  parseSpreadsheetFile,
  readValidatedDocxFile,
  resolveWorkspaceScopedFilePath,
  statOfficeFile
} from './office-preview.mjs';
import { toZhTw } from './zh-tw.mjs';

const zhCn = {
    title: 'Office 预览',
    backPowertools: '返回 Powertools',
    refreshList: '刷新文件列表',
    searchFiles: '筛选工作区 Excel / Word 文件…',
    searchContent: '表内搜索',
    clearSearch: '清除搜索',
    autoWatchOn: '自动热刷新：已开启',
    autoWatchOff: '自动热刷新：已暂停',
    openExternal: '系统默认应用打开',
    revealFolder: '打开所在文件夹',
    quoteChat: '引用到对话',
    noWorkspace: '当前未检测到打开的工作区。请先在 Antigravity 中打开项目目录，或点击文件树中的 Office 文件。',
    noFiles: '当前工作区暂无 .xlsx / .csv / .tsv / .docx 文件。',
    pickFile: '请从上方列表选择一个 Excel 或 Word 文件开始预览。',
    loading: '正在解析文档…',
    prevPage: '上一页',
    nextPage: '下一页',
    outline: '目录大纲',
    toggleFiles: '展开或收起工作区文件列表',
    noOutline: '未检测到标题结构',
    commentSent: '已将批注附带到当前对话的下一条消息中。',
    commentUnavailable: '当前视图未绑定对话，已复制引用内容到剪贴板。',
    zoomOut: '缩小',
    zoomIn: '放大',
    zoomReset: '重置缩放 100%',
    updatedReloaded: '检测到文件更新，已自动刷新',
    rows: '{count} 行',
    previewColumns: '显示前 {shown} 列，共 {total} 列',
    filenameQuote: '文件：{path}',
    documentComment: '请参考此文档内容：{snippet}',
    docxUnavailable: 'DOCX 渲染模块未就绪',
    loadFailed: '加载文档失败',
    officeDisabled: 'Office 文档预览已关闭',
    outsideWorkspace: '仅允许预览当前工作区内的 Office 文件',
    invalidRequest: '无效的 Office 预览请求',
    unauthorized: 'Office 预览未获授权'
  };
const en = {
    title: 'Office Preview',
    backPowertools: 'Back to Powertools',
    refreshList: 'Refresh files',
    searchFiles: 'Filter workspace Excel / Word files…',
    searchContent: 'Search in sheet',
    clearSearch: 'Clear',
    autoWatchOn: 'Auto reload: On',
    autoWatchOff: 'Auto reload: Off',
    openExternal: 'Open in external app',
    revealFolder: 'Reveal in folder',
    quoteChat: 'Attach to chat',
    noWorkspace: 'No open workspace detected. Open a project folder in Antigravity or click an Office file in the workspace.',
    noFiles: 'No .xlsx / .csv / .tsv / .docx files found in the active workspace.',
    pickFile: 'Select an Excel or Word file above to preview.',
    loading: 'Parsing document…',
    prevPage: 'Previous page',
    nextPage: 'Next page',
    outline: 'Outline',
    toggleFiles: 'Show or hide workspace file list',
    noOutline: 'No headings found',
    commentSent: 'Added comment context to your next message.',
    commentUnavailable: 'Copied the quote to the clipboard. This view has no active conversation.',
    zoomOut: 'Zoom out',
    zoomIn: 'Zoom in',
    zoomReset: 'Reset zoom 100%',
    updatedReloaded: 'File updated, reloaded automatically',
    rows: '{count} rows',
    previewColumns: 'Showing first {shown} of {total} columns',
    filenameQuote: 'File: {path}',
    documentComment: 'Refer to this document excerpt: {snippet}',
    docxUnavailable: 'DOCX renderer not ready',
    loadFailed: 'Failed to load document',
    officeDisabled: 'Office preview is disabled',
    outsideWorkspace: 'Only Office files in the active workspace can be previewed',
    invalidRequest: 'Invalid Office preview request',
    unauthorized: 'Office preview access is unauthorized'
  };
// English strings are the locale dictionary keys, matching native text(zh, en).
export const OFFICE_SIDECAR_MESSAGES = Object.freeze({ ...en });

export function renderOfficePreviewHtml({ version = '', language = 'zh-CN', text } = {}) {
  const lang = SUPPORTED_LANGUAGES.includes(language) ? language : 'zh-CN';
  const release = /^[a-z0-9.+-]*$/i.test(version) ? version : '';
  const locale = getLocalePack(lang)?.uiEntries;
  const copy = Object.fromEntries(Object.keys(en).map(key => [
    key,
    text?.(zhCn[key], en[key]) ??
      (lang === 'zh-CN' ? zhCn[key] : lang === 'zh-TW' ? toZhTw(zhCn[key]) : locale?.[en[key]] || en[key])
  ]));
  const copyJson = JSON.stringify(copy).replaceAll('<', '\\u003c');

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title></title>
  <script src="/preload.js"></script>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    html, body { height: 100%; margin: 0; padding: 0; }
    body {
      display: flex;
      flex-direction: column;
      background: var(--background);
      color: var(--foreground);
      font: 12.5px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      overflow: hidden;
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      height: 34px;
      padding: 0 8px;
      border-bottom: 1px solid var(--border);
      background: color-mix(in srgb, var(--background) 94%, transparent);
      flex-shrink: 0;
    }
    .topbar-left { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .topbar-title { font-weight: var(--agy-fw-semibold, 600); font-size: 12.5px; white-space: nowrap; }
    .row { display: flex; align-items: center; gap: 4px; flex-wrap: nowrap; min-width: 0; }
    .sep { width: 1px; height: 14px; background: var(--border); margin: 0 3px; flex-shrink: 0; }
    .pill-badge {
      display: inline-flex;
      align-items: center;
      font-size: 10.5px;
      line-height: 15px;
      padding: 1px 6px;
      border-radius: 9999px;
      background: var(--secondary);
      color: var(--muted-foreground);
      border: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .icon-btn {
      appearance: none;
      width: 26px;
      height: 26px;
      padding: 0;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--muted-foreground);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
      transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
    }
    .icon-btn:hover:not(:disabled) {
      background: var(--secondary);
      color: var(--foreground);
    }
    .icon-btn[data-active="true"] {
      background: color-mix(in srgb, var(--primary) 13%, transparent);
      border-color: color-mix(in srgb, var(--primary) 28%, transparent);
      color: var(--primary);
    }
    .icon-btn:disabled { opacity: .38; cursor: default; }
    .search-pill {
      height: 24px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 0 8px;
      border-radius: 9999px;
      background: var(--secondary);
      border: 1px solid color-mix(in srgb, var(--border) 68%, transparent);
    }
    .search-pill:focus-within { border-color: var(--primary); }
    .search-pill input {
      width: 100%;
      min-width: 0;
      border: 0;
      outline: none;
      background: transparent;
      color: var(--foreground);
      font: inherit;
      font-size: 11.5px;
    }
    .zoom-pill {
      display: inline-flex;
      align-items: center;
      height: 24px;
      border-radius: 7px;
      border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
      overflow: hidden;
    }
    .zoom-pill button {
      appearance: none;
      height: 100%;
      min-width: 22px;
      border: 0;
      background: transparent;
      color: var(--muted-foreground);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0 5px;
      font: inherit;
      font-size: 11px;
    }
    .zoom-pill button#zoom-label {
      min-width: 42px;
      padding: 0 6px;
      border-left: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
      border-right: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    }
    .zoom-pill button:hover { background: var(--secondary); color: var(--foreground); }
    .browser-bar {
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 6px 8px;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .file-list {
      display: flex;
      gap: 5px;
      overflow-x: auto;
      padding-bottom: 2px;
      scrollbar-width: none;
    }
    .file-list::-webkit-scrollbar { display: none; }
    .file-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 24px;
      padding: 0 8px;
      border-radius: 6px;
      border: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
      background: var(--secondary);
      color: var(--foreground);
      cursor: pointer;
      font: inherit;
      font-size: 11.5px;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .file-chip.active {
      border-color: color-mix(in srgb, var(--primary) 45%, var(--border));
      background: color-mix(in srgb, var(--primary) 13%, var(--secondary));
    }
    .kind-tag {
      font-size: 10px;
      font-weight: var(--agy-fw-semibold, 600);
      padding: 1px 5px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .kind-spreadsheet { background: rgba(22, 163, 74, .16); color: #16a34a; }
    .kind-document { background: rgba(59, 130, 246, .16); color: #3b82f6; }
    .doc-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      height: 32px;
      padding: 0 8px;
      border-bottom: 1px solid var(--border);
      background: var(--background);
      flex-shrink: 0;
    }
    .stage {
      flex: 1;
      min-height: 0;
      overflow: auto;
      position: relative;
      display: flex;
      flex-direction: column;
      background: var(--background);
    }
    .empty-state {
      margin: auto;
      max-width: 360px;
      text-align: center;
      padding: 24px;
      color: var(--muted-foreground);
      line-height: 1.6;
    }
    .sheet-wrap { flex: 1; min-height: 0; overflow: auto; }
    table.sheet-grid {
      border-collapse: collapse;
      width: max-content;
      min-width: 100%;
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }
    table.sheet-grid th, table.sheet-grid td {
      border: 1px solid color-mix(in srgb, var(--border) 64%, transparent);
      padding: 5px 9px;
      max-width: 320px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      vertical-align: middle;
    }
    table.sheet-grid th {
      position: sticky;
      top: 0;
      z-index: 2;
      background: color-mix(in srgb, var(--secondary) 78%, var(--background));
      color: var(--muted-foreground);
      font-weight: var(--agy-fw-semibold, 600);
      text-align: center;
      user-select: none;
    }
    table.sheet-grid td.row-num {
      position: sticky;
      left: 0;
      z-index: 1;
      background: color-mix(in srgb, var(--secondary) 78%, var(--background));
      color: var(--muted-foreground);
      text-align: right;
      width: 44px;
      min-width: 44px;
      user-select: none;
    }
    table.sheet-grid th.corner { left: 0; z-index: 3; }
    table.sheet-grid tbody tr.frozen-head td:not(.row-num) {
      background: color-mix(in srgb, var(--secondary) 48%, var(--background));
      font-weight: var(--agy-fw-semibold, 600);
    }
    table.sheet-grid tbody tr:hover td:not(.row-num) {
      background: color-mix(in srgb, var(--foreground) 3.5%, transparent);
    }
    table.sheet-grid td.num { text-align: right; }
    table.sheet-grid td.selected {
      outline: 2px solid var(--primary);
      outline-offset: -2px;
      background: color-mix(in srgb, var(--primary) 10%, transparent) !important;
    }
    .sheet-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      height: 30px;
      padding: 0 8px;
      border-top: 1px solid var(--border);
      background: color-mix(in srgb, var(--background) 96%, transparent);
      flex-shrink: 0;
      min-width: 0;
    }
    .sheet-tabs-strip {
      display: flex;
      align-items: stretch;
      flex: 1;
      min-width: 0;
      height: 100%;
      gap: 2px;
      overflow-x: auto;
      scrollbar-width: none;
      -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 14px), transparent);
      mask-image: linear-gradient(90deg, #000 calc(100% - 14px), transparent);
    }
    .sheet-tabs-strip::-webkit-scrollbar { display: none; }
    .sheet-tab-btn {
      appearance: none;
      height: 100%;
      padding: 0 10px;
      border: 0;
      border-bottom: 2px solid transparent;
      background: transparent;
      color: var(--muted-foreground);
      font: inherit;
      font-size: 11.5px;
      font-weight: var(--agy-fw-medium, 500);
      white-space: nowrap;
      cursor: pointer;
      flex-shrink: 0;
    }
    .sheet-tab-btn:hover { color: var(--foreground); }
    .sheet-tab-btn[aria-selected="true"] {
      color: var(--foreground);
      border-bottom-color: var(--primary);
      font-weight: var(--agy-fw-semibold, 600);
    }
    .docx-layout { flex: 1; min-height: 0; display: flex; }
    .docx-outline {
      width: 184px;
      border-right: 1px solid var(--border);
      padding: 8px;
      overflow-y: auto;
      flex-shrink: 0;
      font-size: 11.5px;
      background: var(--background);
    }
    .docx-outline-item {
      display: block;
      width: 100%;
      text-align: left;
      border: 0;
      background: transparent;
      color: var(--muted-foreground);
      padding: 5px 8px;
      border-radius: 6px;
      cursor: pointer;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font: inherit;
    }
    .docx-outline-item:hover { background: var(--secondary); color: var(--foreground); }
    .docx-scroll {
      flex: 1;
      min-width: 0;
      overflow: auto;
      padding: 16px;
      background: color-mix(in srgb, var(--secondary) 32%, var(--background));
    }
    .docx-zoom-stage { width: 100%; }
    .docx-scroll .agy-docx-wrapper { background: transparent !important; padding: 0 !important; align-items: center; }
    .docx-scroll section.agy-docx {
      background: #ffffff !important;
      color: #1f2328;
      color-scheme: light;
      width: min(100%, 820px) !important;
      max-width: 100% !important;
      min-height: auto !important;
      margin: 0 auto 20px !important;
      padding: clamp(18px, 4.5vw, 44px) clamp(16px, 5vw, 48px) !important;
      box-shadow: 0 2px 14px rgba(0, 0, 0, .16) !important;
      border-radius: 6px;
      overflow-x: auto !important;
      overflow-y: visible !important;
      hyphens: none;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Segoe UI", Roboto, sans-serif;
      line-height: 1.6;
    }
    .docx-scroll section.agy-docx:last-child { margin-bottom: 0 !important; }
    .docx-scroll section.agy-docx table {
      max-width: 100% !important;
      width: 100% !important;
      table-layout: auto !important;
    }
    .docx-scroll section.agy-docx col { width: auto !important; }
    .docx-scroll section.agy-docx td,
    .docx-scroll section.agy-docx th,
    .docx-scroll section.agy-docx p {
      overflow-wrap: break-word;
      word-break: break-word;
    }
    .docx-scroll section.agy-docx img,
    .docx-scroll section.agy-docx svg {
      max-width: 100% !important;
      height: auto !important;
    }
    .toast {
      position: fixed;
      right: 12px;
      bottom: 12px;
      background: var(--card);
      color: var(--foreground);
      border: 1px solid var(--border);
      padding: 7px 12px;
      border-radius: 8px;
      font-size: 12px;
      z-index: 40;
      box-shadow: 0 6px 20px rgba(0, 0, 0, .25);
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-left">
      <span class="topbar-title" id="ui-title"></span>
      ${release ? `<span class="pill-badge" id="ui-version">v${release}</span>` : ''}
    </div>
    <div class="row" style="gap:2px;">
      <button type="button" class="icon-btn" id="files-toggle-btn" data-active="true">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>
      </button>
      <button type="button" class="icon-btn" id="auto-watch-btn" data-active="true">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 1-15.36 6.36M3 12a9 9 0 0 1 15.36-6.36M18 3v4h-4M6 21v-4h4"/></svg>
      </button>
      <button type="button" class="icon-btn" id="refresh-btn">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5"/></svg>
      </button>
      <a class="icon-btn" id="back-link" href="/">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>
      </a>
    </div>
  </header>

  <section class="browser-bar" id="browser-bar">
    <div class="row">
      <label class="search-pill" style="flex:1;min-width:140px;height:26px;">
        <svg viewBox="0 0 24 24" width="13.5" height="13.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm10 17l-4.35-4.35"/></svg>
        <input type="text" id="file-filter" />
      </label>
      <span class="pill-badge" id="file-count">0</span>
    </div>
    <div class="file-list" id="file-list"></div>
  </section>

  <section class="doc-toolbar" id="doc-toolbar" hidden>
    <div class="row" style="min-width:0;">
      <strong id="doc-name" style="font-size:12px;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></strong>
      <span class="pill-badge" id="doc-ext"></span>
      <span class="pill-badge" id="doc-size"></span>
    </div>
    <div class="row" style="gap:2px;">
      <button type="button" class="icon-btn" id="sheet-search-toggle" hidden>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm10 17l-4.35-4.35"/></svg>
      </button>
      <div class="search-pill" id="sheet-search-wrap" style="width:128px;" hidden>
        <svg viewBox="0 0 24 24" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm10 17l-4.35-4.35"/></svg>
        <input type="text" id="sheet-search" />
        <button type="button" class="icon-btn" id="sheet-search-clear" style="width:24px;height:24px;flex-shrink:0;">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <button type="button" class="icon-btn" id="outline-btn" hidden>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h11M4 12h11M4 17h11M19 7h1M19 12h1M19 17h1"/></svg>
      </button>
      <div class="zoom-pill" id="zoom-pill" hidden>
        <button type="button" id="zoom-out-btn">-</button>
        <button type="button" id="zoom-label">100%</button>
        <button type="button" id="zoom-in-btn">+</button>
      </div>
      <span class="sep"></span>
      <button type="button" class="icon-btn" id="quote-btn">
        <svg viewBox="0 0 24 24" width="14.5" height="14.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"><path d="M16.5 6.5l-7.78 7.78a2.5 2.5 0 0 0 3.54 3.54l8.48-8.48a4 4 0 0 0-5.66-5.66L6.6 12.16a5.5 5.5 0 0 0 7.78 7.78l6.36-6.36"/></svg>
      </button>
      <button type="button" class="icon-btn" id="external-btn">
        <svg viewBox="0 0 24 24" width="14.5" height="14.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 14L20 4M19 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6"/></svg>
      </button>
      <button type="button" class="icon-btn" id="reveal-btn">
        <svg viewBox="0 0 24 24" width="14.5" height="14.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H5l-2 7V7zm2 3h16l-2 9H3l2-9z"/></svg>
      </button>
    </div>
  </section>

  <main class="stage" id="stage">
    <div class="empty-state" id="empty-state"></div>
  </main>

  <footer class="sheet-footer" id="sheet-footer" hidden>
    <div class="sheet-tabs-strip" role="tablist" id="sheet-tabs"></div>
    <div class="row" style="flex-shrink:0;">
      <span class="pill-badge" id="columns-info" hidden></span>
      <span class="pill-badge" id="rows-info"></span>
      <button type="button" class="icon-btn" id="prev-page-btn" hidden>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>
      </button>
      <button type="button" class="icon-btn" id="next-page-btn" hidden>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>
      </button>
    </div>
  </footer>

  <div class="toast" id="toast" hidden></div>

  <script src="/office-vendor.js"></script>
  <script>
    (() => {
      const params = new URLSearchParams(location.search);
      const token = params.get('token') || '';
      const initialFile = params.get('file') || '';
      const T = ${copyJson};
      document.title = T.title;
      const errorText = data => Object.hasOwn(T, data?.error) ? T[data.error] : T.loadFailed;
      const rowsInfoFn = (s,m,t) => m < t ? s + ' / ' + m + ' (' + t + ')' : T.rows.replace('{count}', t);

      const el = id => document.getElementById(id);
      const authUrl = p => p + (token ? (p.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token) : '');
      const headers = json => {
        const h = {};
        if (json) h['Content-Type'] = 'application/json';
        if (token) h['x-sidecar-token'] = token;
        return h;
      };

      function parseLum(raw) {
        const v = String(raw || '').trim();
        if (v.startsWith('#')) {
          const hex = v.slice(1);
          if (hex.length >= 6) {
            return (0.299 * parseInt(hex.slice(0, 2), 16) + 0.587 * parseInt(hex.slice(2, 4), 16) + 0.114 * parseInt(hex.slice(4, 6), 16)) / 255;
          }
        }
        const m = /^rgba?\\(\\s*([\\d.]+)[\\s,]+([\\d.]+)[\\s,]+([\\d.]+)/i.exec(v);
        if (m) return (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
        return null;
      }

      let isDarkTheme = Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
      function syncThemeState() {
        const bg = getComputedStyle(document.documentElement).getPropertyValue('--background');
        const lum = parseLum(bg);
        if (lum !== null) isDarkTheme = lum < 0.45;
        document.documentElement.style.colorScheme = isDarkTheme ? 'dark' : 'light';
      }

      window.addEventListener('message', event => {
        if (event.data?.type === 'theme-change') {
          setTimeout(syncThemeState, 0);
        }
      });

      el('ui-title').textContent = T.title;
      el('files-toggle-btn').title = T.toggleFiles;
      el('refresh-btn').title = T.refreshList;
      el('back-link').title = T.backPowertools;
      el('back-link').href = authUrl('/');
      el('file-filter').placeholder = T.searchFiles;
      const searchInput = el('sheet-search');
      const searchClear = el('sheet-search-clear');
      searchInput.placeholder = T.searchContent;
      searchInput.setAttribute('aria-label', T.searchContent);
      searchClear.title = T.clearSearch;
      searchClear.setAttribute('aria-label', T.clearSearch);
      el('sheet-search-toggle').title = T.searchContent;
      el('outline-btn').title = T.outline;
      el('quote-btn').title = T.quoteChat;
      el('external-btn').title = T.openExternal;
      el('reveal-btn').title = T.revealFolder;
      el('prev-page-btn').title = T.prevPage;
      el('next-page-btn').title = T.nextPage;
      el('zoom-out-btn').title = T.zoomOut;
      el('zoom-label').title = T.zoomReset;
      el('zoom-in-btn').title = T.zoomIn;

      let hasWorkspace = false;
      let renderSequence = 0;
      let files = [];
      let activeFile = null;
      let filesBarOpen = true;
      let autoWatch = true;
      let searchOpen = false;
      let searchTimer = null;
      let sheetState = { sheetIndex: 0, rowOffset: 0, rowLimit: 200, query: '', data: null, selectedText: '' };
      let docxState = { zoom: 100, showOutline: false };
      let currentStamp = '';
      let toastTimer = null;

      function syncWatchBtn() {
        el('auto-watch-btn').dataset.active = autoWatch ? 'true' : 'false';
        el('auto-watch-btn').title = autoWatch ? T.autoWatchOn : T.autoWatchOff;
      }
      syncWatchBtn();

      function showToast(msg) {
        const node = el('toast');
        node.textContent = msg;
        node.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { node.hidden = true; }, 2200);
      }

      function colLetters(idx) {
        let n = idx + 1, s = '';
        while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
        return s || 'A';
      }

      function formatBytes(n) {
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
        return (n / (1024 * 1024)).toFixed(2) + ' MB';
      }

      function setEmpty(msg) {
        el('stage').innerHTML = '';
        const div = document.createElement('div');
        div.className = 'empty-state';
        div.textContent = msg;
        el('stage').appendChild(div);
      }

      function renderFileList() {
        const kw = el('file-filter').value.trim().toLowerCase();
        const visible = kw ? files.filter(f => f.name.toLowerCase().includes(kw) || f.relativePath.toLowerCase().includes(kw)) : files;
        el('file-count').textContent = String(visible.length);
        const list = el('file-list');
        list.innerHTML = '';
        for (const f of visible) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'file-chip' + (activeFile && activeFile.path === f.path ? ' active' : '');
          btn.title = f.relativePath;
          const tag = document.createElement('span');
          tag.className = 'kind-tag kind-' + f.kind;
          tag.textContent = f.format;
          const name = document.createElement('span');
          name.textContent = f.name;
          btn.append(tag, name);
          btn.addEventListener('click', () => { void selectFile(f); });
          list.appendChild(btn);
        }
        if (!activeFile) {
          if (!hasWorkspace) setEmpty(T.noWorkspace);
          else if (!files.length) setEmpty(T.noFiles);
          else setEmpty(T.pickFile);
        }
      }

      async function loadFiles() {
        const res = await fetch(authUrl('/api/office/list'), {
          method: 'POST',
          headers: headers(true),
          body: JSON.stringify({})
        });
        const data = await res.json().catch(() => ({}));
        files = res.ok && Array.isArray(data.files) ? data.files : [];
        hasWorkspace = data.hasWorkspace === true;
        if (activeFile && !files.some(file => file.path === activeFile.path)) {
          cancelSheetSearch();
          activeFile = null;
          renderSequence++;
          syncToolbar();
        }
        if (!res.ok) { renderFileList(); setEmpty(errorText(data)); return; }
        if (initialFile && !activeFile) {
          const matched = files.find(f => f.path === initialFile || f.uri === initialFile);
          if (matched) await selectFile(matched);
        } else if (!activeFile && files.length === 1) {
          await selectFile(files[0]);
        }
        renderFileList();
      }

      function syncToolbar() {
        if (!activeFile) {
          el('doc-toolbar').hidden = true;
          el('sheet-footer').hidden = true;
          return;
        }
        el('doc-toolbar').hidden = false;
        el('doc-name').textContent = activeFile.name;
        el('doc-name').title = activeFile.name;
        el('doc-ext').textContent = activeFile.format.toUpperCase();
        el('doc-size').textContent = formatBytes(activeFile.size);
        const isSpreadsheet = activeFile.kind === 'spreadsheet';
        const isDocx = activeFile.format === 'docx';
        el('sheet-search-toggle').hidden = !isSpreadsheet || searchOpen || Boolean(sheetState.query);
        el('sheet-search-wrap').hidden = !isSpreadsheet || (!searchOpen && !sheetState.query);
        el('sheet-footer').hidden = !isSpreadsheet;
        el('outline-btn').hidden = !isDocx;
        el('outline-btn').dataset.active = docxState.showOutline ? 'true' : 'false';
        el('zoom-pill').hidden = !isDocx;
        el('zoom-label').textContent = docxState.zoom + '%';
      }

      async function selectFile(file) {
        cancelSheetSearch();
        activeFile = file;
        filesBarOpen = false;
        el('browser-bar').hidden = true;
        el('files-toggle-btn').dataset.active = 'false';
        sheetState = { sheetIndex: 0, rowOffset: 0, rowLimit: 200, query: '', data: null, selectedText: '' };
        searchOpen = false;
        searchInput.value = '';
        currentStamp = file.mtimeMs + ':' + file.size;
        renderFileList();
        await renderActive();
      }

      async function renderActive() {
        if (!activeFile) return;
        const sequence = ++renderSequence;
        const isCurrent = () => sequence === renderSequence;
        syncToolbar();
        try {
          if (activeFile.kind === 'spreadsheet') await renderSpreadsheet(isCurrent);
          else await renderDocx(isCurrent);
        } catch {
          if (isCurrent()) setEmpty(T.loadFailed);
        }
      }

      async function renderSpreadsheet(isCurrent) {
        setEmpty(T.loading);
        const res = await fetch(authUrl('/api/office/excel'), {
          method: 'POST',
          headers: headers(true),
          body: JSON.stringify({
            file: activeFile.path,
            sheetIndex: sheetState.sheetIndex,
            rowOffset: sheetState.rowOffset,
            rowLimit: sheetState.rowLimit,
            query: sheetState.query
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!isCurrent()) return;
        if (!res.ok) { setEmpty(errorText(data)); return; }
        sheetState.data = data;
        currentStamp = data.mtimeMs + ':' + data.size;
        const previewCols = data.previewCols ?? data.totalCols;

        const wrap = document.createElement('div');
        wrap.className = 'sheet-wrap';
        const table = document.createElement('table');
        table.className = 'sheet-grid';
        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        const corner = document.createElement('th');
        corner.className = 'corner';
        corner.textContent = '#';
        headRow.appendChild(corner);
        for (let c = 0; c < previewCols; c++) {
          const th = document.createElement('th');
          th.textContent = colLetters(c);
          if (data.colWidths?.[c]) th.style.minWidth = data.colWidths[c] + 'px';
          headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);

        const rows = data.rows || [];
        const rowPosMap = new Map();
        rows.forEach((r, idx) => rowPosMap.set(r.index, idx));

        const mergeLookup = new Map();
        const skipCells = new Set();
        for (const m of data.merges || []) {
          const startPos = rowPosMap.get(m.sr);
          if (startPos === undefined) continue;
          const spanRows = m.er - m.sr + 1;
          const isContiguous = spanRows === 1 || (rows[startPos + spanRows - 1]?.index === m.er);
          const safeRowSpan = isContiguous ? spanRows : 1;
          const safeEr = m.sr + safeRowSpan - 1;
          mergeLookup.set(m.sr + ',' + m.sc, { rowSpan: safeRowSpan, colSpan: m.ec - m.sc + 1 });
          for (let r = m.sr; r <= safeEr; r++) {
            for (let c = m.sc; c <= m.ec; c++) {
              if (r !== m.sr || c !== m.sc) skipCells.add(r + ',' + c);
            }
          }
        }

        const frozenRows = Number(data.frozenRows) || 0;
        const tbody = document.createElement('tbody');
        for (const r of rows) {
          const tr = document.createElement('tr');
          if (frozenRows > 0 && r.index < frozenRows) tr.className = 'frozen-head';
          const rowNum = document.createElement('td');
          rowNum.className = 'row-num';
          rowNum.textContent = String(r.index + 1);
          tr.appendChild(rowNum);
          for (let c = 0; c < previewCols; c++) {
            if (skipCells.has(r.index + ',' + c)) continue;
            const td = document.createElement('td');
            const merge = mergeLookup.get(r.index + ',' + c);
            if (merge) {
              if (merge.rowSpan > 1) td.rowSpan = merge.rowSpan;
              if (merge.colSpan > 1) td.colSpan = merge.colSpan;
            }
            const cell = r.cells?.[c];
            if (cell) {
              td.textContent = cell.v ?? '';
              if (cell.t === 'number' || cell.t === 'date') td.className = 'num';
              if (cell.align === 'center' || cell.align === 'right' || cell.align === 'left') {
                td.style.textAlign = cell.align;
              }
              td.title = cell.f ? ('=' + cell.f + ' -> ' + cell.v) : String(cell.v ?? '');
            }
            td.addEventListener('click', () => {
              tbody.querySelectorAll('td.selected').forEach(n => n.classList.remove('selected'));
              td.classList.add('selected');
              const ref = colLetters(c) + (r.index + 1);
              sheetState.selectedText = ref + ': ' + (cell?.v ?? '');
            });
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        table.appendChild(tbody);
        wrap.appendChild(table);
        el('stage').innerHTML = '';
        el('stage').appendChild(wrap);

        const tabs = el('sheet-tabs');
        tabs.innerHTML = '';
        for (const sh of data.sheets || []) {
          const b = document.createElement('button');
          b.type = 'button';
          b.role = 'tab';
          b.className = 'sheet-tab-btn';
          b.setAttribute('aria-selected', sh.index === data.activeSheetIndex ? 'true' : 'false');
          b.textContent = sh.name;
          b.addEventListener('click', () => {
            sheetState.sheetIndex = sh.index;
            sheetState.rowOffset = 0;
            void renderActive();
          });
          tabs.appendChild(b);
        }
        el('rows-info').textContent = rowsInfoFn(data.rows.length, data.matchedRows, data.totalRows);
        const columnsInfo = el('columns-info');
        columnsInfo.hidden = data.previewCols === undefined;
        columnsInfo.textContent = columnsInfo.hidden ? '' :
          T.previewColumns.replace('{shown}', previewCols).replace('{total}', data.totalCols);
        const hasPages = data.matchedRows > sheetState.rowLimit;
        el('prev-page-btn').hidden = !hasPages;
        el('next-page-btn').hidden = !hasPages;
        el('prev-page-btn').disabled = sheetState.rowOffset <= 0;
        el('next-page-btn').disabled = sheetState.rowOffset + sheetState.rowLimit >= data.matchedRows;
      }

      async function renderDocx(isCurrent) {
        setEmpty(T.loading);
        const fileUrl = authUrl('/api/office/file?file=' + encodeURIComponent(activeFile.path));
        const res = await fetch(fileUrl, { headers: headers(false) });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          if (isCurrent()) setEmpty(errorText(err));
          return;
        }
        const buf = await res.arrayBuffer();
        if (!isCurrent()) return;
        const vendor = globalThis.__agyLoadOfficeVendor?.();
        if (!vendor?.renderDocx) { setEmpty(T.docxUnavailable); return; }

        const layout = document.createElement('div');
        layout.className = 'docx-layout';
        const outline = document.createElement('aside');
        outline.className = 'docx-outline';
        outline.hidden = !docxState.showOutline;
        const scroll = document.createElement('div');
        scroll.className = 'docx-scroll';
        const zoomWrap = document.createElement('div');
        zoomWrap.className = 'docx-zoom-stage';
        zoomWrap.style.zoom = String(docxState.zoom / 100);
        const docContainer = document.createElement('div');
        zoomWrap.appendChild(docContainer);
        scroll.appendChild(zoomWrap);
        layout.append(outline, scroll);
        const mounted = await vendor.renderDocx(buf, docContainer, null, { shouldMount: isCurrent });
        if (!mounted || !isCurrent()) return;
        el('stage').replaceChildren(layout);
        const getLevel = hd => {
          const tag = String(hd.tagName || '').toUpperCase();
          const tm = /^H([1-6])$/.exec(tag);
          if (tm) return Math.min(4, Number(tm[1]));
          const cls = String(hd.className || '');
          const cm = /(?:heading|标题|title)[^0-9]*([1-6])/i.exec(cls);
          return cm ? Math.min(4, Number(cm[1])) : 1;
        };
        const headings = Array.from(docContainer.querySelectorAll('h1,h2,h3,h4,p[class*="heading" i],p[class*="title" i],p[class*="标题" i]'))
          .map(hd => ({ hd, text: (hd.textContent || '').trim(), level: getLevel(hd) }))
          .filter(item => item.text && item.text.length <= 140)
          .slice(0, 80);
        if (!headings.length) {
          const emptyOut = document.createElement('div');
          emptyOut.style.color = 'var(--muted-foreground)';
          emptyOut.textContent = T.noOutline;
          outline.appendChild(emptyOut);
        } else {
          headings.forEach(({ hd, text, level }) => {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'docx-outline-item';
            item.style.paddingLeft = (8 + (level - 1) * 10) + 'px';
            item.textContent = text;
            item.title = text;
            item.addEventListener('click', () => hd.scrollIntoView({ behavior: 'smooth', block: 'start' }));
            outline.appendChild(item);
          });
        }
      }

      el('files-toggle-btn').addEventListener('click', () => {
        filesBarOpen = !filesBarOpen;
        el('browser-bar').hidden = !filesBarOpen;
        el('files-toggle-btn').dataset.active = filesBarOpen ? 'true' : 'false';
      });
      el('auto-watch-btn').addEventListener('click', () => { autoWatch = !autoWatch; syncWatchBtn(); });
      el('refresh-btn').addEventListener('click', () => { void loadFiles(); });
      el('file-filter').addEventListener('input', renderFileList);
      function cancelSheetSearch() {
        clearTimeout(searchTimer);
        searchTimer = null;
      }

      function applySheetSearch() {
        cancelSheetSearch();
        if (sheetState.query === searchInput.value && sheetState.rowOffset === 0) return;
        sheetState.query = searchInput.value;
        sheetState.rowOffset = 0;
        void renderActive();
      }

      window.addEventListener('pagehide', cancelSheetSearch);
      el('sheet-search-toggle').addEventListener('click', () => {
        searchOpen = true;
        syncToolbar();
        searchInput.focus();
      });
      searchInput.addEventListener('blur', e => {
        if (!searchInput.value && e.relatedTarget !== searchClear) {
          searchOpen = false;
          syncToolbar();
        }
      });
      searchInput.addEventListener('input', () => {
        cancelSheetSearch();
        searchTimer = setTimeout(applySheetSearch, 175);
      });
      searchInput.addEventListener('keydown', e => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        applySheetSearch();
      });
      searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchOpen = false;
        applySheetSearch();
        syncToolbar();
        el('sheet-search-toggle').focus();
      });
      el('prev-page-btn').addEventListener('click', () => {
        sheetState.rowOffset = Math.max(0, sheetState.rowOffset - sheetState.rowLimit);
        void renderActive();
      });
      el('next-page-btn').addEventListener('click', () => {
        sheetState.rowOffset += sheetState.rowLimit;
        void renderActive();
      });
      el('outline-btn').addEventListener('click', () => {
        docxState.showOutline = !docxState.showOutline;
        syncToolbar();
        const aside = el('stage').querySelector('.docx-outline');
        if (aside) aside.hidden = !docxState.showOutline;
      });
      el('zoom-out-btn').addEventListener('click', () => {
        docxState.zoom = Math.max(60, docxState.zoom - 15);
        syncToolbar();
        const z = el('stage').querySelector('.docx-zoom-stage');
        if (z) z.style.zoom = String(docxState.zoom / 100);
      });
      el('zoom-label').addEventListener('click', () => {
        docxState.zoom = 100;
        syncToolbar();
        const z = el('stage').querySelector('.docx-zoom-stage');
        if (z) z.style.zoom = '1';
      });
      el('zoom-in-btn').addEventListener('click', () => {
        docxState.zoom = Math.min(180, docxState.zoom + 15);
        syncToolbar();
        const z = el('stage').querySelector('.docx-zoom-stage');
        if (z) z.style.zoom = String(docxState.zoom / 100);
      });
      el('external-btn').addEventListener('click', async () => {
        if (!activeFile) return;
        await fetch(authUrl('/api/office/open'), {
          method: 'POST',
          headers: headers(true),
          body: JSON.stringify({ file: activeFile.path })
        });
      });
      el('reveal-btn').addEventListener('click', async () => {
        if (!activeFile) return;
        await fetch(authUrl('/api/office/reveal'), {
          method: 'POST',
          headers: headers(true),
          body: JSON.stringify({ file: activeFile.path })
        });
      });
      el('quote-btn').addEventListener('click', async () => {
        if (!activeFile) return;
        const sel = String(window.getSelection?.()?.toString() || '').trim();
        const snippet = sel || sheetState.selectedText || T.filenameQuote.replace('{path}', () => activeFile.relativePath);
        if (window.sidecar?.conversationId && window.sidecar?.ui?.addArtifactComment) {
          window.sidecar.ui.addArtifactComment({
            uri: activeFile.uri,
            pageTitle: activeFile.name,
            selection: snippet,
            comment: T.documentComment.replace('{snippet}', () => snippet)
          });
          showToast(T.commentSent);
        } else {
          try { await navigator.clipboard.writeText(activeFile.path + '\\n' + snippet); } catch {}
          showToast(T.commentUnavailable);
        }
      });

      setInterval(async () => {
        if (!autoWatch || !activeFile || document.hidden) return;
        const watchedFile = activeFile;
        try {
          const res = await fetch(authUrl('/api/office/stat'), {
            method: 'POST',
            headers: headers(true),
            body: JSON.stringify({ file: activeFile.path })
          });
          if (!res.ok) return;
          const st = await res.json();
          if (activeFile === watchedFile && st.exists && st.stamp && st.stamp !== currentStamp) {
            currentStamp = st.stamp;
            showToast(T.updatedReloaded);
            await renderActive();
          }
        } catch {}
      }, 1500);

      (async () => {
        syncThemeState();
        window.sidecar?.onWorkspaceChange?.(() => { void loadFiles(); });
        await loadFiles();
      })();
    })();
  </script>
</body>
</html>`;
}

const OFFICE_ROUTE_METHODS = new Map([
  ['/office-preview', ['GET']],
  ['/office-vendor.js', ['GET']],
  ['/api/office/capabilities', ['GET']],
  ['/api/office/list', ['POST']],
  ['/api/office/stat', ['POST']],
  ['/api/office/excel', ['POST']],
  ['/api/office/file', ['GET']],
  ['/api/office/open', ['POST']],
  ['/api/office/reveal', ['POST']]
]);

const OFFICE_HEADERS = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff'
};

function sendOfficeResponse(res, status, type, body, extra = {}) {
  res.writeHead(status, { ...OFFICE_HEADERS, 'Content-Type': type, ...extra });
  res.end(body);
}

function sendOfficeJson(res, status, data) {
  sendOfficeResponse(res, status, 'application/json; charset=utf-8', JSON.stringify(data));
}

async function readOfficeJson(req) {
  const chunks = [];
  let size = 0;
  // Keep the request stream open long enough to send the 413 response.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 64 * 1024) {
      req.resume();
      throw Object.assign(new Error('Office request exceeds size limit'), { status: 413 });
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch (cause) {
    throw Object.assign(new Error('Invalid Office request', { cause }), { status: 400 });
  }
}

/**
 * Mount ahead of the Sidecar fallback routes. The host supplies the settings
 * and current window's trusted roots. Requests supply a file and view options.
 * Returns false for unrelated routes and true after handling an Office route.
 */
export function createOfficePreviewRequestHandler({
  authorize = () => false,
  getAllowedWorkspaceRoots = () => [],
  isOfficePreviewEnabled = () => false,
  getLanguage = () => 'zh-CN',
  version = '',
  openFile = openLocalFile
} = {}) {
  const vendorUrl = new URL('./office-preview-vendor.js', import.meta.url);

  return async function handleOfficePreviewRequest(req, res, url = new URL(req.url, 'http://localhost')) {
    const route = url.pathname;
    const methods = OFFICE_ROUTE_METHODS.get(route);
    if (!methods) return false;
    try {
      if (route !== '/office-vendor.js' && await authorize(req, url) !== true) {
        sendOfficeJson(res, 401, { error: 'unauthorized' });
        return true;
      }
      if (await isOfficePreviewEnabled() !== true) {
        sendOfficeJson(res, 403, { error: 'officeDisabled' });
        return true;
      }
      if (!methods.includes(req.method)) {
        sendOfficeResponse(res, 405, 'application/json; charset=utf-8',
          JSON.stringify({ error: 'invalidRequest' }), { Allow: methods.join(', ') });
        return true;
      }
      if (route === '/office-vendor.js') {
        sendOfficeResponse(res, 200, 'text/javascript; charset=utf-8', readFileSync(vendorUrl));
        return true;
      }
      if (route === '/office-preview') {
        sendOfficeResponse(res, 200, 'text/html; charset=utf-8', renderOfficePreviewHtml({ version, language: await getLanguage() }));
        return true;
      }

      if (route === '/api/office/capabilities') {
        sendOfficeJson(res, 200, { supportedExtensions: OFFICE_EXTENSIONS });
        return true;
      }

      // Scope is deliberately independent of all URL and body parameters.
      const allowedWorkspaceRoots = await getAllowedWorkspaceRoots();
      const scope = { allowedWorkspaceRoots };
      if (route === '/api/office/list') {
        if (req.method === 'POST') await readOfficeJson(req);
        const files = await listWorkspaceOfficeFiles(scope);
        sendOfficeJson(res, 200, { ok: true, files, hasWorkspace: Array.isArray(allowedWorkspaceRoots) && allowedWorkspaceRoots.length > 0 });
        return true;
      }
      const body = req.method === 'POST' ? await readOfficeJson(req) : null;
      const file = req.method === 'POST' ? body?.file : url.searchParams.get('file');
      if (typeof file !== 'string' || !file) {
        sendOfficeJson(res, 400, { error: 'invalidRequest' });
        return true;
      }
      const path = await resolveWorkspaceScopedFilePath(file, scope);
      if (route === '/api/office/stat') {
        sendOfficeJson(res, 200, statOfficeFile(path, scope));
      } else if (route === '/api/office/excel') {
        const { sheetIndex, rowOffset, rowLimit, query } = body;
        sendOfficeJson(res, 200, parseSpreadsheetFile(path, { ...scope, sheetIndex, rowOffset, rowLimit, query }));
      } else if (route === '/api/office/file') {
        const { buffer } = readValidatedDocxFile(path, scope);
        sendOfficeResponse(res, 200, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer, {
          'Content-Disposition': 'attachment',
          'Content-Length': buffer.length
        });
      } else {
        const action = route.endsWith('/reveal') ? 'reveal' : 'open';
        await openFile(pathToFileURL(path).href, { action });
        sendOfficeJson(res, 200, { ok: true });
      }
    } catch (error) {
      if (error.code === 'OFFICE_WORKSPACE') sendOfficeJson(res, 403, { error: 'outsideWorkspace' });
      else if (error.status) sendOfficeJson(res, error.status, { error: 'invalidRequest' });
      else sendOfficeJson(res, 422, { error: 'loadFailed' });
    }
    return true;
  };
}
