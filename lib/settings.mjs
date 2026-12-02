import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { atomicWriteJson } from './atomic-fs.mjs';
import { BUILTIN_CSS_THEME_IDS, CUSTOM_CSS_THEME_ID_RE, isValidCustomCssThemeId } from './custom-css-themes.mjs';
import { DEFAULT_ANIMATION_FPS, ANIMATION_FPS_OPTIONS } from './native-motion.mjs';
import { DEFAULT_PROXY_BYPASS, isValidProxyBypass, isValidProxyUrl, normalizeProxyBypass, normalizeProxyUrl } from './proxy.mjs';

import { SUPPORTED_LANGUAGES, matchLocale } from './locales/index.mjs';
import { CURRENCIES, CURRENCY_META } from './pricing.mjs';
export { SUPPORTED_LANGUAGES, BUILTIN_CSS_THEME_IDS, CUSTOM_CSS_THEME_ID_RE, isValidCustomCssThemeId, CURRENCIES, CURRENCY_META };

export const OVERVIEW_RANGE_OPTIONS = Object.freeze(['weeklyQuota', 'today', '24h', 'yesterday', 'week', 'month', '30d', 'all']);
export const PRICING_MODES = Object.freeze(['standard', 'promo']);
export const TOKEN_UNITS = Object.freeze(['compact', 'zh']);
export const USER_BUBBLE_PRESETS = Object.freeze(['accent', 'slate', 'ocean', 'sage', 'sand', 'plum', 'custom']);
export const WORKING_BEAM_PALETTES = Object.freeze(['gemini', 'aurora', 'colorful', 'neon', 'accent', 'quota']);
export const SIDEBAR_BEAM_PALETTES = Object.freeze(['sync', 'gemini', 'aurora', 'colorful', 'neon', 'accent']);
export const SIDEBAR_BEAM_STYLES = Object.freeze(['sweep', 'pulse-inner', 'pulse-outside']);
export const COMPOSER_INDICATOR_TONES = Object.freeze(['semantic', 'muted']);
export const COMPOSER_HALO_TONES = Object.freeze(['semantic', 'monochrome']);
export const THINKING_TRANSLATE_ENGINES = Object.freeze(['free', 'ai']);
export const THINKING_DISPLAY_MODES = Object.freeze(['replace', 'bilingual']);
export const THINKING_TRIGGER_MODES = Object.freeze(['auto', 'manual']);
export const AUTO_ALLOW_SCOPES = Object.freeze(['once', 'session']);
export const AUTO_COLLAPSE_MCP_MODES = Object.freeze(['done', 'always']);
export const AUTO_SWITCH_QUOTA_GROUPS = Object.freeze(['any', 'active', 'gemini', 'claude']);
export const UPDATE_CHANNELS = Object.freeze(['stable', 'beta']);
export const EXTERNAL_PERMISSIONS = Object.freeze(['read-only', 'workspace-write', 'workspace-exec']);
export const EXTERNAL_WORKER_EFFORTS = Object.freeze(['', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra']);
export const SETTINGS_EXPORT_FORMAT = 'agy-powertools-settings';
export const SETTINGS_EXPORT_SCHEMA_VERSION = 1;
export const SETTINGS_IMPORT_MAX_BYTES = 128 * 1024;
export const NON_PORTABLE_SETTING_KEYS = new Set(['enabled', 'multiAccount', 'autoSwitchAccount', 'autoSwitchQuotaGroup', 'autoAllow', 'syncEnabled', 'syncDir', 'syncDeviceName', 'syncSshHosts', 'officePreview', 'betaThinkingTranslate', 'betaActivityTranslate', 'betaSidebarTitleTranslate', 'betaComposerPredict', 'betaPromptEnhance', 'betaPromptEnhanceContext', 'betaPromptEnhanceHistory', 'betaPromptEnhanceGlobalRules', 'betaPromptEnhanceInstructions', 'betaAiModel', 'betaAiTranslateModel', 'betaAiPredictModel', 'betaAiEnhanceModel', 'externalSubagents', 'externalWorkerTarget', 'externalPermission', 'externalCodexEffort']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const SYNC_SSH_HOST_UNSAFE_RE = /[\x00-\x20\x7f`'"\\;$|&<>]/;
const BETA_CONTROL_RE = /[\x00-\x1f\x7f]/;

function splitSyncSshHosts(raw) {
  return String(raw || '')
    .split(/[,\s;]+/)
    .map(part => part.trim())
    .filter(Boolean);
}

function isValidSyncSshHosts(value) {
  if (typeof value !== 'string' || value.length > 512) return false;
  const hosts = splitSyncSshHosts(value);
  if (hosts.length > 16) return false;
  return hosts.every(host => host.length <= 255 && !host.startsWith('-') && !SYNC_SSH_HOST_UNSAFE_RE.test(host));
}

function normalizeSyncSshHosts(value) {
  const seen = new Set();
  const out = [];
  for (const host of splitSyncSshHosts(value)) {
    if (!seen.has(host)) {
      seen.add(host);
      out.push(host);
    }
  }
  return out.join(', ');
}

function isValidBetaAiModel(value) {
  return typeof value === 'string' && value.length <= 240 && !BETA_CONTROL_RE.test(value);
}

const BETA_MULTILINE_CONTROL_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const BETA_ENHANCE_INSTRUCTIONS_MAX_LENGTH = 1000;

function isValidBetaPromptEnhanceInstructions(value) {
  return typeof value === 'string' && value.length <= 65536 && !BETA_MULTILINE_CONTROL_RE.test(value);
}

function sanitizeBetaPromptEnhanceInstructions(value) {
  let clean = String(value || '').replace(/\r\n?/g, '\n').trim();
  if (clean.length > BETA_ENHANCE_INSTRUCTIONS_MAX_LENGTH) {
    let end = BETA_ENHANCE_INSTRUCTIONS_MAX_LENGTH;
    const code = clean.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) end -= 1;
    clean = clean.slice(0, end).trimEnd();
  }
  return clean;
}

const EXTERNAL_TARGET_MAX_LENGTH = 200;
const EXTERNAL_CODEX_EFFORT_RE = /^[a-zA-Z0-9_-]{0,32}$/;

function isValidExternalWorkerTarget(value) {
  if (typeof value !== 'string' || value.length > 256 || BETA_CONTROL_RE.test(value)) return false;
  return value.trim().length <= EXTERNAL_TARGET_MAX_LENGTH;
}

function isValidExternalCodexEffort(value) {
  if (typeof value !== 'string' || value.length > 64 || BETA_CONTROL_RE.test(value)) return false;
  return EXTERNAL_CODEX_EFFORT_RE.test(value.trim());
}

function isValidExternalWorkerEffort(value) {
  if (typeof value !== 'string' || value.length > 64 || BETA_CONTROL_RE.test(value)) return false;
  return EXTERNAL_WORKER_EFFORTS.includes(value.trim());
}

const PASTE_COLLAPSE_MIN_THRESHOLD = 200;
const PASTE_COLLAPSE_MAX_THRESHOLD = 100000;
function clampPasteCollapseThreshold(value) {
  return Math.min(PASTE_COLLAPSE_MAX_THRESHOLD, Math.max(PASTE_COLLAPSE_MIN_THRESHOLD, Math.round(value)));
}

export function detectSystemLanguage({ locale, env = process.env } = {}) {
  const candidates = [
    locale,
    env?.LC_ALL,
    env?.LC_MESSAGES,
    env?.LANG,
    (() => { try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch { return ''; } })()
  ];
  for (const raw of candidates) {
    const clean = String(raw || '').trim().split('.')[0].split('@')[0].replaceAll('_', '-');
    if (!clean || /^(?:c|posix)$/i.test(clean)) continue;
    return matchLocale(clean);
  }
  return 'zh-CN';
}

export const DEFAULT_LANGUAGE = detectSystemLanguage();

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  includeCliUsage: true,
  customCssEnabled: false,
  customCssTheme: 'default',
  sshCommandPaste: true,
  animationFps: DEFAULT_ANIMATION_FPS,
  pasteCollapse: false,
  pasteCollapseThreshold: 2000,
  sidebarFolderDrop: true,
  sidebarFolderDropPin: false,
  sidebarTitleContext: false,
  autoExpandThinking: false,
  autoCollapseMcpTools: false,
  autoCollapseMcpMode: 'done',
  customFont: '', customFontWeight: 0,
  compact: true, userBubbleTint: false, userBubblePreset: 'accent', userBubbleColor: '#2F75C3', userBubbleStrength: 20, contextRing: true, speedStats: true, composerIndicatorTone: 'semantic', composerIndicatorCompact: false, composerQuota: false, composerQuotaWindow: 'auto', timing: true, toolDetails: true, turnMeta: false,
  responseBranch: true, messageEdit: true, fileContextMenu: true, officePreview: false, localHtmlPreview: false, sessionSearch: true, autoAllow: false, autoAllowScope: 'once', autoAllowTurboOnly: true, progress: true, progressOrb: true, overviewQuota: false, titlebarQuickPanel: false, composerQuotaHalo: false, composerQuotaHaloWindow: 'auto', composerQuotaHaloTone: 'semantic', composerWorkingBeam: false, composerWorkingBeamPalette: 'gemini', composerWorkingBeamSpeed: 100, sidebarRunningBeam: false, sidebarRunningBeamPalette: 'sync', sidebarRunningBeamStyle: 'sweep', sidebarRunningBeamSpeed: 100, sidebarHideNativeSpinner: true, sidebarRunningGroup: false, sidebarRunningGroupKeepUnread: false, subagentTelemetry: true, keepTurnOutline:true, keepOverviewOpen:true, pinOverview:false, taskbarBadge:true, macAutoRelaunch:true, autoCheckUpdates:true, autoInstallUpdates:false, updateChannel:'stable', multiAccount:false, accountSwitcher:true, accountViewMode:'list', accountQuotaWindow:'5h', autoSwitchAccount:false, autoSwitchQuotaGroup:'any', proxyEnabled:false, proxyUrl:'', proxyBypass:DEFAULT_PROXY_BYPASS, proxyForceHttp1:false, syncEnabled:false, syncDir:'', syncDeviceName:'', syncSshHosts:'', syncPrivacyMode:false, syncSharedQuotaPool:false, stageUpdates:true, efficientIO:false, language: DEFAULT_LANGUAGE, overviewRange: 'weeklyQuota', pricingMode: 'standard', tokenUnit: 'compact', currency: 'USD', contextLimit: 0, sidebarProjectLimit: 0,
  betaThinkingTranslate: false, betaActivityTranslate: false, betaSidebarTitleTranslate: false, betaThinkingEngine: 'free', betaTranslateTargetLang: '', betaThinkingDisplay: 'replace', betaThinkingTrigger: 'auto', betaComposerPredict: false, betaPromptEnhance: false, betaPromptEnhanceContext: true, betaPromptEnhanceHistory: false, betaPromptEnhanceGlobalRules: false, betaPromptEnhanceInstructions: '', betaAiModel: '', betaAiTranslateModel: '', betaAiPredictModel: '', betaAiEnhanceModel: '',
  externalSubagents: false, externalWorkerTarget: '', externalPermission: 'read-only', externalWorkerEffort: '', externalCodexEffort: ''
});
export function resolveTranslateTargetLang(settings = {}) {
  const target = typeof settings?.betaTranslateTargetLang === 'string'
    ? settings.betaTranslateTargetLang.trim()
    : '';
  if (target && SUPPORTED_LANGUAGES.includes(target)) return target;
  const uiLang = typeof settings?.language === 'string' ? settings.language.trim() : '';
  return SUPPORTED_LANGUAGES.includes(uiLang) ? uiLang : DEFAULT_SETTINGS.language;
}
const validSetting = (key,value) => key === 'animationFps' ? ANIMATION_FPS_OPTIONS.includes(value) : key === 'customFontWeight' ? [0,300,400,500,600,700].includes(value) : key === 'customFont' ? (typeof value === 'string' && value.length <= 128 && !/[;{}\\<>\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(value)) : key === 'customCssTheme' ? isValidCustomCssThemeId(value) : key === 'pasteCollapseThreshold' ? (typeof value === 'number' && Number.isFinite(value)) : key === 'syncDir' ? (typeof value === 'string' && value.length <= 512 && !CONTROL_CHARS_RE.test(value)) : key === 'syncDeviceName' ? (typeof value === 'string' && value.length <= 64 && !CONTROL_CHARS_RE.test(value)) : key === 'syncSshHosts' ? isValidSyncSshHosts(value) : key === 'language' ? SUPPORTED_LANGUAGES.includes(value) : key === 'overviewRange' ? OVERVIEW_RANGE_OPTIONS.includes(value) : key === 'pricingMode' ? PRICING_MODES.includes(value) : key === 'tokenUnit' ? TOKEN_UNITS.includes(value) : key === 'currency' ? CURRENCIES.includes(value) : key === 'userBubblePreset' ? USER_BUBBLE_PRESETS.includes(value) : key === 'userBubbleColor' ? (typeof value === 'string' && HEX_COLOR_RE.test(value.trim())) : key === 'userBubbleStrength' ? (Number.isInteger(value) && value >= 10 && value <= 100) : key === 'accountViewMode' ? ['list','card'].includes(value) : key === 'accountQuotaWindow' ? ['5h','weekly'].includes(value) : key === 'autoSwitchQuotaGroup' ? AUTO_SWITCH_QUOTA_GROUPS.includes(value) : key === 'composerQuotaWindow' ? ['auto','5h','weekly','both'].includes(value) : key === 'composerQuotaHaloWindow' ? ['auto','weekly','5h'].includes(value) : key === 'composerQuotaHaloTone' ? COMPOSER_HALO_TONES.includes(value) : key === 'composerIndicatorTone' ? COMPOSER_INDICATOR_TONES.includes(value) : key === 'composerWorkingBeamPalette' ? WORKING_BEAM_PALETTES.includes(value) : (key === 'composerWorkingBeamSpeed' || key === 'sidebarRunningBeamSpeed') ? (Number.isInteger(value) && value >= 25 && value <= 200) : key === 'sidebarRunningBeamPalette' ? SIDEBAR_BEAM_PALETTES.includes(value) : key === 'sidebarRunningBeamStyle' ? SIDEBAR_BEAM_STYLES.includes(value) : key === 'contextLimit' ? [0,256000,500000,1000000].includes(value) : key === 'sidebarProjectLimit' ? [0,1,2,3,4,5,10,-1].includes(value) : key === 'proxyUrl' ? isValidProxyUrl(value) : key === 'proxyBypass' ? isValidProxyBypass(value) : key === 'autoAllowScope' ? AUTO_ALLOW_SCOPES.includes(value) : key === 'autoCollapseMcpMode' ? AUTO_COLLAPSE_MCP_MODES.includes(value) : key === 'updateChannel' ? UPDATE_CHANNELS.includes(value) : key === 'betaThinkingEngine' ? THINKING_TRANSLATE_ENGINES.includes(value) : key === 'betaTranslateTargetLang' ? (value === '' || SUPPORTED_LANGUAGES.includes(value)) : key === 'betaThinkingDisplay' ? THINKING_DISPLAY_MODES.includes(value) : key === 'betaThinkingTrigger' ? THINKING_TRIGGER_MODES.includes(value) : key === 'betaPromptEnhanceInstructions' ? isValidBetaPromptEnhanceInstructions(value) : (key === 'betaAiModel' || key === 'betaAiTranslateModel' || key === 'betaAiPredictModel' || key === 'betaAiEnhanceModel') ? isValidBetaAiModel(value) : key === 'externalWorkerTarget' ? isValidExternalWorkerTarget(value) : key === 'externalPermission' ? EXTERNAL_PERMISSIONS.includes(value) : key === 'externalWorkerEffort' ? isValidExternalWorkerEffort(value) : key === 'externalCodexEffort' ? isValidExternalCodexEffort(value) : typeof value === 'boolean';
const coerceSetting = (key, value) => key === 'customFont' || key === 'syncDir' || key === 'syncDeviceName' ? value.trim() : key === 'pasteCollapseThreshold' ? clampPasteCollapseThreshold(value) : key === 'syncSshHosts' ? normalizeSyncSshHosts(value) : key === 'proxyUrl' ? (normalizeProxyUrl(value) || '') : key === 'proxyBypass' ? (normalizeProxyBypass(value) || DEFAULT_PROXY_BYPASS) : key === 'userBubbleColor' ? value.trim().toUpperCase() : key === 'betaPromptEnhanceInstructions' ? sanitizeBetaPromptEnhanceInstructions(value) : (key === 'betaAiModel' || key === 'betaAiTranslateModel' || key === 'betaAiPredictModel' || key === 'betaAiEnhanceModel' || key === 'externalWorkerTarget' || key === 'externalWorkerEffort' || key === 'externalCodexEffort') ? value.trim() : value;
function migrateAnimationFps(settings) {
  if (!Object.hasOwn(settings, 'sshMotionFps')) return settings;
  const { sshMotionFps, ...current } = settings;
  if (!Object.hasOwn(current, 'animationFps')) current.animationFps = sshMotionFps;
  return current;
}
export function normalizeSettings(value = {}) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const source = migrateAnimationFps(raw);
  let effective = (!Object.hasOwn(source, 'customCssTheme') && Object.hasOwn(source, 'customCssPreset') && isValidCustomCssThemeId(source.customCssPreset))
    ? { ...source, customCssTheme: source.customCssPreset }
    : source;
  if (!Object.hasOwn(effective, 'externalWorkerEffort') && Object.hasOwn(effective, 'externalCodexEffort') && isValidExternalWorkerEffort(effective.externalCodexEffort)) {
    effective = { ...effective, externalWorkerEffort: effective.externalCodexEffort };
  }
  return Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => [key, validSetting(key, effective[key]) ? coerceSetting(key, effective[key]) : (Array.isArray(fallback) ? [...fallback] : fallback)]));
}

export function stripProxyUrlCredentials(raw) {
  if (typeof raw !== 'string') return { url: raw, stripped: false };
  const trimmed = raw.trim();
  if (!trimmed) return { url: raw, stripped: false };
  let parsed;
  try { parsed = new URL(trimmed); } catch { return { url: raw, stripped: false }; }
  if (!parsed.username && !parsed.password) return { url: raw, stripped: false };
  parsed.username = '';
  parsed.password = '';
  const normalized = normalizeProxyUrl(parsed.toString());
  if (normalized !== null) return { url: normalized, stripped: true };
  const hadTrailingSlash = trimmed.endsWith('/');
  let clean = parsed.toString();
  if (!hadTrailingSlash && clean.endsWith('/') && parsed.pathname === '/' && !parsed.search && !parsed.hash) {
    clean = clean.slice(0, -1);
  }
  return { url: clean, stripped: true };
}

export function exportSettingsPayload(currentSettings = {}, { pluginVersion = '' } = {}) {
  const source = currentSettings && typeof currentSettings === 'object' && !Array.isArray(currentSettings) ? currentSettings : {};
  const rawProxyValid = validSetting('proxyUrl', source.proxyUrl);
  const rawProxyCheck = rawProxyValid ? stripProxyUrlCredentials(source.proxyUrl) : { url: '', stripped: false };
  const normalized = normalizeSettings(source);
  const proxyCheck = rawProxyCheck.stripped
    ? { url: normalizeProxyUrl(rawProxyCheck.url) || '', stripped: true }
    : stripProxyUrlCredentials(normalized.proxyUrl);
  const exported = {};
  for (const [key, value] of Object.entries(normalized)) {
    if (NON_PORTABLE_SETTING_KEYS.has(key)) continue;
    exported[key] = key === 'proxyUrl' ? (normalizeProxyUrl(proxyCheck.url) || '') : value;
  }
  return {
    format: SETTINGS_EXPORT_FORMAT,
    schemaVersion: SETTINGS_EXPORT_SCHEMA_VERSION,
    pluginVersion: typeof pluginVersion === 'string' ? pluginVersion : '',
    exportedAt: new Date().toISOString(),
    settings: exported,
    strippedProxyAuth: proxyCheck.stripped
  };
}

export function sanitizeImportedSettings(rawPayload) {
  const fail = (code, msg) => {
    const err = new Error(msg);
    err.code = code;
    throw err;
  };
  let payload;
  if (typeof rawPayload === 'string') {
    if (Buffer.byteLength(rawPayload, 'utf8') > SETTINGS_IMPORT_MAX_BYTES) {
      fail('too-large', '设置导入文件过大（超过 128 KB 限制）');
    }
    try { payload = JSON.parse(rawPayload); } catch { fail('invalid-json', '设置导入文件 JSON 格式无效'); }
  } else if (rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)) {
    let serializedSize = 0;
    try { serializedSize = Buffer.byteLength(JSON.stringify(rawPayload), 'utf8'); } catch { fail('invalid-data', '设置导入数据格式无效'); }
    if (serializedSize > SETTINGS_IMPORT_MAX_BYTES) {
      fail('too-large', '设置导入文件过大（超过 128 KB 限制）');
    }
    payload = rawPayload;
  } else {
    fail('invalid-data', '设置导入数据格式无效');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    fail('invalid-data', '设置导入数据格式无效');
  }
  if (payload.format !== SETTINGS_EXPORT_FORMAT) {
    fail('invalid-format', '不支持的设置文件格式');
  }
  if (!Number.isInteger(payload.schemaVersion) || payload.schemaVersion < 1 || payload.schemaVersion > SETTINGS_EXPORT_SCHEMA_VERSION) {
    fail('unsupported-version', '不支持的设置文件版本');
  }
  if (!payload.settings || typeof payload.settings !== 'object' || Array.isArray(payload.settings)) {
    fail('missing-settings', '设置文件缺少有效的 settings 配置对象');
  }
  const patch = {};
  const skippedKeys = [];
  let strippedProxyAuth = false;
  const importedSettings = migrateAnimationFps(payload.settings);
  for (const [key, rawValue] of Object.entries(importedSettings)) {
    if (key === 'customCssPreset' && !Object.hasOwn(importedSettings, 'customCssTheme')) {
      if (BUILTIN_CSS_THEME_IDS.includes(rawValue)) {
        patch.customCssTheme = rawValue;
      } else {
        skippedKeys.push(key);
      }
      continue;
    }
    if (NON_PORTABLE_SETTING_KEYS.has(key) || !Object.hasOwn(DEFAULT_SETTINGS, key)) {
      skippedKeys.push(key);
      continue;
    }
    let value = rawValue;
    let proxyAuthWasStripped = false;
    if (key === 'proxyUrl' && typeof value === 'string') {
      const stripped = stripProxyUrlCredentials(value);
      if (stripped.stripped) {
        value = stripped.url;
        proxyAuthWasStripped = true;
      }
    }
    if (!validSetting(key, value)) {
      skippedKeys.push(key);
      continue;
    }
    if (proxyAuthWasStripped) strippedProxyAuth = true;
    patch[key] = coerceSetting(key, value);
  }
  const importedKeys = Object.keys(patch);
  if (importedKeys.length === 0) {
    fail('no-applicable-settings', '未找到可应用的有效设置项');
  }
  return {
    patch,
    appliedCount: importedKeys.length,
    importedKeys,
    skippedKeys,
    strippedProxyAuth
  };
}

export function createSettingsStore(directory = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-powertools')) {
  const path = join(directory, 'settings.json');
  return {
    get() {
      try { return normalizeSettings(existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}); }
      catch { return normalizeSettings({}); }
    },
    set(patch) {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('设置格式无效');
      for (const [key, value] of Object.entries(patch)) {
        if (!Object.hasOwn(DEFAULT_SETTINGS, key) || !validSetting(key,value)) throw new Error('设置选项无效');
      }
      const syncedPatch = { ...patch };
      const hasWorkerEffort = Object.hasOwn(patch, 'externalWorkerEffort');
      const hasCodexEffort = Object.hasOwn(patch, 'externalCodexEffort');
      if (hasWorkerEffort && !hasCodexEffort) {
        syncedPatch.externalCodexEffort = coerceSetting('externalWorkerEffort', patch.externalWorkerEffort);
      } else if (hasCodexEffort && !hasWorkerEffort) {
        const coercedCodex = coerceSetting('externalCodexEffort', patch.externalCodexEffort);
        if (isValidExternalWorkerEffort(coercedCodex)) {
          syncedPatch.externalWorkerEffort = coercedCodex;
        }
      }
      const value = normalizeSettings({ ...this.get(), ...syncedPatch });
      atomicWriteJson(path, value);
      return value;
    },
    reset() {
      return this.set({ ...DEFAULT_SETTINGS });
    }
  };
}
