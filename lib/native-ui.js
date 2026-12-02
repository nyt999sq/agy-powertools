(() => {
  const version = '2.20.0-beta.7';
  const bundleHash = typeof globalThis.__agyBundleHash === 'string' ? globalThis.__agyBundleHash : '';
  if (globalThis.__agyPowertools?.version === version && (!bundleHash || globalThis.__agyPowertools?.bundleHash === bundleHash)) return;
  globalThis.__agyPowertools?.dispose();
  if (!document.head || !document.body || !globalThis.ReactDOM?.createRoot || typeof HC !== 'function') {
    if (!globalThis.__agyPowertoolsPending) {
      globalThis.__agyPowertoolsPending = true;
      const retry = () => { delete globalThis.__agyPowertoolsPending; initialize(); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', retry, { once: true });
      else setTimeout(retry, 200);
    }
    return;
  }
  initialize();

  function initialize() {
    if (globalThis.__agyPowertools) return;
    if (!document.body || !globalThis.ReactDOM?.createRoot || typeof HC !== 'function') return;
    const R = globalThis.React;
    const h = R.createElement;
    const adapter = globalThis.__agyNativeAdapter;
    if (!adapter) return;
    const roots = new Map(), pending = new Map(), changedLabels = new Map(), haloKeys = new WeakMap(), subagentExpandKeys = new WeakMap(), proxiedSubagentNodes = new Set(), subagentTipTargets = new Set(), modelFlexAnchors = new WeakMap(), responseDoneCache = new WeakMap();
    let sequence = 0, state = null, lastId = '', busy = false, disposed = false, lastDocStyleKey = '';
    let notify = null;
    const defaults = { enabled: true, includeCliUsage: true, customCssEnabled: false, customCssTheme: 'default', sshCommandPaste: true, animationFps: 0, pasteCollapse: false, pasteCollapseThreshold: 2000, sidebarFolderDrop: true, sidebarFolderDropPin: false, sidebarTitleContext: false, autoExpandThinking: false, autoCollapseMcpTools: false, autoCollapseMcpMode: 'done', customFont: '', customFontWeight: 0, compact: true, userBubbleTint: false, userBubblePreset: 'accent', userBubbleColor: '#2F75C3', userBubbleStrength: 20, contextRing: true, speedStats: true, composerIndicatorTone: 'semantic', composerIndicatorCompact: false, composerQuota: false, composerQuotaWindow: 'auto', timing: true, toolDetails: true, turnMeta: false, responseBranch: true, messageEdit: true, fileContextMenu: true, officePreview: false, localHtmlPreview: false, sessionSearch: true, autoAllow: false, autoAllowScope: 'once', autoAllowTurboOnly: true, progress: true, progressOrb: true, overviewQuota: false, titlebarQuickPanel: false, composerQuotaHalo: false, composerQuotaHaloWindow: 'auto', composerQuotaHaloTone: 'semantic', composerWorkingBeam: false, composerWorkingBeamPalette: 'gemini', composerWorkingBeamSpeed: 100, sidebarRunningBeam: false, sidebarRunningBeamPalette: 'sync', sidebarRunningBeamStyle: 'sweep', sidebarRunningBeamSpeed: 100, sidebarHideNativeSpinner: true, sidebarRunningGroup: false, sidebarRunningGroupKeepUnread: false, subagentTelemetry: true, keepTurnOutline:true, keepOverviewOpen:true, pinOverview:false, taskbarBadge:true, macAutoRelaunch:true, autoCheckUpdates:true, autoInstallUpdates:false, updateChannel:'stable', multiAccount:false, accountSwitcher:true, accountViewMode:'list', accountQuotaWindow:'5h', autoSwitchAccount:false, autoSwitchQuotaGroup:'any', proxyEnabled:false, proxyUrl:'', proxyBypass:'localhost,127.0.0.1,::1', proxyForceHttp1:false, syncEnabled:false, syncDir:'', syncDeviceName:'', syncSshHosts:'', syncPrivacyMode:false, syncSharedQuotaPool:false, stageUpdates:true, efficientIO:false, language: 'zh-CN', overviewRange: 'weeklyQuota', pricingMode: 'standard', tokenUnit: 'compact', currency: 'USD', contextLimit: 0, sidebarProjectLimit: 0, betaThinkingTranslate: false, betaActivityTranslate: false, betaSidebarTitleTranslate: false, betaThinkingEngine: 'free', betaTranslateTargetLang: '', betaThinkingDisplay: 'replace', betaThinkingTrigger: 'auto', betaComposerPredict: false, betaPromptEnhance: false, betaPromptEnhanceContext: true, betaPromptEnhanceHistory: false, betaPromptEnhanceGlobalRules: false, betaPromptEnhanceInstructions: '', betaAiModel: '', betaAiTranslateModel: '', betaAiPredictModel: '', betaAiEnhanceModel: '', externalSubagents: false, externalWorkerTarget: '', externalWorkerEffort: '', externalCodexEffort: '', externalPermission: 'read-only', ...(globalThis.__agyDefaultSettings && typeof globalThis.__agyDefaultSettings === 'object' ? globalThis.__agyDefaultSettings : {}) };
    const FALLBACK_CURRENCY_META = {
      USD: { code: 'USD', symbol: '$', decimals: 2, fallback: 1, min: 1, max: 1, label: 'USD ($)' },
      CNY: { code: 'CNY', symbol: '¥', decimals: 2, fallback: 6.7, min: 3, max: 15, label: 'CNY (¥)' },
      HKD: { code: 'HKD', symbol: 'HK$', decimals: 2, fallback: 7.8, min: 4, max: 16, label: 'HKD (HK$)' },
      TWD: { code: 'TWD', symbol: 'NT$', decimals: 2, fallback: 32.5, min: 15, max: 65, label: 'TWD (NT$)' },
      EUR: { code: 'EUR', symbol: '€', decimals: 2, fallback: 0.92, min: 0.4, max: 2.5, label: 'EUR (€)' },
      GBP: { code: 'GBP', symbol: '£', decimals: 2, fallback: 0.79, min: 0.35, max: 2.0, label: 'GBP (£)' },
      JPY: { code: 'JPY', symbol: '¥', decimals: 0, fallback: 150, min: 50, max: 400, label: 'JPY (¥)' },
      KRW: { code: 'KRW', symbol: '₩', decimals: 0, fallback: 1380, min: 600, max: 3500, label: 'KRW (₩)' },
      THB: { code: 'THB', symbol: '฿', decimals: 2, fallback: 34.5, min: 15, max: 70, label: 'THB (฿)' },
      SGD: { code: 'SGD', symbol: 'S$', decimals: 2, fallback: 1.34, min: 0.6, max: 3.0, label: 'SGD (S$)' },
      CAD: { code: 'CAD', symbol: 'C$', decimals: 2, fallback: 1.38, min: 0.6, max: 3.0, label: 'CAD (C$)' },
      AUD: { code: 'AUD', symbol: 'A$', decimals: 2, fallback: 1.54, min: 0.7, max: 3.5, label: 'AUD (A$)' },
      BRL: { code: 'BRL', symbol: 'R$', decimals: 2, fallback: 5.8, min: 2, max: 15, label: 'BRL (R$)' },
      TRY: { code: 'TRY', symbol: '₺', decimals: 2, fallback: 34.5, min: 5, max: 200, label: 'TRY (₺)' },
      VND: { code: 'VND', symbol: '₫', decimals: 0, fallback: 25400, min: 10000, max: 60000, label: 'VND (₫)' },
      RUB: { code: 'RUB', symbol: '₽', decimals: 2, fallback: 96, min: 20, max: 400, label: 'RUB (₽)' }
    };
    const currencyMeta = (globalThis.__agyCurrencyMeta && typeof globalThis.__agyCurrencyMeta === 'object') ? globalThis.__agyCurrencyMeta : FALLBACK_CURRENCY_META;
    const fxCurrencyCodes = Object.keys(currencyMeta).filter(code => code !== 'USD');
    const validFxRate = (val, cur = 'CNY') => {
      const m = Object.hasOwn(currencyMeta, cur) ? currencyMeta[cur] : null;
      return Boolean(m && typeof val === 'number' && Number.isFinite(val) && val > 0 && val >= m.min && val <= m.max);
    };
    const liveFxRates = {};
    for (const cur of fxCurrencyCodes) {
      const initVal = globalThis.__agyFxRates?.[cur];
      liveFxRates[cur] = validFxRate(initVal, cur) ? initVal : currencyMeta[cur].fallback;
    }
    if (validFxRate(globalThis.__agyFxRate, 'CNY') && !validFxRate(globalThis.__agyFxRates?.CNY, 'CNY')) {
      liveFxRates.CNY = globalThis.__agyFxRate;
    }
    const currentFxRate = () => (validFxRate(liveFxRates.CNY, 'CNY') ? liveFxRates.CNY : currencyMeta.CNY.fallback);
    const currentFxRates = () => ({ ...liveFxRates });
    const activeCurrencyCode = () => (Object.hasOwn(currencyMeta, options.currency) ? options.currency : 'USD');
    const activeFxRateFor = (cur = activeCurrencyCode()) => {
      if (cur === 'USD') return 1;
      const m = Object.hasOwn(currencyMeta, cur) ? currencyMeta[cur] : null;
      if (!m) return 1;
      return validFxRate(liveFxRates[cur], cur) ? liveFxRates[cur] : m.fallback;
    };
    const userBubblePresets = { accent: 'var(--primary)', slate: '#52647A', ocean: '#2F6FB8', sage: '#3D7A64', sand: '#9A6B3C', plum: '#6F5A8E' };
    const bubbleFgFor = (tint, strength) => {
      if (strength < 60) return '';
      if (tint === 'var(--primary)') return 'var(--primary-foreground,#ffffff)';
      const m = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(String(tint || ''));
      if (!m) return '';
      const lum = 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16);
      return lum < 150 ? '#ffffff' : '#111827';
    };
    let options = { ...defaults,...globalThis.__agyInitialSettings }, settingsLoaded = false;
    const motion = typeof createMotionController === 'function'
      ? createMotionController(document, globalThis, globalThis.__agyPlatform)
      : null;
    const t = text => globalThis.__agyI18n?.t(text, options.language) || text;
    const toTw = value => options.language === 'zh-TW' && typeof globalThis.__agyToZhTw === 'function' ? globalThis.__agyToZhTw(value) : value;
    const uiText = (zh, en) => globalThis.__agyI18n?.uiText?.(zh, en, options.language) ?? (options.language === 'en' ? en : toTw(zh));
    let settingsRevision = 0;
    let hostCustomCssActive;
    let hostCustomCssActiveSeq = 0;
    let hostCustomCssTheme;
    let hostCustomCssThemeSeq = 0;
    async function acceptSettings(next, { cssActiveSeqBefore = hostCustomCssActiveSeq, cssThemeSeqBefore = hostCustomCssThemeSeq } = {}) {
      const revision = ++settingsRevision;
      const nextLang = next?.language ?? defaults.language;
      const needsPack = nextLang !== options.language ||
        (!['en', 'zh-CN', 'zh-TW'].includes(nextLang) && globalThis.__agyLocalePack?.lang !== nextLang);
      if (needsPack) {
        const res = await request('i18n.pack', { language: nextLang });
        if (revision !== settingsRevision) return;
        globalThis.__agyLocalePack = res?.pack ?? null;
        globalThis.__agyCustomI18n = Array.isArray(res?.custom) ? res.custom : [];
      }
      options = { ...defaults, ...next };
      if (hostCustomCssActiveSeq === cssActiveSeqBefore) hostCustomCssActive = undefined;
      if (hostCustomCssThemeSeq === cssThemeSeqBefore) hostCustomCssTheme = undefined;
    }
    const localizer = globalThis.__agyLocalization;
    const listeners = new Set(); let revision = 0, dashboard = null, account = null, accountFetchedAt = 0, estimates = [], lastConversation = null, lastAccountAt = 0, lastAccountFailAt = 0, accountReqSeq = 0, loadingDashboard = null, loadingDashboardForce = false, dashboardReqSeq = 0, pageInstalled = false;
    let accountsState = null, loadingAccounts = null, requestedTab = '', requestedExternalSubagentId = '', requestedReturnPath = '', activeAuxSubagentId = '', auxSubagentSelected = false, auxSubagentConvId = '', auxSubagentRole = '', auxSubagentStatus = 'completed', auxOpenedNativePane = false, auxSawNativeOpen = false, auxPaneHostEl = null, auxBodyHostEl = null, auxTabBarEl = null, auxTabStripEl = null, auxTabBarCleanup = null, auxOverviewCleanup = null, auxOpenRetryTimer = null, auxPaneWidth = 0, auxPaneResizeObserver = null, auxPaneNativeWidth = 0, suppressAuxTabDeactivate = false, auxBrowserActivationMode = '', auxBrowserCheckTimer = null, auxBrowserCheckSeq = 0, auxBrowserCheckPending = false, beamPreview = false, sidebarBeamPreview = false, expandUpdateNotes = false, scrollToAbout = false;
    let proxyStatus = null, loadingProxyStatus = null, proxyBannerCleanup = null, dismissedProxyBannerKey = '', proxyBannerKey = '', proxyBannerMode = 'prompt', proxyBannerMessage = '';
    let macDirectLauncher = null, loadingMacDirectLauncher = null;
    let windowsDirectLauncher = null, loadingWindowsDirectLauncher = null;
    let updateNotice = null, loadingUpdateCheck = null, updateCheckSeq = 0, updateBannerCleanup = null, updateBannerKey = '', updateBannerInstallState = null, updateInstallPollTimer = null, updateCheckStartupTimer = null, updateCheckPeriodicTimer = null, autoInstalledVersion = '', updateInstallAttemptId = 0, dismissedInstallingUpdateAttemptId = 0;
    let subagentList = [], subagentStats = new Map(), subagentFetchedSig = new Map(), subagentBatchTimer = null, loadingSubagents = null;
    let externalWorkersSnapshot = null, externalWorkersInFlight = null;
    let officeEpoch = 0, officeLoadPromise = null, officeSyncTimer = null, officeSyncFollowupTimer = null;
    let localHtmlController = null, localHtmlToolbarId = 0;
    const localHtmlToolbars = new Map();
    const OFFICE_EXT_RE = /\.(xlsx|csv|tsv|docx)(?:$|[?#])/i;
    const isOfficeFileUri = uri => typeof uri === 'string' && uri.startsWith('file://') && OFFICE_EXT_RE.test(uri);
    const officeKindForUri = uri => /\.docx(?:$|[?#])/i.test(String(uri || '')) ? 'word' : 'excel';
    const isOfficeSshWindow = () => Boolean(
      globalThis.sshRemote?.kind === 'ssh' ||
      /(?:^|\s)(?:\(SSH:\s*[^)]+\)|\[SSH:\s*[^\]]+\])\s*$/i.test(String(document?.title || ''))
    );
    function disposeOfficePreviewRuntime({ unloadGlobals = false } = {}) {
      officeEpoch += 1;
      officeLoadPromise = null;
      if (officeSyncTimer) { clearTimeout(officeSyncTimer); officeSyncTimer = null; }
      if (officeSyncFollowupTimer) { clearTimeout(officeSyncFollowupTimer); officeSyncFollowupTimer = null; }
      try { globalThis.__agyOfficePreview?.dispose?.(); } catch {}
      if (unloadGlobals) {
        delete globalThis.__agyOfficePreview;
        delete globalThis.__agyLoadOfficeVendor;
      }
    }
    const auxSubagentByConv = new Map();
    const externalWorkersByConv = new Map();
    let lastAuxConvId = '', auxConvSwitchSeq = 0;
    const rememberAuxSubagentForConv = (convId, entry) => {
      const cid = String(convId || '').trim();
      if (!cid) return;
      auxSubagentByConv.delete(cid);
      auxSubagentByConv.set(cid, entry);
      if (auxSubagentByConv.size > 48) auxSubagentByConv.delete(auxSubagentByConv.keys().next().value);
    };
    const filterWorkersForConv = (snap, convId) => {
      const cid = String(convId || '').trim();
      const rawActive = Array.isArray(snap?.active) ? snap.active : (Array.isArray(snap?.activeWorkers) ? snap.activeWorkers : []);
      const rawRecent = Array.isArray(snap?.recent) ? snap.recent : (Array.isArray(snap?.recentWorkers) ? snap.recentWorkers : []);
      if (!cid) {
        return {
          active: rawActive,
          recent: rawRecent,
          totalActiveCount: Number.isFinite(snap?.totalActiveCount) ? snap.totalActiveCount : rawActive.length,
          totalRecentCount: Number.isFinite(snap?.totalRecentCount) ? snap.totalRecentCount : rawRecent.length,
          updatedAt: Number(snap?.updatedAt) || Date.now()
        };
      }
      const matches = w => String(w?.parentConversationId || '').trim() === cid;
      return {
        active: rawActive.filter(matches),
        recent: rawRecent.filter(matches),
        totalActiveCount: Number.isFinite(snap?.totalActiveCount) ? snap.totalActiveCount : rawActive.length,
        totalRecentCount: Number.isFinite(snap?.totalRecentCount) ? snap.totalRecentCount : rawRecent.length,
        updatedAt: Number(snap?.updatedAt) || Date.now()
      };
    };
    const rememberExternalWorkersForConv = (convId, snap) => {
      const cid = String(convId || '').trim();
      if (!cid || !snap || typeof snap !== 'object') return;
      externalWorkersByConv.delete(cid);
      externalWorkersByConv.set(cid, filterWorkersForConv(snap, cid));
      if (externalWorkersByConv.size > 48) externalWorkersByConv.delete(externalWorkersByConv.keys().next().value);
    };
    const getExternalWorkersForConv = convId => {
      const cid = String(convId || '').trim();
      if (!cid) return externalWorkersSnapshot;
      if (externalWorkersByConv.has(cid)) return externalWorkersByConv.get(cid);
      if (externalWorkersSnapshot) return filterWorkersForConv(externalWorkersSnapshot, cid);
      return null;
    };
    const fetchExternalWorkers = async opts => {
      const forceCodexCatalog = Boolean(opts?.forceCodexCatalog);
      if (!forceCodexCatalog && externalWorkersInFlight) return externalWorkersInFlight;
      const pending = request('external.workers.list', { forceCodexCatalog }, 15000)
        .then(res => {
          if (res?.ok && !disposed) {
            externalWorkersSnapshot = res;
            emit();
          }
          return res;
        })
        .finally(() => {
          if (externalWorkersInFlight === pending) externalWorkersInFlight = null;
        });
      if (!forceCodexCatalog) externalWorkersInFlight = pending;
      return pending;
    };
    const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
    const useRevision = () => R.useSyncExternalStore ? R.useSyncExternalStore(subscribe, () => revision) : revision;
    const emit = () => { revision++; for (const listener of listeners) listener(); };
    const adoptFxRate = (next, { triggerUpdate = false, rates } = {}) => {
      let changed = false;
      if (rates && typeof rates === 'object') {
        for (const cur of fxCurrencyCodes) {
          const val = rates[cur];
          if (validFxRate(val, cur) && Math.abs(val - liveFxRates[cur]) > 1e-6) {
            liveFxRates[cur] = val;
            changed = true;
          }
        }
      }
      if (validFxRate(next, 'CNY') && !(rates && validFxRate(rates.CNY, 'CNY')) && Math.abs(next - liveFxRates.CNY) > 1e-6) {
        liveFxRates.CNY = next;
        changed = true;
      }
      if (!changed) return false;
      globalThis.__agyFxRate = liveFxRates.CNY;
      globalThis.__agyFxRates = { ...liveFxRates };
      if (triggerUpdate && !disposed) {
        if (activeCurrencyCode() !== 'USD') {
          if (isUserInteracting()) pendingDeferredMount = true;
          else mount();
        }
        emit();
      }
      return true;
    };
    globalThis.__agyPowertoolsSetFxRate = (rate, rates) => { adoptFxRate(rate, { triggerUpdate: true, rates }); };
    let customFontKey = '', customFontError = null, fontSaveError = null, fontSyncSequence = 0;
    let installedFontFamilies = null, customFontAccessError = null;
    const validFontName = name => typeof name === 'string' && name.length <= 128 && !/[;{}\\<>\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(name);
    const fontError = (code, name = '') => Object.assign(new Error(code), { fontCode: code, fontName: name });
    const describeFontError = error => {
      if (!error) return '';
      if (error.fontCode === 'format') return uiText('字体名称格式无效', 'Invalid font family name');
      if (error.fontCode === 'canvas') return uiText('无法检测本地字体：Canvas 2D 不可用', 'Cannot detect local fonts: Canvas 2D unavailable');
      if (error.fontCode === 'missing') {
        const message = uiText(`未检测到本地字体「${error.fontName}」，请重新选择已安装字体`, `Local font "${error.fontName}" was not detected. Check its installation and family name.`);
        return error.cause ? `${message} (${describeFontError(error.cause)})` : message;
      }
      return error?.message || String(error);
    };
    let fontCatalog = new Map();
    const fontInfo = family => fontCatalog.get(family) || globalThis.__agyFontTools?.alias(family) || {};
    async function resolveFontNames(entries, catalog) {
      for (let i = 0; i < entries.length; i += 6) {
        await new Promise(done => setTimeout(done, 0));
        if (disposed || catalog !== fontCatalog) return;
        const updates = await Promise.all(entries.slice(i,i+6).map(async entry => {
          try {
            const names = await globalThis.__agyFontTools.localizedNames(entry.face);
            Object.assign(entry, names);
            return Object.keys(names).length > 0;
          } catch { return false; }
        }));
        if (!disposed && catalog === fontCatalog && updates.some(Boolean)) emit();
      }
    }
    function queueFontNames() {
      const entries = [...fontCatalog.values()].filter(entry => !entry.cn && !entry.queued && typeof entry.face.blob === 'function');
      for (const entry of entries) entry.queued = true;
      if (entries.length) void resolveFontNames(entries, fontCatalog);
    }
    const loadLocalFonts = async ({ reuse = false, localize = false } = {}) => {
      if (reuse && installedFontFamilies && fontCatalog.size) {
        if (localize) queueFontNames();
        return [...fontCatalog.keys()];
      }
      if (typeof globalThis.queryLocalFonts !== 'function') throw new Error(uiText('此客户端不支持读取已安装字体列表', 'This client cannot list installed fonts.'));
      const faces = await globalThis.queryLocalFonts();
      const entries = globalThis.__agyFontTools.catalog(faces, validFontName);
      fontCatalog = new Map(entries.map(entry => [entry.family,entry]));
      const families = entries.map(entry => entry.family);
      installedFontFamilies = null;
      if (localize) queueFontNames();
      if (!families.length) throw new Error(uiText('未读取到已安装字体', 'No installed fonts were returned.'));
      installedFontFamilies = new Set(families.map(name => name.toLowerCase()));
      if (customFontAccessError) { customFontAccessError = null; emit(); }
      return families;
    };
    const checkCustomFont = async value => {
      if (!validFontName(value)) throw fontError('format');
      const name = value.trim();
      if (!name) return { name, accessError: null };
      // 已授权且页面可见时用系统字体族核验；接口或权限异常不阻断独立的字形检测，原始原因保留在字体行。
      let accessError = null;
      const isVisible = typeof document?.visibilityState !== 'string' || document.visibilityState !== 'hidden';
      if (!installedFontFamilies && isVisible && typeof globalThis.queryLocalFonts === 'function' && typeof globalThis.navigator?.permissions?.query === 'function') {
        try {
          const permission = await navigator.permissions.query({ name: 'local-fonts' });
          if (permission.state === 'granted') await loadLocalFonts({ localize: true });
        } catch (error) { accessError = error; }
      }
      if (installedFontFamilies) {
        if (!installedFontFamilies.has(name.toLowerCase())) throw fontError('missing', name);
        return { name, accessError: null };
      }
      const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
      if (!context) throw fontError('canvas');
      const sample = 'Maple 中文字体 0123456789 ilMW@#';
      const available = ['monospace', 'serif', 'sans-serif'].some(base => {
        context.font = `64px ${base}`;
        const width = context.measureText(sample).width;
        context.font = `64px ${JSON.stringify(name)}, ${base}`;
        return context.measureText(sample).width !== width;
      });
      if (!available) throw Object.assign(fontError('missing', name), { cause: accessError });
      return { name, accessError };
    };
    const syncCustomFont = async () => {
      const key = JSON.stringify([options.enabled, options.customFont, options.customFontWeight, options.language]);
      if (key === customFontKey) return;
      customFontKey = key;
      const sequence = ++fontSyncSequence;
      const weight = options.enabled && options.customFontWeight;
      if (weight) document.documentElement.style?.setProperty('--agy-custom-weight', String(weight));
      else document.documentElement.style?.removeProperty?.('--agy-custom-weight');
      document.documentElement.toggleAttribute('data-agy-custom-weight', Boolean(weight));
      if (!options.enabled || !options.customFont) {
        customFontError = null; customFontAccessError = null;
        document.documentElement.removeAttribute('data-agy-custom-font');
        document.documentElement.style?.removeProperty?.('--agy-custom-font');
        return;
      }
      let name = '', accessError = null, error = null;
      try { ({ name, accessError } = await checkCustomFont(options.customFont)); }
      catch (cause) { error = cause; }
      if (disposed || sequence !== fontSyncSequence) return;
      customFontError = error; customFontAccessError = accessError;
      if (error || !name) {
        document.documentElement.removeAttribute('data-agy-custom-font');
        document.documentElement.style?.removeProperty?.('--agy-custom-font');
      } else {
        document.documentElement.style.setProperty('--agy-custom-font', JSON.stringify(name));
        document.documentElement.toggleAttribute('data-agy-custom-font', true);
      }
      emit();
    };
    let renderError='';
    const Boundary=R.Component?class extends R.Component{
      constructor(props){super(props);this.state={failed:false};}
      static getDerivedStateFromError(){return{failed:true};}
      componentDidCatch(error){renderError=error.message;}
      render(){return this.state.failed?(this.props.page?h('div',{role:'alert',className:'p-6 text-muted-foreground'},uiText('Powertools 需要更新','Powertools needs an update')):null):this.props.children;}
    }:null;
    const signalController = new AbortController();
    const autoAllowLog = [];
    let autoAllowController = null;
    let conversationCollapseController = null;
    if (typeof installSshCommandPaste === 'function') installSshCommandPaste(document, { enabled: () => options.enabled && options.sshCommandPaste, text: uiText, signal: signalController.signal });
    if (typeof installSidebarFolderDrop === 'function') {
      installSidebarFolderDrop(document, {
        enabled: () => options.enabled && options.sidebarFolderDrop,
        isSupported: () => !isRemoteSshWindow() && typeof globalThis.electronNative?.getPathForFile === 'function',
        pinProject: () => Boolean(options.sidebarFolderDropPin),
        getPathForFile: file => globalThis.electronNative?.getPathForFile?.(file) || file?.path || '',
        text: uiText,
        createProjects: (entries, opts) => adapter.createProjectsFromDroppedEntries(entries, opts),
        highlightProjects: (targets, opts) => typeof highlightProjectInSidebar === 'function'
          ? highlightProjectInSidebar(document, targets, { ...opts, fiberOf: adapter.fiber, signal: signalController.signal })
          : null,
        notify: payload => notify?.(payload),
        signal: signalController.signal
      });
    }
    if (typeof installComposerOversizedDrop === 'function') {
      installComposerOversizedDrop(document, {
        enabled: () => options.enabled,
        isSupported: () => !isRemoteSshWindow(),
        getPathForFile: file => globalThis.electronNative?.getPathForFile?.(file) || file?.path || '',
        canInsertReference: sourceEl => typeof adapter.attachFileToComposer === 'function'
          && (typeof adapter.canAttachMention !== 'function' || adapter.canAttachMention(sourceEl)),
        insertReferences: (entries, sourceEl) => Promise.all(entries.map(entry =>
          adapter.attachFileToComposer?.({
            mode: 'mention',
            kind: 'file',
            uri: entry.uri,
            path: entry.path,
            name: entry.name,
            size: entry.size,
            oversized: true
          }, sourceEl)
        )),
        forwardNormalFiles: (files, sourceEl) => adapter.attachFilesToComposer?.(files, sourceEl) ?? { ok: false, count: 0 },
        text: uiText,
        notify: payload => notify?.(payload),
        signal: signalController.signal
      });
    }
    const PASTE_COLLAPSE_MAX_BYTES = 1048576;
    const PASTE_FILE_MAX_BYTES = Number.isFinite(globalThis.__agyPasteFileMaxBytes) && globalThis.__agyPasteFileMaxBytes > 0
      ? globalThis.__agyPasteFileMaxBytes
      : 32 * 1024 * 1024;
    const PASTE_COLLAPSE_MAX_ATTACHMENTS = 5;
    const attachOversizedPaste = async (editable, blob) => {
      const title = uiText('无法自动引用粘贴文本', 'Could not attach pasted text');
      const manualSave = uiText('原文仍在剪贴板，请保存为文件后手动引用。', 'The text is still on your clipboard. Save it as a file and attach it manually.');
      const warn = message => notify?.({ title, message, tag: 'agy-pasted-text' });
      if (!blob || blob.size > PASTE_FILE_MAX_BYTES || isRemoteSshWindow() || !adapter.canAttachMention?.(editable)) {
        warn(manualSave);
        return;
      }
      const editor = adapter.findComposer(editable)?.editor;
      const route = location.pathname;
      const cascadeId = adapter.composerCascadeId?.(editable);
      let file;
      let failure;
      try {
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',', 2)[1]);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        file = await request('file.savePastedText', { base64 }, 30000);
        if (!disposed && options.enabled && options.pasteCollapse && editable.isConnected &&
            route === location.pathname && cascadeId === adapter.composerCascadeId?.(editable) &&
            editor === adapter.findComposer(editable)?.editor) {
          await adapter.attachFileToComposer(file, editable);
          return;
        }
      } catch (error) {
        failure = error?.message;
      }
      const message = file
        ? `${uiText('请手动引用已保存的文件。', 'Attach the saved file manually.')}\n${file.path}`
        : manualSave;
      warn(failure ? `${message}\n${failure}` : message);
    };
    const fallbackInsertPastedText = (editable, pasted, lexicalEditor) => {
      try { lexicalEditor?.focus?.(); } catch {}
      try { editable?.focus?.(); } catch {}
      let inserted = false;
      if (typeof document.execCommand === 'function') {
        try { inserted = Boolean(document.execCommand('insertText', false, pasted)); } catch { inserted = false; }
      }
      if (!inserted && typeof editable?.dispatchEvent === 'function') {
        const view = document.defaultView || (typeof window !== 'undefined' ? window : null);
        const InputEventCtor = view?.InputEvent || globalThis.InputEvent;
        let evt = null;
        if (typeof InputEventCtor === 'function') {
          try {
            evt = new InputEventCtor('beforeinput', { inputType: 'insertText', data: pasted, bubbles: true, cancelable: true });
          } catch { evt = null; }
        }
        if (!evt) {
          evt = { type: 'beforeinput', inputType: 'insertText', data: pasted, bubbles: true, cancelable: true };
        }
        try { editable.dispatchEvent(evt); } catch {}
      }
    };
    document.addEventListener('paste', event => {
      if (disposed || options.enabled === false || options.pasteCollapse !== true) return;
      if (!event || event.defaultPrevented) return;
      const editable = typeof findComposerPasteTarget === 'function' ? findComposerPasteTarget(event.target) : null;
      if (!editable) return;
      const clip = event.clipboardData;
      if (!clip) return;
      if (clip.files && clip.files.length > 0) return;
      if (clip.items && Array.from(clip.items).some(item => item?.kind === 'file')) return;
      const pasted = typeof clip.getData === 'function' ? String(clip.getData('text/plain') || '') : '';
      const rawThreshold = Number(options.pasteCollapseThreshold);
      const threshold = Number.isFinite(rawThreshold) ? Math.min(100000, Math.max(200, Math.round(rawThreshold))) : 2000;
      if (!pasted || pasted.length < threshold) return;
      const blob = typeof Blob === 'function' ? new Blob([pasted]) : null;
      const byteLen = blob?.size ?? (typeof TextEncoder === 'function' ? new TextEncoder().encode(pasted).length : pasted.length);
      if (byteLen > PASTE_COLLAPSE_MAX_BYTES) {
        event.preventDefault?.();
        event.stopImmediatePropagation?.();
        void attachOversizedPaste(editable, blob);
        return;
      }
      if (isRemoteSshWindow() || typeof File !== 'function') return;
      const targetComposer = typeof adapter.findComposer === 'function' ? adapter.findComposer(editable) : null;
      const box = targetComposer?.box || null;
      if (!box || typeof box.attachFiles !== 'function') return;
      const allowsPlainText = map => {
        if (!map || typeof map !== 'object') return true;
        if (typeof map.get === 'function') return map.get('text/plain') !== false;
        if (Object.hasOwn(map, 'text/plain')) return map['text/plain'] !== false;
        return true;
      };
      if (!allowsPlainText(box.supportedMimeTypes)) return;
      if (typeof adapter.composerSupportsTextAttach === 'function' && !adapter.composerSupportsTextAttach(editable)) return;
      const existingRaw = typeof box.getMediaAttachments === 'function'
        ? box.getMediaAttachments()
        : (typeof adapter.composerAttachments === 'function' ? adapter.composerAttachments(editable) : []);
      const existing = Array.isArray(existingRaw) ? existingRaw : [];
      if (existing.length >= PASTE_COLLAPSE_MAX_ATTACHMENTS) return;
      const taken = new Set(existing.map(m => String(m?.description || m?.name || m?.fileName || '').trim().toLowerCase()).filter(Boolean));
      let seq = 1;
      while (taken.has(`pasted-${seq}.txt`)) seq++;
      const file = new File([pasted], `pasted-${seq}.txt`, { type: 'text/plain' });
      event.preventDefault?.();
      event.stopImmediatePropagation?.();
      try {
        Promise.resolve(box.attachFiles([file])).catch(() => {
          fallbackInsertPastedText(editable, pasted, targetComposer?.editor);
        });
      } catch {
        fallbackInsertPastedText(editable, pasted, targetComposer?.editor);
      }
    }, { capture: true, signal: signalController.signal });
    const densityStyle = document.createElement('style');
    densityStyle.dataset.agyDensityStyle = '';
    densityStyle.textContent = `
      [data-agy-powertools-root="local-html"]{position:relative;display:inline-flex;flex:none;align-items:center;margin-inline-start:4px}
      [data-testid="agy-open-local-html-btn"]{min-height:24px;padding-inline:7px;border:1px solid var(--border);border-radius:6px;background:transparent;color:var(--muted-foreground);font:inherit;font-size:11px;cursor:pointer}
      @media(hover:hover){[data-testid="agy-open-local-html-btn"]:hover{background:var(--secondary);color:var(--foreground)}}
      .agy-local-html-path{position:fixed;inset:var(--agy-html-path-top) var(--agy-html-path-right) auto auto;margin:0;width:min(300px,calc(100vw - 8px));padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--popover,var(--background));color:var(--foreground);z-index:9999}
      .agy-local-html-path:not([hidden]){display:grid;gap:8px}
      .agy-local-html-path label{display:grid;gap:4px}
      .agy-local-html-path input,.agy-local-html-path button{min-height:26px;padding:4px 8px;border:1px solid var(--border);border-radius:6px;background:var(--secondary);color:inherit}
      .agy-local-html-path [role="status"]:empty{display:none}
      [data-agy-sidebar-title-prefix]::before{content:attr(data-agy-sidebar-title-prefix);color:var(--muted-foreground);opacity:.78;font-weight:var(--agy-fw-normal,400);font-variant-numeric:tabular-nums;margin-right:6px}
      html[data-agy-custom-weight]{--agy-fw-light:max(100,calc(var(--agy-custom-weight) - 100));--agy-fw-normal:var(--agy-custom-weight);--agy-fw-medium:min(900,calc(var(--agy-custom-weight) + 100));--agy-fw-semibold:min(900,calc(var(--agy-custom-weight) + 200));--agy-fw-bold:min(900,max(700,calc(var(--agy-custom-weight) + 250)))}
      html[data-agy-custom-weight] body{--font-weight-light:var(--agy-fw-light)!important;--font-weight-normal:var(--agy-fw-normal)!important;--font-weight-medium:var(--agy-fw-medium)!important;--font-weight-semibold:var(--agy-fw-semibold)!important;--font-weight-bold:var(--agy-fw-bold)!important}
      html[data-agy-custom-weight] :where(body,.font-normal){font-weight:var(--agy-fw-normal)}
      html[data-agy-custom-weight] :where(.font-light){font-weight:var(--agy-fw-light)}
      html[data-agy-custom-weight] :where(.font-medium){font-weight:var(--agy-fw-medium)}
      html[data-agy-custom-weight] :where(.font-semibold){font-weight:var(--agy-fw-semibold)}
      html[data-agy-custom-weight] :where(b,strong,.font-bold,h1,h2,h3,h4,h5,h6){font-weight:var(--agy-fw-bold)}
      html[data-agy-custom-font] body{--font-sans:var(--agy-custom-font),system-ui,-apple-system,sans-serif!important;--font-mono:var(--agy-custom-font),ui-monospace,monospace!important;--editor-font-family:var(--font-mono)!important;--vscode-editor-font-family:var(--font-mono)!important;font-family:var(--font-sans)!important;font-variation-settings:normal!important}
      html[data-agy-custom-font] :is(.font-sans,button,input,textarea,select,[contenteditable=true]):not(.xterm,.xterm *,.google-symbols,.google-symbols *,.codicon,.codicon *,[class*="material-symbols"],[class*="material-symbols"] *){font-family:var(--font-sans)!important;font-variation-settings:normal!important}
      html[data-agy-custom-font] :is(pre,code,kbd,samp,.font-mono,.code-block):not(.xterm,.xterm *,.google-symbols,.google-symbols *,.codicon,.codicon *,[class*="material-symbols"],[class*="material-symbols"] *){font-family:var(--font-mono)!important;font-variation-settings:normal!important}

      html[data-agy-keep-outline] [data-testid="overview-panel-host"][style*="--overview-panel-reserve: 336px"],
      html[data-agy-keep-outline] [data-testid="overview-panel-host"][style*="--overview-panel-reserve:336px"],
      html[data-agy-keep-outline][data-agy-pin-overview] [data-testid="overview-panel-host"][style*="--overview-panel-reserve"]:not([style*="--overview-panel-reserve: 0"]):not([style*="--overview-panel-reserve:0"]){--conversation-nav-reserve:3.5rem}
      @media (max-width: 1120px){
        html[data-agy-pin-overview] [data-testid="overview-panel-host"][style*="--overview-panel-reserve"]:not([style*="--overview-panel-reserve: 0"]):not([style*="--overview-panel-reserve:0"]){--overview-panel-reserve:clamp(220px,28vw,320px)!important}
        html[data-agy-pin-overview] [data-testid="overview-panel-host-sibling"]{width:clamp(220px,28vw,320px)!important;max-width:clamp(220px,28vw,320px)!important}
      }
      [data-agy-ov-flex]{min-height:0!important}
      [data-agy-ov-native-scroll]{flex:1 1 auto;min-height:0!important;overscroll-behavior:contain}
      [data-agy-ov-scroll]{flex:1 1 auto;min-height:0!important;overflow-y:auto!important;overscroll-behavior:contain}
      [data-agy-ov-floating]{max-block-size:calc(100vh - var(--pt-ov-top,72px) - 16px)}
      [data-agy-ov-toolbar]{position:sticky;top:0;z-index:2;background:inherit;flex-shrink:0}
      .agy-overview-pin-btn{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;margin-right:2px;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground);opacity:.55;cursor:pointer;transition:background-color 140ms ease,color 140ms ease,opacity 140ms ease;outline:none}
      .agy-overview-pin-btn:hover{background:color-mix(in srgb,var(--foreground) 8%,transparent);color:var(--foreground)!important;opacity:1!important}
      .agy-overview-pin-btn:focus-visible{box-shadow:0 0 0 1.5px var(--border);opacity:1!important}
      .agy-overview-pin-btn[aria-pressed="true"]{color:var(--foreground);background:transparent;opacity:.85}
      .agy-overview-pin-btn[aria-pressed="true"]:hover{background:color-mix(in srgb,var(--foreground) 8%,transparent);color:var(--foreground)!important;opacity:1!important}
      .agy-overview-pin-btn svg{width:13px;height:13px;display:block;flex-shrink:0;transition:transform 140ms ease}
      @media(prefers-reduced-motion:reduce){.agy-overview-pin-btn,.agy-overview-pin-btn svg{transition:none}}
      [data-testid="agy-composer-quota-popover"]{width:268px!important}
      html[data-agy-account-switcher] [data-testid="settings-button"]{display:none!important}
      html[data-agy-user-bubble] [data-testid="user-input-step"] .agy-user-bubble-frame{background:color-mix(in srgb,var(--agy-bubble-tint,var(--primary)) var(--agy-bubble-border,36%),var(--border))!important}
      html[data-agy-user-bubble] [data-testid="user-input-step"] [data-testid="user-message-bubble"]{background:color-mix(in srgb,var(--agy-bubble-tint,var(--primary)) var(--agy-bubble-bg,20%),var(--card))!important}
      html[data-agy-user-bubble][data-agy-bubble-fg] [data-testid="user-input-step"] [data-testid="user-message-bubble"]{color:var(--agy-bubble-fg)!important}
      html[data-agy-user-bubble][data-agy-bubble-fg] [data-testid="user-input-step"] [data-testid="user-message-bubble"] :is(p,div,li,a):not([data-lexical-decorator]){color:inherit!important}
      html[data-agy-compact] [data-testid="agent-response"]{line-height:1.4}
      html[data-agy-compact] [data-testid="agent-response"] :is([data-markdown-root],p,li,pre,code,button,.text-base){line-height:1.4}
      html[data-agy-compact] [data-testid="agent-response"] :is(.text-sm,.text-compact){line-height:1.4}
      html[data-agy-compact] [data-testid="agent-response"] :is([data-testid="worked-for-collapsible"],[data-testid="agy-completion-tools-toggle"],[data-testid="tool-group-collapsible"],div.group.min-h-8){min-height:24px;padding-block:2px}
      html[data-agy-compact] [data-testid="agent-response"] [data-testid="cascade-system-message-toolbar"]{gap:4px}
      html[data-agy-compact] [data-testid="cascade-system-message-toolbar"]{line-height:1.4;gap:4px}
      html[data-agy-compact] [data-testid="cascade-system-message-toolbar"] :is([data-markdown-root],p,pre,code,button,.text-base){line-height:1.4}
      html[data-agy-compact] [data-testid="cascade-system-message-toolbar"] :is(p,ul,ol){margin-block:.35em}
      html[data-agy-compact] [data-testid="user-input-step"],html[data-agy-compact] [data-testid="user-input-step"] .text-base{line-height:1.4}
      /* Native markdown is a flex column. Keep one source of block spacing,
         including the host's important heading and divider margins. */
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root]{line-height:1.4;gap:0}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] :is(p,ul,ol,blockquote){margin-block:0}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] > :not(style) + :not(style){margin-block-start:8px}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] :is(h1,h2,h3,h4,h5,h6){line-height:1.4}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] li{margin-block:2px}
      html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] :is(li,blockquote) > :not(style) + :not(style){margin-block-start:6px}
      /* Important native utilities live in a cascade layer. An earlier host
         layer is required to override them, regardless of specificity. */
      @layer theme {
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] :is(h1,h2,h3,h4,h5,h6){margin-block:12px 0!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] blockquote > :first-child{margin-block-start:0!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] hr{margin-block:12px!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] hr + :not(style){margin-block-start:0!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] > :first-child,html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] > style + :not(style){margin-block-start:0!important}
        html[data-agy-compact] [data-testid="agent-response"] [data-markdown-root] > :last-child{margin-block-end:0!important}
      }
      html[data-agy-compact] [data-testid="user-input-step"]{padding-top:.75rem}
      html[data-agy-compact] [data-agy-powertools-root="completion"]{margin-block:.125rem}
      [data-agy-powertools-root="compact-turn-meta"]{display:flex;flex:0 0 auto;align-self:stretch;justify-content:flex-end;margin-block:2px 4px;text-align:right}
      [data-testid="user-input-step"][data-agy-editing-target]{align-items:stretch!important}
      [data-testid="user-input-step"][data-agy-editing-target] > :not([data-agy-editor-slot]){display:none!important}
      [data-agy-editor-slot]{width:100%}
      @keyframes agy-soft-in{from{opacity:0}to{opacity:1}}
      .agy-quota-halo-root{position:absolute;inset:0;pointer-events:none;z-index:2;border-radius:inherit}
      .agy-quota-halo-svg{position:absolute;inset:-5px;width:calc(100% + 10px);height:calc(100% + 10px);pointer-events:none;overflow:visible;transition:opacity 320ms cubic-bezier(.22,1,.36,1)}
      .agy-quota-halo-svg[data-dimmed=true]{opacity:0}
      .agy-quota-halo-track{stroke:color-mix(in srgb,var(--foreground,#888) 12%,transparent);transition:opacity 260ms ease}
      .dark .agy-quota-halo-track{stroke:color-mix(in srgb,var(--foreground,#888) 14%,transparent)}
      .agy-quota-halo-glow{opacity:.22;filter:blur(2.8px);transition:stroke-dasharray 460ms cubic-bezier(.22,1,.36,1),stroke-dashoffset 460ms cubic-bezier(.22,1,.36,1),opacity 260ms ease}
      .dark .agy-quota-halo-glow{opacity:.4}
      .agy-quota-halo-stroke{opacity:.82;transition:stroke-dasharray 460ms cubic-bezier(.22,1,.36,1),stroke-dashoffset 460ms cubic-bezier(.22,1,.36,1),opacity 260ms ease}
      .dark .agy-quota-halo-stroke{opacity:.92}
      .agy-quota-halo-svg[data-halo-tone=monochrome] .agy-quota-halo-glow{opacity:.32}
      .dark .agy-quota-halo-svg[data-halo-tone=monochrome] .agy-quota-halo-glow{opacity:.46}
      .agy-quota-halo-svg[data-halo-tone=monochrome] .agy-quota-halo-stroke{opacity:.92}
      .dark .agy-quota-halo-svg[data-halo-tone=monochrome] .agy-quota-halo-stroke{opacity:1}
      .agy-beam-canvas{position:absolute;inset:-6px;width:calc(100% + 12px);height:calc(100% + 12px);pointer-events:none;display:block;z-index:3}
      .agy-beam-fallback-svg{position:absolute;inset:-5px;width:calc(100% + 10px);height:calc(100% + 10px);pointer-events:none;overflow:visible;z-index:3;opacity:0;transition:opacity 420ms ease}
      .agy-beam-fallback-svg[data-active=true]{opacity:1}
      @keyframes agy-beam-dash{from{stroke-dashoffset:0}to{stroke-dashoffset:-100}}
      .agy-beam-fallback-arc{animation:agy-beam-dash calc(2.8s / var(--agy-beam-speed,1)) linear infinite}
      .agy-beam-fallback-svg:not([data-active=true]) .agy-beam-fallback-arc{animation-play-state:paused}
      [data-agy-powertools-root="ring"],[data-agy-powertools-root="progress"],[data-agy-powertools-root="overview-quota"]{animation:agy-soft-in 140ms ease-out both}
      @media(prefers-reduced-motion:reduce){[data-agy-powertools-root="ring"],[data-agy-powertools-root="progress"],[data-agy-powertools-root="overview-quota"]{animation:none}.agy-quota-halo-svg,.agy-quota-halo-track,.agy-quota-halo-glow,.agy-quota-halo-stroke{transition:none}}
      .agy-composer-footer:has([data-agy-powertools-root="ring"],[data-agy-powertools-root="subagent-composer"]) > :first-child{overflow:hidden}
      @container input-footer (max-width: 500px){
        [data-testid="agy-speed-stats-trigger"],[data-testid="agy-subagent-speed-stats-trigger"],[data-testid="agy-composer-quota-trigger"]{width:28px;min-width:28px;padding-inline:0;gap:0;justify-content:center}
        [data-testid="agy-speed-stats-trigger"] .agy-composer-label,[data-testid="agy-subagent-speed-stats-trigger"] .agy-composer-label,[data-testid="agy-composer-quota-trigger"] .agy-composer-label{display:none}
      }
      @container input-footer (max-width: 400px){
        [data-testid="agy-context-ring-trigger"],[data-testid="agy-subagent-context-ring-trigger"]{width:28px;min-width:28px;padding-inline:0;gap:0;justify-content:center}
        [data-testid="agy-context-ring-trigger"] .agy-composer-label,[data-testid="agy-subagent-context-ring-trigger"] .agy-composer-label{display:none}
      }
      @container input-footer (max-width: 300px){
        [data-testid="agy-subagent-model-chip"]{display:none}
      }
      @container input-footer (max-width: 240px){
        [data-testid="agy-speed-stats-trigger"],[data-testid="agy-subagent-speed-stats-trigger"],[data-testid="agy-composer-quota-trigger"]{display:none}
      }
      [data-agy-subagent-expand-proxied="true"] [data-testid="subagent-node-detail"] [data-testid="subagent-expand"]{display:none!important}
      .agy-subagent-expand-proxy svg{transition:transform 140ms ease}
      .agy-ctx-seg{transition:opacity 140ms ease,filter 140ms ease;cursor:pointer}
      .agy-ctx-seg[data-active="true"]{filter:brightness(1.14)}
      .agy-ctx-seg[data-dimmed="true"]{opacity:.32}
      .agy-ctx-row{border-radius:6px;padding:4px 6px;margin-inline:-6px;transition:background-color 120ms ease,opacity 140ms ease;cursor:default}
      .agy-ctx-row:hover,.agy-ctx-row[data-active="true"]{background:color-mix(in srgb,var(--foreground) 6%,transparent)}
      .agy-ctx-row[data-dimmed="true"]{opacity:.46}
      .agy-step-cache-bar{display:flex;height:6px;gap:2px;border-radius:9999px;overflow:hidden;background:var(--secondary);margin-bottom:6px}
      [data-testid="aux-pane-split"][data-agy-ext-aux-open="split"]{display:flex!important;min-width:0;overflow:hidden}
      [data-testid="aux-pane-split"][data-agy-ext-aux-open="split"] > :first-child{flex:1 1 0%!important;min-width:0!important;width:auto!important;max-width:none!important}
      [data-testid="aux-pane-split"][data-agy-ext-aux-open="overlay-aux"]{position:relative}
      [data-agy-ext-aux-body="1"]{position:relative!important}
      [data-agy-powertools-root="ext-aux-pane"]{position:relative;display:flex;flex-direction:column;height:100%;min-width:0;max-width:calc(100vw - 300px);box-sizing:border-box;border-left:1px solid var(--border);background:var(--background);z-index:25;overflow:hidden}
      [data-agy-powertools-root="ext-aux-pane"][data-aux-mode="native-tab"]{position:absolute!important;inset:0!important;width:auto!important;max-width:none!important;height:auto!important;flex:none!important;border-left:0!important;z-index:15!important;background:var(--background);overflow:hidden}
      [data-agy-powertools-root="ext-aux-pane"][data-aux-mode="overlay-aux"]{position:absolute;top:0;right:0;bottom:0;flex:none}
      [data-agy-powertools-root="ext-aux-pane"][data-aux-mode="fallback"]{position:fixed;top:36px;right:0;bottom:0;flex:none;box-shadow:-4px 0 20px rgba(0,0,0,.14)}
      [data-agy-powertools-root="ext-aux-tab"]{display:inline-flex;align-items:center;flex:none;max-width:220px;min-width:0}
      [data-agy-ext-tab-active="1"] > :not([data-agy-powertools-root="ext-aux-tab"]){opacity:.65}
      [data-agy-ext-tab-active="1"] > :not([data-agy-powertools-root="ext-aux-tab"]):hover{opacity:1}
      .agy-step-cache-seg{height:100%;transition:width 220ms ease}
      .agy-spark-card{margin:4px 8px 6px;padding:8px 10px 7px;border-radius:8px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 45%,transparent);display:flex;flex-direction:column;gap:5px}
      .agy-spark-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:11px;line-height:1.35;font-variant-numeric:tabular-nums;min-height:15px}
      .agy-spark-title{color:var(--muted-foreground);white-space:nowrap;flex-shrink:0}
      .agy-spark-val{color:var(--foreground);font-weight:var(--agy-fw-semibold,600);white-space:nowrap;flex-shrink:0}
      .agy-spark-speed-val{color:var(--primary);font-weight:var(--agy-fw-semibold,600);white-space:nowrap;flex-shrink:0}
      .agy-spark-cache-val{color:var(--success);font-weight:var(--agy-fw-semibold,600);white-space:nowrap;flex-shrink:0}
      .agy-spark-meta{color:var(--muted-foreground);flex:1 1 auto;min-width:0;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .agy-spark-legend{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:3px 8px;font-size:10px;line-height:1.2;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
      .agy-spark-legend-item{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
      .agy-spark-legend-swatch{width:8px;height:2.5px;border-radius:9999px;flex-shrink:0}
      @media(prefers-reduced-motion:reduce){.agy-subagent-expand-proxy svg,.agy-ctx-seg,.agy-ctx-row,.agy-step-cache-seg{transition:none}}
      .pt-tip-pop{position:fixed;top:0;left:0;z-index:99999;width:max-content;max-width:min(360px,calc(100vw - 20px));max-height:min(240px,calc(100vh - 20px));padding:7px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--foreground) 10%,var(--border));background:var(--card);color:var(--foreground);font-size:12px;line-height:1.45;font-weight:var(--agy-fw-normal,400);white-space:pre-line;overflow:hidden;overflow-wrap:anywhere;word-break:break-word;pointer-events:none;visibility:hidden;opacity:0;transform:translate3d(0,2px,0) scale(.985);transition:opacity 110ms ease,transform 110ms cubic-bezier(.16,1,.3,1);box-shadow:0 8px 22px rgba(0,0,0,.12),0 2px 6px rgba(0,0,0,.06)}
      .dark .pt-tip-pop{background:color-mix(in srgb,var(--card) 92%,var(--background));border-color:color-mix(in srgb,var(--foreground) 14%,var(--border));box-shadow:0 12px 30px rgba(0,0,0,.42),0 2px 8px rgba(0,0,0,.22)}
      .pt-tip-pop[data-open=true]{visibility:visible;opacity:1;transform:translate3d(0,0,0) scale(1)}
      .pt-tip-pop[data-mono=true]{font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11px;line-height:1.45}
      .pt-tip-pop-body{display:-webkit-box;-webkit-line-clamp:10;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
      @media(prefers-reduced-motion:reduce){.pt-tip-pop{transition:none}}
      @keyframes agy-project-drop-highlight{0%{background:color-mix(in srgb,var(--primary,#3b82f6) 28%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--primary,#3b82f6) 85%,transparent),0 0 0 3px color-mix(in srgb,var(--primary,#3b82f6) 22%,transparent)}22%{background:color-mix(in srgb,var(--primary,#3b82f6) 14%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--primary,#3b82f6) 55%,transparent),0 0 0 1px color-mix(in srgb,var(--primary,#3b82f6) 10%,transparent)}45%{background:color-mix(in srgb,var(--primary,#3b82f6) 26%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--primary,#3b82f6) 85%,transparent),0 0 0 3px color-mix(in srgb,var(--primary,#3b82f6) 20%,transparent)}75%{background:color-mix(in srgb,var(--primary,#3b82f6) 14%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--primary,#3b82f6) 45%,transparent),0 0 0 0 transparent}100%{background:transparent;box-shadow:inset 0 0 0 1.5px transparent,0 0 0 0 transparent}}
      [data-agy-project-highlight="true"]{border-radius:8px;animation:agy-project-drop-highlight 2.4s cubic-bezier(.22,1,.36,1) both!important}
      @media(prefers-reduced-motion:reduce){[data-agy-project-highlight="true"]{animation:none!important;background:color-mix(in srgb,var(--primary,#3b82f6) 20%,transparent)!important;box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--primary,#3b82f6) 75%,transparent)!important}}
    `;
    document.head.append(densityStyle);
    const CUSTOM_CSS_STYLE_ID = 'agy-powertools-custom-css';
    let customCssStyle = null;
    let liveCustomCss = typeof globalThis.__agyCustomCss === 'string' ? globalThis.__agyCustomCss : '';
    let liveCustomCssTheme = typeof globalThis.__agyCustomCssTheme === 'string' && globalThis.__agyCustomCssTheme
      ? globalThis.__agyCustomCssTheme
      : (typeof options.customCssTheme === 'string' && options.customCssTheme ? options.customCssTheme : 'default');
    let customCssRevision = globalThis.__agyCustomCssRevision;
    const localCustomCssActive = () => Boolean(options.enabled && options.customCssEnabled === true);
    const localCustomCssTheme = () => (typeof options.customCssTheme === 'string' && options.customCssTheme ? options.customCssTheme : 'default');
    const syncCustomCss = () => {
      const existing = customCssStyle || (typeof document.getElementById === 'function' ? document.getElementById(CUSTOM_CSS_STYLE_ID) : null);
      const active = !disposed && (hostCustomCssActive ?? localCustomCssActive());
      const activeTheme = typeof hostCustomCssTheme === 'string' ? hostCustomCssTheme : localCustomCssTheme();
      const css = typeof liveCustomCss === 'string' ? liveCustomCss : '';
      liveCustomCssTheme = activeTheme;
      globalThis.__agyCustomCssAppliedRev = customCssRevision;
      globalThis.__agyCustomCssAppliedActive = active;
      globalThis.__agyCustomCssAppliedTheme = activeTheme;
      if (!active || !css) {
        existing?.remove?.();
        customCssStyle = null;
        return;
      }
      let style = existing;
      if (!style) {
        style = document.createElement('style');
        style.id = CUSTOM_CSS_STYLE_ID;
        if (style.dataset) style.dataset.agyCustomCss = '';
      }
      customCssStyle = style;
      if (style.textContent !== css) style.textContent = css;
      if (document.head && (style.parentNode !== document.head || style.nextSibling)) {
        document.head.append(style);
      }
    };
    const adoptCustomCssReply = (res, { updateSettingsTheme = false } = {}) => {
      if (!res || disposed) return res;
      const revOk = typeof res.revision !== 'number' || typeof customCssRevision !== 'number' || res.revision >= customCssRevision;
      if (!revOk) return res;
      if (typeof res.revision === 'number') globalThis.__agyCustomCssRevision = customCssRevision = res.revision;
      if (typeof res.active === 'boolean') {
        hostCustomCssActive = res.active;
        hostCustomCssActiveSeq += 1;
      }
      const nextTheme = typeof res.activeTheme === 'string' && res.activeTheme
        ? res.activeTheme
        : (typeof res.themeId === 'string' && res.themeId ? res.themeId : '');
      if (nextTheme && (updateSettingsTheme || nextTheme === localCustomCssTheme() || nextTheme === liveCustomCssTheme)) {
        if (updateSettingsTheme) {
          options = { ...options, customCssTheme: nextTheme };
          hostCustomCssTheme = nextTheme;
          hostCustomCssThemeSeq += 1;
        }
        liveCustomCssTheme = nextTheme;
        globalThis.__agyCustomCssTheme = nextTheme;
      }
      const isActiveThemeReply = res.isActiveTheme !== false && (!res.themeId || updateSettingsTheme || res.themeId === (nextTheme || localCustomCssTheme()));
      if (typeof res.css === 'string' && isActiveThemeReply) {
        liveCustomCss = res.css;
        globalThis.__agyCustomCss = liveCustomCss;
      }
      syncCustomCss();
      emit();
      return res;
    };
    globalThis.__agyApplyCustomCss = (css, enabled, rev, themeId) => {
      if (disposed) return;
      if (typeof rev === 'number' && typeof customCssRevision === 'number' && rev < customCssRevision) return;
      if (typeof enabled === 'boolean') {
        hostCustomCssActive = enabled;
        hostCustomCssActiveSeq += 1;
      }
      if (typeof themeId === 'string' && themeId) {
        hostCustomCssTheme = themeId;
        hostCustomCssThemeSeq += 1;
        liveCustomCssTheme = themeId;
        globalThis.__agyCustomCssTheme = themeId;
        options = { ...options, customCssTheme: themeId };
      }
      if (rev !== undefined) globalThis.__agyCustomCssRevision = customCssRevision = rev;
      liveCustomCss = typeof css === 'string' ? css : '';
      globalThis.__agyCustomCss = liveCustomCss;
      syncCustomCss();
      emit();
    };
    let restorePromotedNativeTitles = () => {};
    let prunePromotedNativeTitles = () => {};
    function installThemeTooltips(doc, signal) {
      if (!doc || typeof doc.addEventListener !== 'function') return;
      let pop = null, body = null, activeTarget = null, activeViaFocus = false, showTimer = 0, lastHideAt = 0, describedTarget = null, moveGuardAttached = false;
      const promotedNativeTitles = new Set();
      const TIP_ID = 'agy-pt-tip-pop';
      const prunePromoted = () => {
        for (const host of promotedNativeTitles) {
          if (!host || host.isConnected === false) promotedNativeTitles.delete(host);
        }
      };
      prunePromotedNativeTitles = prunePromoted;
      const restoreNativeTitle = host => {
        if (!host) return;
        try {
          const orig = host.getAttribute?.('data-agy-native-title');
          if (orig != null) host.setAttribute?.('title', orig);
          host.removeAttribute?.('data-agy-native-title');
          host.removeAttribute?.('data-pt-tip');
          host.removeAttribute?.('data-pt-tip-place');
        } catch {}
        promotedNativeTitles.delete(host);
      };
      const translateNativeTip = (origTip, el) => {
        if (!origTip) return '';
        if (options.enabled === false || options.language === 'en') return origTip;
        const lang = options.language || 'zh-CN';
        try {
          const hit = typeof globalThis.__agyI18n?.tAttr === 'function'
            ? globalThis.__agyI18n.tAttr(el, origTip, lang)
            : globalThis.__agyI18n?.t?.(origTip, lang);
          if (hit && hit !== origTip) return hit;
        } catch {}
        return origTip;
      };
      const promoteOverviewTitle = node => {
        if (!options.enabled) return null;
        prunePromoted();
        const el = node && typeof node.closest === 'function' ? node : node?.parentElement;
        if (!el || typeof el.closest !== 'function') return null;
        let candidate = null;
        try {
          candidate = el.closest('[data-testid="overview-panel"] [title], [data-testid="overview-panel-host-overlay"] [title]');
        } catch {
          candidate = null;
        }
        if (!candidate || candidate.closest?.('[data-agy-powertools-root],[data-agy-ext-root]')) return null;
        const origAttr = String(candidate.getAttribute?.('data-agy-original-title') || '').trim();
        const raw = origAttr || String(candidate.getAttribute?.('title') || '').trim();
        if (!raw) return null;
        candidate.setAttribute?.('data-agy-native-title', raw);
        candidate.removeAttribute?.('title');
        candidate.removeAttribute?.('data-agy-original-title');
        candidate.setAttribute?.('data-pt-tip', raw);
        if (!candidate.hasAttribute?.('data-pt-tip-place')) {
          candidate.setAttribute?.('data-pt-tip-place', 'left');
        }
        promotedNativeTitles.add(candidate);
        return candidate;
      };
      const removeStalePops = keep => {
        if (typeof doc.querySelectorAll !== 'function') return;
        try {
          for (const stale of [...doc.querySelectorAll(`#${TIP_ID}`)]) {
            if (stale && stale !== keep) stale.remove?.();
          }
        } catch {}
      };
      const ensurePop = () => {
        if (pop && pop.isConnected) {
          removeStalePops(pop);
          return pop;
        }
        removeStalePops(null);
        if (!doc.body || typeof doc.createElement !== 'function') return null;
        pop = doc.createElement('div');
        pop.id = TIP_ID;
        pop.className = 'pt-tip-pop';
        pop.setAttribute('role', 'tooltip');
        pop.setAttribute('aria-hidden', 'true');
        pop.dataset.open = 'false';
        body = doc.createElement('div');
        body.className = 'pt-tip-pop-body';
        pop.append(body);
        doc.body.append(pop);
        return pop;
      };
      const clearTimer = () => { if (showTimer) { clearTimeout(showTimer); showTimer = 0; } };
      const detachAria = () => {
        if (!describedTarget) return;
        try {
          if (describedTarget.getAttribute?.('aria-describedby') === TIP_ID) describedTarget.removeAttribute?.('aria-describedby');
        } catch {}
        describedTarget = null;
      };
      const isPointOutsideTarget = (target, x, y, tol = 2) => {
        if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return false;
        if (typeof target?.getBoundingClientRect !== 'function') return false;
        const rect = target.getBoundingClientRect();
        if (!rect) return false;
        if (!rect.width && !rect.height) return true;
        return x < rect.left - tol || x > rect.right + tol || y < rect.top - tol || y > rect.bottom + tol;
      };
      const onActivePointerMove = e => {
        if (!activeTarget) { detachMoveGuard(); return; }
        if (activeTarget.isConnected === false) { hide(true); return; }
        const x = e?.clientX;
        const y = e?.clientY;
        if (
          typeof x === 'number' && typeof y === 'number' &&
          Number.isFinite(x) && Number.isFinite(y) &&
          isPointOutsideTarget(activeTarget, x, y, 2) &&
          e?.target !== activeTarget &&
          !activeTarget.contains?.(e?.target) &&
          findHost(e?.target) !== activeTarget
        ) {
          hide(true);
        }
      };
      const attachMoveGuard = () => {
        if (moveGuardAttached || signal?.aborted) return;
        moveGuardAttached = true;
        doc.addEventListener('pointermove', onActivePointerMove, { capture: true, passive: true, signal });
      };
      const detachMoveGuard = () => {
        if (!moveGuardAttached) return;
        moveGuardAttached = false;
        doc.removeEventListener?.('pointermove', onActivePointerMove, { capture: true });
      };
      const hide = (recordWarm = true) => {
        clearTimer();
        detachMoveGuard();
        detachAria();
        const wasOpen = pop?.dataset?.open === 'true';
        if (wasOpen && recordWarm) lastHideAt = Date.now();
        if (pop) {
          pop.dataset.open = 'false';
          pop.setAttribute('aria-hidden', 'true');
        }
        activeTarget = null;
        activeViaFocus = false;
        prunePromoted();
      };
      const restoreAllPromotedNativeTitles = () => {
        if (activeTarget && promotedNativeTitles.has(activeTarget)) hide(false);
        for (const host of [...promotedNativeTitles]) {
          if (!host || host.isConnected === false) {
            promotedNativeTitles.delete(host);
            continue;
          }
          restoreNativeTitle(host);
        }
        promotedNativeTitles.clear();
      };
      restorePromotedNativeTitles = restoreAllPromotedNativeTitles;
      const position = target => {
        if (!pop || !target || typeof target.getBoundingClientRect !== 'function') return;
        const rect = target.getBoundingClientRect();
        if (!rect || (!rect.width && !rect.height)) return;
        const vw = Math.max(240, Number(globalThis.innerWidth) || doc.documentElement?.clientWidth || 1280);
        const vh = Math.max(180, Number(globalThis.innerHeight) || doc.documentElement?.clientHeight || 800);
        if (pop.style) { pop.style.left = '0px'; pop.style.top = '0px'; }
        const pr = typeof pop.getBoundingClientRect === 'function' ? pop.getBoundingClientRect() : null;
        const pw = Math.max(24, pr?.width || pop.offsetWidth || 180);
        const ph = Math.max(20, pr?.height || pop.offsetHeight || 28);
        const gap = 8, pad = 10;
        const pref = target.getAttribute?.('data-pt-tip-place') || 'top';
        let left = rect.left + (rect.width - pw) / 2;
        let top = rect.top - ph - gap;
        if (pref === 'right') {
          left = rect.right + gap;
          top = rect.top + (rect.height - ph) / 2;
          if (left + pw > vw - pad && rect.left - pw - gap >= pad) left = rect.left - pw - gap;
        } else if (pref === 'left') {
          left = rect.left - pw - gap;
          top = rect.top + (rect.height - ph) / 2;
          if (left < pad && rect.right + pw + gap <= vw - pad) left = rect.right + gap;
        } else if (pref === 'bottom') {
          top = rect.bottom + gap;
          if (top + ph > vh - pad && rect.top - ph - gap >= pad) top = rect.top - ph - gap;
        } else {
          if (top < pad && rect.bottom + ph + gap <= vh - pad) top = rect.bottom + gap;
        }
        left = Math.max(pad, Math.min(vw - pw - pad, left));
        top = Math.max(pad, Math.min(vh - ph - pad, top));
        if (pop.style) {
          pop.style.left = `${Math.round(left)}px`;
          pop.style.top = `${Math.round(top)}px`;
        }
      };
      const isPointerStillHovering = target => (
        typeof target?.matches === 'function'
          ? (() => { try { return Boolean(target.matches(':hover')); } catch { return true; } })()
          : true
      );
      const showNow = target => {
        if (!target || target.isConnected === false) { hide(false); return; }
        const rawTip = String(target.getAttribute?.('data-pt-tip') || '').trim();
        const origTip = target.hasAttribute?.('data-agy-native-title')
          ? String(target.getAttribute('data-agy-native-title') || '').trim()
          : '';
        const textVal = origTip ? translateNativeTip(origTip, target) : rawTip;
        if (!textVal) { hide(false); return; }
        const el = ensurePop();
        if (!el || !body) return;
        activeTarget = target;
        attachMoveGuard();
        body.textContent = textVal;
        if (target.getAttribute?.('data-pt-tip-mono') === 'true') el.dataset.mono = 'true';
        else delete el.dataset.mono;
        el.setAttribute('aria-hidden', 'false');
        position(target);
        el.dataset.open = 'true';
        detachAria();
        if (!target.getAttribute?.('aria-describedby')) {
          try { target.setAttribute?.('aria-describedby', TIP_ID); describedTarget = target; } catch {}
        }
      };
      const scheduleShow = (target, immediate = false, viaFocus = false) => {
        if (!target) return;
        const textVal = String(target.getAttribute?.('data-pt-tip') || '').trim();
        if (!textVal) { if (activeTarget === target) hide(false); return; }
        clearTimer();
        activeTarget = target;
        activeViaFocus = Boolean(viaFocus);
        attachMoveGuard();
        const warm = pop?.dataset?.open === 'true' || (Date.now() - lastHideAt) < 360;
        if (immediate || warm) { showNow(target); return; }
        showTimer = setTimeout(() => {
          showTimer = 0;
          if (activeTarget !== target || target.isConnected === false) {
            if (activeTarget === target) hide(false);
            return;
          }
          if (!activeViaFocus && !isPointerStillHovering(target)) {
            hide(false);
            return;
          }
          showNow(target);
        }, 180);
      };
      const findHost = node => {
        const promoted = promoteOverviewTitle(node);
        if (promoted) return promoted;
        const el = node && typeof node.closest === 'function' ? node : node?.parentElement;
        if (!el || typeof el.closest !== 'function') return null;
        const host = el.closest('[data-pt-tip]');
        return host && String(host.getAttribute?.('data-pt-tip') || '').trim() ? host : null;
      };
      doc.addEventListener('pointerover', e => {
        const host = findHost(e?.target);
        if (!host) { if (activeTarget) hide(true); return; }
        if (host === activeTarget && (pop?.dataset?.open === 'true' || showTimer)) return;
        scheduleShow(host, false, false);
      }, { signal, capture: true });
      doc.addEventListener('pointerout', e => {
        if (!activeTarget) return;
        const nextHost = findHost(e?.relatedTarget);
        if (nextHost === activeTarget) return;
        if (nextHost) { scheduleShow(nextHost, true, false); return; }
        hide(true);
      }, { signal, capture: true });
      const isKeyboardFocus = (target, host) => {
        const el = target && typeof target.matches === 'function'
          ? target
          : (host && typeof host.matches === 'function' ? host : null);
        if (!el) return true;
        try { return Boolean(el.matches(':focus-visible')); } catch { return true; }
      };
      doc.addEventListener('focusin', e => {
        if (e?.target && typeof e.target.matches === 'function') {
          try { if (!e.target.matches(':focus-visible')) return; } catch {}
        }
        const host = findHost(e?.target);
        if (!host) return;
        if (!isKeyboardFocus(e?.target, host)) return;
        scheduleShow(host, true, true);
      }, { signal, capture: true });
      doc.addEventListener('focusout', e => {
        if (!activeTarget) return;
        const nextHost = findHost(e?.relatedTarget);
        if (nextHost && nextHost !== activeTarget && isKeyboardFocus(e?.relatedTarget, nextHost)) { scheduleShow(nextHost, true, true); return; }
        hide(false);
      }, { signal, capture: true });
      doc.addEventListener('pointerdown', () => hide(false), { signal, capture: true });
      doc.addEventListener('pointercancel', () => { if (activeTarget) hide(false); }, { signal, capture: true });
      doc.documentElement?.addEventListener?.('pointerleave', () => { if (activeTarget) hide(false); }, { signal });
      doc.documentElement?.addEventListener?.('mouseleave', () => { if (activeTarget) hide(false); }, { signal });
      doc.addEventListener('visibilitychange', () => { if (doc.hidden && activeTarget) hide(false); }, { signal });
      doc.addEventListener('scroll', () => { if (activeTarget) hide(false); }, { signal, capture: true, passive: true });
      doc.addEventListener('keydown', e => { if (e?.key === 'Escape' && activeTarget) hide(false); }, { signal, capture: true });
      if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('blur', () => hide(false), { signal });
        globalThis.addEventListener('resize', () => { if (activeTarget && pop?.dataset?.open === 'true') position(activeTarget); }, { signal });
      }
      signal?.addEventListener?.('abort', () => {
        restoreAllPromotedNativeTitles();
        hide(false);
        pop?.remove?.();
        pop = null;
        body = null;
      }, { once: true });
    }
    installThemeTooltips(document, signalController.signal);
    const requestTimeoutMs = method => {
      if (method === 'accounts.switch' || method === 'accounts.completeAdd' || method === 'accounts.prepareAdd') return 90000;
      if (method === 'proxy.relaunch') return 25000;
      if (method === 'beta.translateBatch') return 60000;
      if (method === 'beta.enhancePrompt') return 48000;
      if (method === 'beta.translateThinking' || method === 'sync.run') return 30000;
      if (method === 'beta.aiTest') return 25000;
      if (method === 'beta.aiListModels') return 20000;
      if (['pricing.refresh', 'update.check', 'update.autoCheck', 'update.install'].includes(method)) return 18000;
      if (method === 'external.workers.send' || method === 'external.workers.list' || method === 'office.ensureLoaded') return 15000;
      if (method === 'beta.predictIntent') return 12000;
      return 10000;
    };
    const windowStartedAtMs = Number.isFinite(globalThis.performance?.timeOrigin) ? Math.floor(globalThis.performance.timeOrigin) : Date.now();
    const request = (method, payload, timeoutMs) => new Promise((resolve, reject) => {
      const host = method === 'file.savePastedText' ? globalThis.__agyPowertoolsPasteHost : globalThis.__agyPowertoolsHost;
      if (typeof host !== 'function') throw new Error(t('连接中断'));
      const id = ++sequence;
      const effectiveTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : requestTimeoutMs(method);
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(t('连接中断'))); }, effectiveTimeout);
      pending.set(id, { resolve, reject, timer });
      try {
        host(JSON.stringify({ ...payload, windowStartedAtMs, id, method }));
      } catch (error) {
        clearTimeout(timer);
        pending.delete(id);
        reject(error);
      }
    });
    globalThis.__agyPowertoolsReceive = (id, reply) => {
      const entry = pending.get(id); if (!entry) return;
      clearTimeout(entry.timer); pending.delete(id);
      if (reply?.error && reply.ok !== false && typeof reply.status !== 'string') {
        const err = new Error(reply.error);
        if (reply.errorCode) err.code = reply.errorCode;
        entry.reject(err);
      } else {
        entry.resolve(reply);
      }
    };
    let settingsError = '';
    const applyOptions=()=>{syncCustomCss();syncLocalHtmlPreview();motion?.sync(options.enabled, options.animationFps);if(!options.enabled){restorePromotedNativeTitles();}else{prunePromotedNativeTitles();}if(!options.enabled||!options.messageEdit){if(adapter.pendingEdit)adapter.cancelEdit?.();adapter.clearSuspendedEdits?.();}if(!options.enabled||!options.fileContextMenu)closeFileContextMenu();if(!options.enabled||options.officePreview!==true||isOfficeSshWindow()){disposeOfficePreviewRuntime();}else if(globalThis.__agyOfficePreview){syncNativeOfficePreview();}adapter.setEnabled?.(options.enabled);adapter.setStageUpdates?.(options.stageUpdates);adapter.setEfficientIO?.(options.efficientIO);adapter.setContextLimit?.(options.contextLimit);adapter.setSidebarProjectLimit?.(options.sidebarProjectLimit);autoAllowController?.sync?.();conversationCollapseController?.sync?.();};
    const changeSettings = async patch => {
      try {
        if (patch && Object.hasOwn(patch, 'customFont')) {
          if (fontSaveError || customFontError) installedFontFamilies = null;
          try { await checkCustomFont(patch.customFont); }
          catch (error) { fontSaveError = error; emit(); return; }
          fontSaveError = null; customFontError = null;
          customFontKey = '';
        }
        const wasMulti = Boolean(options.multiAccount);
        const prevUpdateChannel = options.updateChannel === 'beta' ? 'beta' : 'stable';
        const cssThemeSeqBefore = hostCustomCssThemeSeq;
        const proxyPatch = patch && typeof patch === 'object' && ('proxyEnabled' in patch || 'proxyUrl' in patch || 'proxyBypass' in patch || 'proxyForceHttp1' in patch);
        const pricingPatch = patch && typeof patch === 'object' && ('pricingMode' in patch);
        const cliUsagePatch = patch && typeof patch === 'object' && ('includeCliUsage' in patch);
        const sharedQuotaPatch = patch && typeof patch === 'object' && ('syncSharedQuotaPool' in patch);
        const syncPatch = patch && typeof patch === 'object' && ('syncEnabled' in patch || 'syncDir' in patch || 'syncDeviceName' in patch || 'syncSshHosts' in patch || 'syncPrivacyMode' in patch || 'syncSharedQuotaPool' in patch);
        await acceptSettings(await request('settings.set', { settings: patch }), { cssThemeSeqBefore });
        applyOptions(); settingsError='';
        if (patch && Object.hasOwn(patch, 'customFont')) await syncCustomFont();
        mount();
        if (!wasMulti && options.multiAccount) {
          void loadAccounts().catch(() => {});
          if (options.enabled) void refreshAccount(true, { forceSource: 'account-change' }).catch(() => {});
        } else if (patch && (patch.composerQuota || patch.composerQuotaHalo || patch.overviewQuota) && !account && options.enabled) {
          void refreshAccount(false).catch(() => {});
        }
        if (syncPatch || cliUsagePatch) {
          void loadDashboard(true, { refreshQuota: false }).catch(() => {});
        }
        if (pricingPatch || cliUsagePatch || sharedQuotaPatch) {
          if (pricingPatch && !cliUsagePatch) void loadDashboard(false, { refreshQuota: needsBackgroundQuotaSync() }).catch(() => {});
          if (account?.groups?.length) {
            const cap = adapter.capabilities?.() || {};
            const groups = serializeQuotaGroups(account.groups);
            void request('quota.observe', { groups, accountKey: cap.email || '' }).then(obsReply => {
              if (obsReply?.estimates && !disposed) {
                estimates = obsReply.estimates;
                emit();
              }
            }).catch(() => {});
          }
          if (pricingPatch) void refresh();
        }
        if (proxyPatch) {
          dismissedProxyBannerKey = '';
          void loadProxyStatus().catch(() => {});
        } else if (patch && ('enabled' in patch || 'language' in patch)) {
          syncProxyBanner();
          syncUpdateBanner();
        }
        const nextUpdateChannel = options.updateChannel === 'beta' ? 'beta' : 'stable';
        const channelChanged = nextUpdateChannel !== prevUpdateChannel;
        if (channelChanged) {
          updateCheckSeq += 1;
          loadingUpdateCheck = null;
          updateNotice = null;
          autoInstalledVersion = '';
          if (!['preparing', 'downloading', 'verifying', 'installing'].includes(updateBannerInstallState?.status)) {
            updateBannerInstallState = null;
          }
          syncUpdateBanner();
          if (options.enabled && options.autoCheckUpdates) {
            void checkForUpdateNotice({ force: false }).catch(() => {});
          }
        }
        if (patch && typeof patch === 'object' && ('autoCheckUpdates' in patch || 'autoInstallUpdates' in patch)) {
          if (patch.autoCheckUpdates === true && options.enabled && !channelChanged) {
            void checkForUpdateNotice({ force: false }).catch(() => {});
          }
          if (patch.autoInstallUpdates === true && options.enabled) {
            void maybeAutoInstallUpdate();
          }
          syncUpdateBanner();
        }
      }
      catch(error){settingsError=error.message;}
      emit();
    };
    let switchingInProgress = false, switchingSafetyTimer = null;
    function setSwitching(active, { awaitingReply = false } = {}) {
      if (switchingSafetyTimer) { clearTimeout(switchingSafetyTimer); switchingSafetyTimer = null; }
      switchingInProgress = Boolean(active);
      if (switchingInProgress && !disposed && !awaitingReply) {
        switchingSafetyTimer = setTimeout(() => {
          switchingSafetyTimer = null;
          if (disposed || !switchingInProgress) return;
          switchingInProgress = false;
          emit();
          syncProxyBanner();
          syncUpdateBanner();
        }, 20000);
      }
    }
    let autoSwitchTimer = null, autoSwitchTarget = null, deferredAutoSwitchGroup = '', deferredAutoSwitchSnoozeKey = '', autoSwitchBannerCleanup = null, snoozedAutoSwitchKey = '';
    let deferredAutoSwitchRetryAt = 0;
    function cancelAutoSwitch({ snoozeKey = '' } = {}) {
      if (autoSwitchTimer) { clearInterval(autoSwitchTimer); clearTimeout(autoSwitchTimer); autoSwitchTimer = null; }
      autoSwitchTarget = null;
      deferredAutoSwitchGroup = '';
      deferredAutoSwitchSnoozeKey = '';
      deferredAutoSwitchRetryAt = 0;
      if (snoozeKey) snoozedAutoSwitchKey = snoozeKey;
      autoSwitchBannerCleanup?.();
      autoSwitchBannerCleanup = null;
    }
    function deferSshAutoSwitch(depletedGroupKey, snoozeKey) {
      deferredAutoSwitchGroup = depletedGroupKey || 'pending';
      deferredAutoSwitchSnoozeKey = snoozeKey || '';
      deferredAutoSwitchRetryAt = Date.now() + 15_000;
    }
    function executeAutoSwitch(target, { depletedGroupKey = '', snoozeKey = '', manualClick = false } = {}) {
      if (!target || disposed || switchingInProgress || accountsState?.switchPending) return;
      // Only use loaded quota groups to invalidate a queued switch.
      const groups = serializeQuotaGroups(account?.groups);
      if (!options.enabled || !options.multiAccount || !options.autoSwitchAccount || (groups.length && !stillDepleted(depletedGroupKey, groups))) {
        cancelAutoSwitch();
        return;
      }
      if (isTurnRunning()) {
        const nextGroup = depletedGroupKey || deferredAutoSwitchGroup || 'pending';
        const nextSnooze = snoozeKey || deferredAutoSwitchSnoozeKey || '';
        cancelAutoSwitch();
        deferredAutoSwitchGroup = nextGroup;
        deferredAutoSwitchSnoozeKey = nextSnooze;
        if (manualClick) {
          notify?.({
            title: uiText('已顺延自动切号', 'Auto-switch deferred'),
            message: uiText('检测到当前或后台仍有会话正在运行，将在全部任务完成后自动切换', 'Active or background tasks are still running; auto-switch will resume once all tasks finish'),
            tag: 'agy-autoswitch-deferred'
          });
        }
        return;
      }
      if (autoSwitchTimer) { clearInterval(autoSwitchTimer); clearTimeout(autoSwitchTimer); autoSwitchTimer = null; }
      autoSwitchTarget = null;
      autoSwitchBannerCleanup?.();
      autoSwitchBannerCleanup = null;
      savePendingComposerDrafts();
      setSwitching(true, { awaitingReply: true });
      void request('accounts.switch', { accountId: target.id, auto: true, relaunch: true }).then(async res => {
        if (disposed) { setSwitching(false); return; }
        if (res?.ok === false) throw new Error(res.error || uiText('切换账号失败', 'Account switch failed'));
        if (res?.autoSwitchDeferred) {
          setSwitching(false);
          deferSshAutoSwitch(depletedGroupKey, snoozeKey);
          return;
        }
        applyAccountsSnapshot(res);
        mount(); emit();
        if (res?.sshReconnectRequired) {
          const reconn = await adapter.reconnectSshWindow?.(res.sshHost || '', { allowHostConnect: !res.sshUsesCustomConfig }).catch(() => ({ reconnected: false, manualReconnectRequired: true }));
          const manualReconnect = !reconn?.reconnected;
          if (manualReconnect) {
            setSwitching(false);
            notify?.({
              title: uiText('远端账号凭证已切换，请重连 SSH 窗口', 'Remote account switched; reconnect required'),
              message: uiText('请重新连接或重开当前 SSH 窗口使新账号生效。', 'Please reconnect or reopen this SSH window for the new account to take effect.'),
              tag: 'agy-autoswitch-manual'
            });
          } else {
            setSwitching(true);
          }
          return;
        }
        if (res?.relaunching && !res.manualRestartRequired) {
          setSwitching(true);
          notifySwitchRestarting(res);
          return;
        }
        if (!res?.relaunching || res?.manualRestartRequired) {
          setSwitching(false);
          if (res?.manualRestartRequired) {
            const fallbackMsg = uiText('自动重启未启动或被安全软件拦截，请手动完全退出 Antigravity 后重新打开。', 'Automatic restart did not start or was blocked by security software. Quit Antigravity completely and reopen it manually.');
            notify?.({
              title: uiText('账号凭证已切换，请手动重启', 'Account switched; restart required'),
              message: (res.relaunchReason === 'relaunch-blocked' || !res.relaunchError) ? fallbackMsg : res.relaunchError,
              tag: 'agy-autoswitch-manual'
            });
          }
        }
      }).catch(err => {
        setSwitching(false);
        notify?.({ title: uiText('自动切换账号失败', 'Auto-switch failed'), message: err?.message || '', tag: 'agy-autoswitch-error' });
      });
    }
    function showAutoSwitchBanner(candidates, seconds = 6, snoozeKey = '', depletedGroupKey = '') {
      autoSwitchBannerCleanup?.();
      const list = Array.isArray(candidates) ? candidates.filter(Boolean) : [];
      if (!list.length || typeof document?.createElement !== 'function' || !document.body) return;
      let selected = list[0];
      autoSwitchTarget = selected;
      let remaining = Math.max(1, Math.round(seconds));
      let paused = false;

      const host = document.createElement('div');
      host.dataset.agyPowertoolsRoot = 'autoswitch-banner';
      host.dataset.testid = 'agy-autoswitch-banner';
      host.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:9200;width:336px;max-width:calc(100vw - 36px);padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--card);color:var(--foreground);box-shadow:0 10px 28px rgba(0,0,0,.22);display:flex;flex-direction:column;gap:9px;font-size:12px';

      const textWrap = document.createElement('div');
      textWrap.style.cssText = 'line-height:1.45;font-weight:var(--agy-fw-medium,500)';
      const labelOf = acct => acct.alias ? `${acct.alias} (${acct.email})` : (acct.name || acct.email);
      const shortOf = acct => acct.alias || acct.name || acct.email;
      const syncText = () => {
        const name = shortOf(selected);
        textWrap.textContent = paused
          ? uiText(`当前账号额度已耗尽，已暂停切换至 ${name}`, `Quota depleted. Switch to ${name} paused`)
          : uiText(`当前账号额度已耗尽，${remaining} 秒后自动切换至 ${name}…`, `Quota depleted. Switching to ${name} in ${remaining}s…`);
      };
      syncText();
      host.append(textWrap);

      let pickerCleanup = null;
      if (list.length > 1) {
        const pickerWrap = document.createElement('div');
        pickerWrap.style.cssText = 'position:relative;width:100%';
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.dataset.testid = 'agy-autoswitch-target-select';
        trigger.setAttribute('aria-label', uiText('选择切换目标账号', 'Choose target account'));
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.style.cssText = 'width:100%;height:30px;padding:0 10px;border-radius:8px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font:inherit;font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;text-align:left';
        const triggerLabel = document.createElement('span');
        triggerLabel.style.cssText = 'min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        triggerLabel.textContent = labelOf(selected);
        const chevron = document.createElement('span');
        chevron.setAttribute('aria-hidden', 'true');
        chevron.style.cssText = 'opacity:.65;font-size:10px;flex-shrink:0';
        chevron.textContent = '▾';
        trigger.append(triggerLabel, chevron);

        const menu = document.createElement('div');
        menu.dataset.testid = 'agy-autoswitch-target-menu';
        menu.style.cssText = 'display:none;position:absolute;left:0;right:0;bottom:calc(100% + 4px);z-index:9300;max-height:190px;overflow-y:auto;padding:4px;border-radius:10px;border:1px solid var(--border);background:var(--card);box-shadow:0 10px 26px rgba(0,0,0,.26);flex-direction:column;gap:2px';
        let menuOpen = false;
        const optionNodes = [];
        const syncOptions = () => {
          triggerLabel.textContent = labelOf(selected);
          for (const { acct, btn } of optionNodes) {
            const active = acct.id === selected.id;
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
            btn.style.background = active ? 'color-mix(in srgb,var(--primary) 16%,transparent)' : 'transparent';
            btn.style.fontWeight = active ? 'var(--agy-fw-semibold,600)' : 'var(--agy-fw-normal,400)';
          }
        };
        const setMenuOpen = nextOpen => {
          menuOpen = Boolean(nextOpen);
          menu.style.display = menuOpen ? 'flex' : 'none';
          if (menuOpen) menu.setAttribute('role', 'listbox');
          else menu.removeAttribute('role');
          trigger.setAttribute('aria-expanded', menuOpen ? 'true' : 'false');
        };
        const selectAccount = next => {
          if (!next) return;
          selected = next;
          autoSwitchTarget = next;
          syncOptions();
          syncText();
          setMenuOpen(false);
        };
        for (const acct of list) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.setAttribute('role', 'option');
          btn.dataset.testid = `agy-autoswitch-target-option-${acct.id}`;
          btn.dataset.value = acct.id;
          btn.textContent = labelOf(acct);
          btn.style.cssText = 'width:100%;padding:6px 8px;border:0;border-radius:6px;background:transparent;color:var(--foreground);font:inherit;font-size:12px;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
          btn.addEventListener('click', e => { e?.stopPropagation?.(); selectAccount(acct); });
          optionNodes.push({ acct, btn });
          menu.append(btn);
        }
        syncOptions();
        trigger.addEventListener('click', e => { e?.stopPropagation?.(); setMenuOpen(!menuOpen); });
        const onDocDown = e => {
          if (menuOpen && e?.target && !pickerWrap.contains(e.target)) setMenuOpen(false);
        };
        const onDocKey = e => {
          if (menuOpen && e?.key === 'Escape') { setMenuOpen(false); trigger.focus?.(); }
        };
        document.addEventListener?.('pointerdown', onDocDown, true);
        document.addEventListener?.('keydown', onDocKey, true);
        pickerCleanup = () => {
          document.removeEventListener?.('pointerdown', onDocDown, true);
          document.removeEventListener?.('keydown', onDocKey, true);
        };
        pickerWrap.append(menu, trigger);
        host.append(pickerWrap);
      }

      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:6px';
      const mkBtn = (label, testId, primary = false) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.testid = testId;
        b.textContent = label;
        b.style.cssText = primary
          ? 'padding:4px 10px;border-radius:6px;border:0;background:var(--primary);color:var(--primary-foreground,#fff);cursor:pointer;font:inherit;font-weight:var(--agy-fw-medium,500)'
          : 'padding:4px 10px;border-radius:6px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);cursor:pointer;font:inherit';
        return b;
      };
      const cancelBtn = mkBtn(t('取消'), 'agy-autoswitch-cancel', false);
      const pauseBtn = mkBtn(uiText('暂停', 'Pause'), 'agy-autoswitch-pause', false);
      const nowBtn = mkBtn(uiText('立即切换', 'Switch now'), 'agy-autoswitch-now', true);
      cancelBtn.addEventListener('click', () => cancelAutoSwitch({ snoozeKey }));
      pauseBtn.addEventListener('click', () => {
        paused = !paused;
        pauseBtn.textContent = paused ? uiText('继续', 'Resume') : uiText('暂停', 'Pause');
        syncText();
      });
      nowBtn.addEventListener('click', () => executeAutoSwitch(selected, { depletedGroupKey, snoozeKey, manualClick: true }));
      actions.append(cancelBtn, pauseBtn, nowBtn);
      host.append(actions);
      document.body.append(host);

      autoSwitchTimer = setInterval(() => {
        if (paused) return;
        remaining -= 1;
        if (remaining <= 0) {
          executeAutoSwitch(selected, { depletedGroupKey, snoozeKey });
          return;
        }
        syncText();
      }, 1000);
      autoSwitchBannerCleanup = () => { pickerCleanup?.(); host.remove(); };
    }
    function scheduleAutoSwitch(candidates, snoozeKey = '', depletedGroupKey = '') {
      const list = Array.isArray(candidates) ? candidates.filter(Boolean) : (candidates ? [candidates] : []);
      const first = list[0];
      if (!first || autoSwitchTarget?.id === first.id || disposed || switchingInProgress) return;
      if (snoozeKey && snoozedAutoSwitchKey === snoozeKey) return;
      hideProxyBanner();
      cancelAutoSwitch();
      showAutoSwitchBanner(list, 6, snoozeKey, depletedGroupKey);
    }
    const isRemoteSshWindow = () => Boolean(
      globalThis.sshRemote?.kind === 'ssh'
      || accountsState?.isRemoteSsh
      || dashboard?.isRemoteSsh
      || /\(SSH:\s*[^)]+\)/i.test(String(document?.title || ''))
    );
    const AUTO_SWITCH_QUOTA_GROUPS = ['any', 'active', 'gemini', 'claude'];
    const normalizedAutoSwitchQuotaGroup = () => (
      AUTO_SWITCH_QUOTA_GROUPS.includes(options.autoSwitchQuotaGroup) ? options.autoSwitchQuotaGroup : 'any'
    );
    const autoSwitchGroupKey = group => {
      if (globalThis.__agyAccounts?.quotaGroupMeta) return globalThis.__agyAccounts.quotaGroupMeta(group).key;
      const displayName = String(group?.displayName || '').trim();
      const bucketIds = (Array.isArray(group?.buckets) ? group.buckets : []).map(b => String(b?.bucketId || '')).join(' ');
      const combined = `${displayName} ${bucketIds}`;
      if (/argon/i.test(combined)) return 'argon';
      if (/claude|gpt|openai|\b3p\b/i.test(combined)) return 'claude';
      if (/gemini/i.test(combined)) return 'gemini';
      return displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'group';
    };
    const resolveModelGroupKey = (modelLabel, groups = []) => {
      if (globalThis.__agyAccounts?.resolveModelQuotaGroup) {
        return globalThis.__agyAccounts.resolveModelQuotaGroup(modelLabel, groups);
      }
      let raw = String(modelLabel || '').trim();
      if (!raw) return '';
      if (/^orchestrator\b/i.test(raw)) {
        const inner = raw.match(/\(([^)]+)\)/);
        if (inner?.[1]) raw = inner[1].trim();
      }
      const list = Array.isArray(groups) ? groups : [];
      const hasGroups = list.length > 0;
      const hasArgon = !hasGroups || list.some(g => autoSwitchGroupKey(g) === 'argon');
      if (hasArgon && /argon/i.test(raw)) return 'argon';
      if (/claude|gpt|openai|\b3p\b/i.test(raw)) return 'claude';
      if (/gemini|orchestrator|argon/i.test(raw)) return 'gemini';
      return '';
    };
    const currentActiveModelLabel = (cap = null) => (
      (cap && typeof cap.model === 'string' && cap.model)
      || adapter.capabilities?.()?.model
      || state?.modelName
      || ''
    );
    const filterAutoSwitchGroups = (groups, cap = null) => {
      const list = Array.isArray(groups) ? groups : [];
      const mode = normalizedAutoSwitchQuotaGroup();
      if (mode === 'any') return list;
      let targetKey = mode;
      if (mode === 'active') {
        const model = currentActiveModelLabel(cap);
        if (!model && list.length === 1) return list;
        targetKey = resolveModelGroupKey(model, list);
      }
      if (!targetKey) return [];
      return list.filter(group => autoSwitchGroupKey(group) === targetKey);
    };
    const isDepleted = bucket => bucket.remainingFraction != null && bucket.remainingFraction <= 0;
    function stillDepleted(groupKey, groups = serializeQuotaGroups(account?.groups)) {
      return filterAutoSwitchGroups(groups).some(group =>
        (!groupKey || autoSwitchGroupKey(group) === groupKey) && group.buckets.some(isDepleted)
      );
    }
    const isDeferredAutoSwitchAllowed = groupKey => {
      if (!groupKey || groupKey === 'pending') return true;
      const mode = normalizedAutoSwitchQuotaGroup();
      if (mode === 'any') return true;
      if (mode === 'gemini' || mode === 'claude') return groupKey === mode;
      return filterAutoSwitchGroups(serializeQuotaGroups(account?.groups)).some(group => autoSwitchGroupKey(group) === groupKey);
    };
    async function maybeAutoSwitch(depletedGroupKey, snoozeKey = '') {
      if (disposed || (isRemoteSshWindow() && accountsState?.sshManaged !== true) || switchingInProgress || accountsState?.switchPending || !options.enabled || !options.multiAccount || !options.autoSwitchAccount || !accountsState?.accounts || accountsState.accounts.length < 2) return;
      if (snoozeKey && snoozedAutoSwitchKey === snoozeKey) return;
      const autoSwitchQuotaGroup = normalizedAutoSwitchQuotaGroup();
      const rawActiveModel = currentActiveModelLabel();
      const liveGroups = serializeQuotaGroups(account?.groups);
      let effectiveGroupKey = depletedGroupKey || '';
      let activeModel = rawActiveModel;
      if (autoSwitchQuotaGroup === 'gemini' || autoSwitchQuotaGroup === 'claude') {
        if (effectiveGroupKey && effectiveGroupKey !== autoSwitchQuotaGroup) return;
        effectiveGroupKey = autoSwitchQuotaGroup;
        activeModel = resolveModelGroupKey(rawActiveModel, liveGroups) === autoSwitchQuotaGroup ? rawActiveModel : '';
      } else if (!effectiveGroupKey) {
        const depletedGroup = filterAutoSwitchGroups(liveGroups).find(group => group.buckets.some(isDepleted));
        if (!depletedGroup) return;
        effectiveGroupKey = autoSwitchGroupKey(depletedGroup);
      }
      if (!stillDepleted(effectiveGroupKey, liveGroups)) return;
      if (isTurnRunning()) {
        deferredAutoSwitchGroup = effectiveGroupKey || 'pending';
        deferredAutoSwitchSnoozeKey = snoozeKey || '';
        return;
      }
      try {
        const res = await request('accounts.autoSwitchCandidate', { depletedGroupKey: effectiveGroupKey, activeModel, autoSwitchQuotaGroup });
        if (switchingInProgress || disposed || accountsState?.switchPending || !options.enabled || !options.multiAccount || !options.autoSwitchAccount || !stillDepleted(effectiveGroupKey)) return;
        if (res?.autoSwitchDeferred) {
          deferSshAutoSwitch(effectiveGroupKey, snoozeKey);
          return;
        }
        const list = Array.isArray(res?.candidates) && res.candidates.length ? res.candidates : (res?.candidate ? [res.candidate] : []);
        if (list.length && res.cooldownRemainingMs <= 0) scheduleAutoSwitch(list, snoozeKey, effectiveGroupKey);
      } catch {}
    }
    let loadingAccount = null;
    const ACCOUNT_POLL_MS = 60000;
    const ACCOUNT_FAIL_BACKOFF_MS = 10000;
    const TURN_FINISH_PASSIVE_MIN_GAP_MS = 15000;
    const MANUAL_FORCE_COOLDOWN_MS = 30000;
    const AUTO_SWITCH_FORCE_COOLDOWN_MS = 300000;
    let lastManualForceAt = -Infinity, lastAutoSwitchForceAt = -Infinity;
    function needsBackgroundQuotaSync() {
      if (!options.enabled) return false;
      const managementOpen = location.pathname === '/powertools';
      const quickPanelOpen = options.titlebarQuickPanel && Boolean(document.querySelector('[data-testid="agy-titlebar-quick-trigger"][aria-expanded="true"]'));
      return Boolean(options.composerQuota || options.composerQuotaHalo || options.overviewQuota ||
        (options.multiAccount && options.autoSwitchAccount) || managementOpen || quickPanelOpen);
    }
    const toResetMs = ts => ts && ts.seconds != null ? Number(ts.seconds) * 1000 + Math.floor((Number(ts.nanos) || 0) / 1e6) : null;
    const applyAccountsSnapshot = res => {
      if (!res?.accounts) return;
      accountsState = {
        activeId: res.activeId,
        accounts: res.accounts,
        vaultSupported: res.vaultSupported,
        ...(res.vaultReason ? { vaultReason: res.vaultReason } : {}),
        lastAutoSwitchAtMs: res.lastAutoSwitchAtMs,
        ...(res.switchPending ? { switchPending: true } : {}),
        ...(res.isRemoteSsh ? { isRemoteSsh: true } : {}),
        ...(typeof res.sshHost === 'string' ? { sshHost: res.sshHost } : {}),
        ...(typeof res.sshManaged === 'boolean' ? { sshManaged: res.sshManaged } : {}),
        ...(typeof res.remoteCredentialMode === 'string' ? { remoteCredentialMode: res.remoteCredentialMode } : {}),
        ...(typeof res.canRecordQuota === 'boolean' ? { canRecordQuota: res.canRecordQuota } : {}),
        ...(typeof res.confirmedQuotaEmail === 'string' ? { confirmedQuotaEmail: res.confirmedQuotaEmail } : {})
      };
    };
    function serializeQuotaGroups(rawGroups) {
      return (Array.isArray(rawGroups) ? rawGroups : [])
        .filter(g => g && typeof g === 'object')
        .map(g => ({
          displayName: typeof g.displayName === 'string' ? g.displayName : '',
          buckets: (Array.isArray(g.buckets) ? g.buckets : [])
            .filter(b => b && b.disabled !== true)
            .map(b => {
              const rawFrac = b.remaining?.case === 'remainingFraction' ? b.remaining.value : b.remainingFraction;
              const remainingFraction = typeof rawFrac === 'number' && Number.isFinite(rawFrac)
                ? Math.max(0, Math.min(1, rawFrac))
                : null;
              const rawResetMs = toResetMs(b.resetTime) ?? (Number.isFinite(b.resetTimeMs) ? b.resetTimeMs : null);
              const resetTimeMs = (remainingFraction != null && remainingFraction >= 1 && b.description === '') ? null : rawResetMs;
              return {
                bucketId: String(b.bucketId || ''),
                window: b.window === 'weekly' || /weekly/i.test(b.bucketId || '') ? 'weekly' : '5h',
                remainingFraction,
                resetTimeMs
              };
            })
        }));
    }
    let pendingSwitchMismatchToast = null;
    const flushPendingSwitchMismatchToast = () => {
      if (!pendingSwitchMismatchToast || !notify) return;
      const payload = pendingSwitchMismatchToast;
      pendingSwitchMismatchToast = null;
      notify(payload);
    };
    const notifySwitchMismatch = res => {
      if (!res?.switchMismatch && !res?.credentialMismatch?.afterSwitch) return;
      const payload = {
        title: t('切换账号'),
        message: res.switchMismatch?.reason === 'desktop-account-mismatch' || res.switchMismatch?.reason === 'desktop-credential-mismatch'
          ? uiText('重启后未确认目标账号。已保留保存的账号凭据，请检查当前登录后重试。', 'The desktop did not confirm the target account after restart. Saved credentials were kept. Check the current login and retry.')
          : res.switchMismatch?.reason === 'switch-confirmation-timeout'
            ? uiText('未能在时限内确认目标账号。请检查当前登录后重试。', 'The target account could not be confirmed in time. Check the current login and retry.')
            : res.switchMismatch?.reason
              ? uiText('重启未完成账号切换，请检查当前登录后重试。', 'The restart did not complete the account switch. Check the current login and retry.') + ' (' + res.switchMismatch.reason + ')'
              : uiText('切号未生效：当前登录的仍是其他账号，已标记目标凭据失效，请重新登录目标账号。', 'Account switch failed: logged in as another account. Please re-login the target account.'),
        tag: 'agy-account-switch-mismatch'
      };
      if (notify) notify(payload);
      else pendingSwitchMismatchToast = payload;
    };
    function refreshAccount(force = false, { allowAutoSwitch = true, forceSource = 'manual', preferredAutoSwitchGroup = '' } = {}){
      if(disposed || switchingInProgress || accountsState?.switchPending || typeof adapter.service !== 'function')return Promise.resolve({ ok: false, skipped: true, synced: false, credentialMismatch: false });
      if (options.multiAccount && !accountsState && loadingAccounts) {
        return loadingAccounts.then(() => refreshAccount(force, { allowAutoSwitch, forceSource, preferredAutoSwitchGroup }));
      }
      const nowMs = Date.now();
      const onCooldown = (forceSource === 'manual' && nowMs - lastManualForceAt < MANUAL_FORCE_COOLDOWN_MS) ||
        (forceSource === 'auto-switch' && nowMs - lastAutoSwitchForceAt < AUTO_SWITCH_FORCE_COOLDOWN_MS);
      const isForce = Boolean(force && !onCooldown);
      if(loadingAccount && !isForce)return loadingAccount;
      if (isForce && forceSource === 'manual') lastManualForceAt = nowMs;
      if (isForce && forceSource === 'auto-switch') lastAutoSwitchForceAt = nowMs;
      const seq = ++accountReqSeq;
      const reqPromise = Promise.resolve()
        .then(() => adapter.service().retrieveUserQuotaSummary(isForce ? { forceRefresh: true } : {}))
        .then(async reply => {
          if (seq !== accountReqSeq || switchingInProgress || disposed) {
            return { ok: false, stale: true, synced: false, credentialMismatch: false };
          }
          const fetchedAt = Date.now();
          account = reply?.response || null;
          accountFetchedAt = fetchedAt;
          lastAccountAt = fetchedAt;
          lastAccountFailAt = 0;
          sidebarMonitor?.sync?.();
          if (options.enabled && options.composerQuota) {
            if (isUserInteracting()) pendingDeferredMount = true;
            else mount();
          }
          emit();
          const cap = adapter.capabilities?.() || {};
          const groups = serializeQuotaGroups(account?.groups);
          let credentialMismatch = false;
          let credentialMismatchInfo = null;
          let pendingSwitchIgnored = false;
          let synced = false;
          let syncError = '';
          let confirmedQuotaEmail = '';
          if (options.multiAccount && cap.email && !switchingInProgress) {
            try {
              const next = await request('accounts.syncActive', {
                snapshot: {
                  email: cap.email,
                  name: cap.name || '',
                  avatarUrl: cap.avatarUrl || '',
                  tier: { id: cap.planId || '', name: cap.plan || '' },
                  groups,
                  availableModels: Array.isArray(cap.models) ? cap.models.map(m => m?.modelId || m?.label || '').filter(Boolean) : []
                }
              });
              if (seq !== accountReqSeq || switchingInProgress || disposed) {
                return { ok: false, stale: true, synced: false, credentialMismatch: false };
              }
              notifySwitchMismatch(next);
              if (next?.syncSkipped || next?.pendingSwitchIgnored) {
                pendingSwitchIgnored = true;
              }
              if (typeof next?.confirmedQuotaEmail === 'string' && next.confirmedQuotaEmail) {
                confirmedQuotaEmail = next.confirmedQuotaEmail;
              }
              if (next?.credentialMismatch) {
                credentialMismatch = true;
                credentialMismatchInfo = next.credentialMismatch;
              } else if (next?.accounts && !pendingSwitchIgnored) {
                synced = true;
              }
              if (next?.accounts && !switchingInProgress) {
                accountsState = next;
                if (next.isRemoteSsh) mount();
                emit();
              }
            } catch (err) {
              syncError = err?.message || uiText('同步账号额度失败', 'Failed to sync account quota');
            }
          } else {
            synced = true;
          }
          if (pendingSwitchIgnored) {
            return { ok: false, skipped: true, synced: false, credentialMismatch: false };
          }
          if (credentialMismatch) {
            return { ok: false, synced: false, credentialMismatch: true, credentialMismatchInfo, estimates };
          }
          if (allowAutoSwitch && !pendingSwitchIgnored && options.enabled && options.multiAccount && options.autoSwitchAccount && (!isRemoteSshWindow() || accountsState?.sshManaged === true) && !switchingInProgress && seq === accountReqSeq) {
            const scopedGroups = filterAutoSwitchGroups(groups, cap);
            const depletedGroups = scopedGroups.filter(group => group.buckets.some(isDepleted));
            const depletedGroup = (preferredAutoSwitchGroup && depletedGroups.find(group => autoSwitchGroupKey(group) === preferredAutoSwitchGroup)) || depletedGroups[0];
            if (depletedGroup) {
              const key = autoSwitchGroupKey(depletedGroup);
              const depBucket = depletedGroup.buckets.find(isDepleted);
              const snoozeKey = `${cap.email || ''}:${key}:${depBucket?.resetTimeMs || ''}`;
              void maybeAutoSwitch(key, snoozeKey);
            }
          }
          const obsReply = await request('quota.observe', { groups, accountKey: confirmedQuotaEmail || cap.email || '' }).catch(() => null);
          if (seq !== accountReqSeq || switchingInProgress || disposed) {
            return { ok: false, stale: true, synced, credentialMismatch: false };
          }
          if (obsReply?.estimates) {
            estimates = obsReply.estimates;
            emit();
          }
          return { ok: synced, synced, syncError, credentialMismatch: false, estimates };
        })
        .catch(err => {
          if (seq === accountReqSeq) lastAccountFailAt = Date.now();
          throw err;
        })
        .finally(() => {
          if (loadingAccount === reqPromise) loadingAccount = null;
        });
      loadingAccount = reqPromise;
      return reqPromise;
    }
    function loadAccounts(){
      if(loadingAccounts)return loadingAccounts;
      loadingAccounts=request('accounts.list').then(next=>{accountsState=next;if(next?.isRemoteSsh)mount();emit();return next;}).finally(()=>{loadingAccounts=null;});
      return loadingAccounts;
    }
    const DRAFT_STORAGE_KEY = 'agy-powertools-pending-drafts';
    const DRAFT_TTL_MS = 15 * 60 * 1000;
    const draftScopesSavedHere = new Set();
    function currentDraftScopeKey() {
      const path = typeof location === 'object' && typeof location?.pathname === 'string' ? location.pathname : '';
      const cid = path.match(/^\/c\/([a-zA-Z0-9_-]+)(?:\/|$)/)?.[1];
      return cid ? 'conv:' + cid : (path ? 'path:' + path : 'root');
    }
    function savePendingComposerDrafts() {
      try {
        if (typeof localStorage === 'undefined' || typeof document?.querySelectorAll !== 'function') return;
        const cards = [...document.querySelectorAll('.surface-composer-card')];
        if (!cards.length) return;
        const nowMs = Date.now();
        let store = {};
        try {
          const parsed = JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY) || '{}');
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) store = parsed;
        } catch {}
        for (const [k, v] of Object.entries(store)) {
          if (!v || !Number.isFinite(v.atMs) || nowMs - v.atMs > DRAFT_TTL_MS) delete store[k];
        }
        const key = currentDraftScopeKey();
        let foundEditor = false;
        let draft = '';
        for (const card of cards) {
          const editor = card.querySelector('[data-lexical-editor="true"], [contenteditable="true"]');
          if (!editor) continue;
          foundEditor = true;
          const text = String(editor.textContent || '');
          if (text.trim()) { draft = text; break; }
        }
        if (draft) {
          draftScopesSavedHere.add(key);
          store[key] = { text: draft, atMs: nowMs };
        }
        else if (foundEditor) delete store[key];
        if (Object.keys(store).length) localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(store));
        else localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {}
    }
    function clearPendingComposerDrafts(scopeKey = '') {
      try {
        if (typeof localStorage === 'undefined') return;
        if (!scopeKey) {
          localStorage.removeItem(DRAFT_STORAGE_KEY);
          return;
        }
        const parsed = JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY) || '{}');
        if (parsed && typeof parsed === 'object' && scopeKey in parsed) {
          delete parsed[scopeKey];
          if (Object.keys(parsed).length) localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(parsed));
          else localStorage.removeItem(DRAFT_STORAGE_KEY);
        }
      } catch {}
    }
    let lastDraftRestoreAt = 0;
    function restorePendingComposerDrafts() {
      try {
        if (disposed || switchingInProgress || typeof localStorage === 'undefined' || typeof document?.querySelector !== 'function') return;
        const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
        if (!raw) return;
        const store = JSON.parse(raw);
        if (!store || typeof store !== 'object' || Array.isArray(store)) return;
        const nowMs = Date.now();
        const key = currentDraftScopeKey();
        const legacyKey = key.startsWith('conv:') ? 'path:' + location.pathname : '';
        const backupKey = store[key] || !legacyKey ? key : legacyKey;
        const entry = store[backupKey];
        if (!entry || typeof entry.text !== 'string' || !entry.text.trim()) return;
        if (!Number.isFinite(entry.atMs) || nowMs - entry.atMs > DRAFT_TTL_MS) {
          clearPendingComposerDrafts(backupKey);
          return;
        }
        const editor = document.querySelector('.surface-composer-card [data-lexical-editor="true"], .surface-composer-card [contenteditable="true"]');
        if (!editor) return;
        const live = String(editor.textContent || '');
        // Keep this renderer's backup for the restarted renderer, not for a later empty composer here.
        if (draftScopesSavedHere.has(backupKey)) return;
        if (live === entry.text) { clearPendingComposerDrafts(backupKey); return; }
        if (live.trim()) return;
        const le = editor.__lexicalEditor;
        if (le && typeof le.update === 'function') {
          le.update(() => {
            const root = le.getEditorState?.()?._nodeMap?.get?.('root');
            root?.selectEnd?.()?.insertText?.(entry.text);
          }, { discrete: true });
          if (String(editor.textContent || '') === entry.text) clearPendingComposerDrafts(backupKey);
        }
      } catch {}
    }
    let lastSwitchCheckAt = 0, checkingSwitch = false;
    async function checkPendingAccountSwitch() {
      if (!accountsState?.switchPending || switchingInProgress || disposed || checkingSwitch ||
          !options.multiAccount || (isRemoteSshWindow() && accountsState?.sshManaged !== true) || Date.now() - lastSwitchCheckAt < 2500) return;
      lastSwitchCheckAt = Date.now();
      checkingSwitch = true;
      try {
        // Verify auth identity even if quota RPC is offline or auth has not populated the email yet.
        const cap = adapter.capabilities?.() || {};
        const next = await request('accounts.syncActive', {
          snapshot: { email: cap.email || '', name: cap.name || '', avatarUrl: cap.avatarUrl || '', tier: { id: cap.planId || '', name: cap.plan || '' } }
        }, 60000);
        if (disposed || switchingInProgress || !next?.accounts) return;
        applyAccountsSnapshot(next);
        notifySwitchMismatch(next);
        if (!next.switchPending) {
          lastAccountAt = 0;
          if (next.canRecordQuota) {
            account = null;
            accountFetchedAt = 0;
            estimates = [];
            const email = next.confirmedQuotaEmail || '';
            notify?.({ title: t('切换账号'), message: uiText('已确认切换账号', 'Account switch confirmed') + ': ' + email, tag: 'agy-account-switch-confirmed' });
            if (options.enabled && next.manualSwitchConfirmed === true) {
              void refreshAccount(true, { allowAutoSwitch: false, forceSource: 'account-change' }).catch(() => {});
            }
          }
        }
        mount(); emit();
      } catch { /* Retry on the next refresh, without using quota as confirmation. */ }
      finally { checkingSwitch = false; }
    }
    function notifySwitchRestarting(res) {
      const email = res?.account?.email || '';
      notify?.({
        title: t('切换账号'),
        message: uiText('正在重启 Antigravity…', 'Restarting Antigravity…') + ' ' +
          uiText('启动后将确认目标账号', 'The target account will be checked after startup') + ': ' + email,
        tag: 'agy-account-switch'
      });
    }
    async function switchAccount(accountId){
      hideProxyBanner();
      cancelAutoSwitch();
      if (switchingInProgress || checkingSwitch) throw new Error(uiText('正在切换账号，请稍候', 'An account switch is in progress'));
      savePendingComposerDrafts();
      setSwitching(true, { awaitingReply: true });
      try {
        const res=await request('accounts.switch',{accountId,relaunch:true});
        if (disposed) return res;
        if (res?.ok === false) throw new Error(res.error || uiText('切换账号失败', 'Account switch failed'));
        applyAccountsSnapshot(res);
        mount();emit();
        const acctLabel=res?.account?.name?`${res.account.name} (${res.account.email})`:(res?.account?.email||'');
        if (res?.sshReconnectRequired) {
          const reconn = await adapter.reconnectSshWindow?.(res.sshHost || '', { allowHostConnect: !res.sshUsesCustomConfig }).catch(() => ({ reconnected: false, manualReconnectRequired: true }));
          const manualReconnect = !reconn?.reconnected;
          notify?.({
            title: t('切换账号'),
            message: manualReconnect
              ? uiText(`远端凭据已切换至 ${acctLabel}，请重新连接或重开当前 SSH 窗口生效`, `Remote credentials switched to ${acctLabel}. Please reconnect or reopen this SSH window to apply.`)
              : uiText(`远端凭据已切换至 ${acctLabel}，正在重连 SSH 窗口生效`, `Remote credentials switched to ${acctLabel}. Reconnecting SSH window.`),
            tag: 'agy-account-switch'
          });
          if (manualReconnect) setSwitching(false);
          else setSwitching(true);
          return { ...res, manualReconnectRequired: manualReconnect };
        }
        const needsManual = Boolean(res?.manualRestartRequired);
        if (res?.relaunching && !needsManual) {
          setSwitching(true);
          notifySwitchRestarting(res);
        } else {
          setSwitching(false);
          if (needsManual) {
            notify?.({
              title: t('切换账号'),
              message: uiText(`凭据已切换至 ${acctLabel}，请手动重启 Antigravity 生效`, `Credentials switched to ${acctLabel}. Please restart Antigravity manually.`),
              tag: 'agy-account-switch'
            });
          }
        }
        return res;
      } catch (error) {
        setSwitching(false);
        throw error;
      }
    }
    let addLoginCancelled = false;
    function cancelAccountLogin() {
      addLoginCancelled = true;
      return adapter.cancelAccountLogin?.();
    }
    async function startAddAccount(pendingAlias=''){
      cancelAutoSwitch();
      addLoginCancelled = false;
      const prevEmail = String(adapter.capabilities?.()?.email || '').trim().toLowerCase();
      const prep = await request('accounts.prepareAdd',{pendingAlias});
      const prevCredHash = typeof prep?.prevCredHash === 'string' ? prep.prevCredHash : '';
      const prevRefreshHash = typeof prep?.prevRefreshHash === 'string' ? prep.prevRefreshHash : '';
      if(!adapter.startAccountLogin)throw new Error('当前客户端不支持发起登录');
      try {
        await adapter.startAccountLogin();
      } catch (err) {
        if (addLoginCancelled) return { ok: false, cancelled: true };
        throw err;
      }
      if (addLoginCancelled) return { ok: false, cancelled: true };
      // Wait briefly for Redux userStatus to reflect the newly authenticated Google account before reading quota.
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const nextEmail = String(adapter.capabilities?.()?.email || '').trim().toLowerCase();
        if (nextEmail && nextEmail !== prevEmail) break;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      await refreshAccount(false, { allowAutoSwitch: false }).catch(()=>{});
      const cap = adapter.capabilities?.() || {};
      const nextEmail = String(cap.email || '').trim().toLowerCase();
      const activeSynced = accountsState?.accounts?.find(a => a.id === accountsState.activeId);
      if (options.multiAccount && nextEmail && (!activeSynced || activeSynced.email.toLowerCase() !== nextEmail || !activeSynced.hasCredential)) {
        const synced = await request('accounts.syncActive', {
          snapshot: { email: cap.email, name: cap.name || '', avatarUrl: cap.avatarUrl || '', tier: { id: cap.planId || '', name: cap.plan || '' }, groups: [] }
        }).catch(() => null);
        notifySwitchMismatch(synced);
        if (synced?.accounts) { accountsState = synced; emit(); }
      }
      hideProxyBanner();
      cancelAutoSwitch();
      savePendingComposerDrafts();
      setSwitching(true, { awaitingReply: true });
      try {
        const res = await request('accounts.completeAdd', {
          email: cap.email || '',
          prevEmail,
          prevCredHash,
          prevRefreshHash,
          relaunch: true
        });
        if (res?.accounts) {
          applyAccountsSnapshot(res);
        } else {
          await loadAccounts().catch(()=>{});
        }
        mount();emit();
        if (res?.sshReconnectRequired) {
          const reconn = await adapter.reconnectSshWindow?.(res.sshHost || '', { allowHostConnect: !res.sshUsesCustomConfig }).catch(() => ({ reconnected: false, manualReconnectRequired: true }));
          const manualReconnect = !reconn?.reconnected;
          const acctLabel = res.account?.name ? `${res.account.name} (${res.account.email})` : (res.account?.email || cap.email || '');
          notify?.({
            title: t('添加账号'),
            message: manualReconnect
              ? uiText(`已保存远端账号 ${acctLabel}，请重新连接或重开当前 SSH 窗口生效`, `Saved remote account ${acctLabel}. Please reconnect or reopen this SSH window to apply.`)
              : uiText(`已保存远端账号 ${acctLabel}，正在重连 SSH 窗口生效`, `Saved remote account ${acctLabel}. Reconnecting SSH window.`),
            tag: 'agy-account-add'
          });
          if (manualReconnect) setSwitching(false);
          else setSwitching(true);
          return { ...res, manualReconnectRequired: manualReconnect };
        }
        if (res?.relaunching || res?.manualRestartRequired) {
          const acctLabel = res.account?.name ? `${res.account.name} (${res.account.email})` : (res.account?.email || cap.email || '');
          notify?.({
            title: t('添加账号'),
            message: res.manualRestartRequired
              ? uiText(`已保存 ${acctLabel}，请手动重启 Antigravity 以避免旧账号后台刷新导致回退`, `Saved ${acctLabel}. Please restart Antigravity manually to prevent reverting to the previous account`)
              : uiText(`已保存 ${acctLabel}，正在重启 Antigravity 生效`, `Saved ${acctLabel}. Restarting Antigravity to apply`),
            tag: 'agy-account-add'
          });
        }
        setSwitching(Boolean(res?.relaunching && !res?.manualRestartRequired));
        return res || { ok: true };
      } catch (error) {
        setSwitching(false);
        throw error;
      }
    }
    async function renameAccount(accountId,alias){
      const res=await request('accounts.rename',{accountId,alias});
      applyAccountsSnapshot(res);
      mount();emit();return res;
    }
    async function setAccountDisabled(accountId,disabled){
      const res=await request('accounts.setDisabled',{accountId,disabled});
      applyAccountsSnapshot(res);
      mount();emit();return res;
    }
    async function reorderAccounts(orderedIds){
      const res=await request('accounts.reorder',{orderedIds});
      applyAccountsSnapshot(res);
      mount();emit();return res;
    }
    async function removeAccount(accountId){
      const res=await request('accounts.remove',{accountId});
      applyAccountsSnapshot(res);
      mount();emit();return res;
    }
    async function refreshAccountQuotas(accountId=''){
      const hasKnownAccount = Boolean(accountId && accountsState?.accounts?.some(a => a.id === accountId));
      const isGlobal = !accountId;
      const isActiveTarget = isGlobal || accountId === 'live-current' || accountId === accountsState?.activeId || !hasKnownAccount;
      let syncRes = null;
      if (isActiveTarget) syncRes = await refreshAccount(true);
      const localTargetId = isActiveTarget ? '' : accountId;
      const res = await request('accounts.refreshLocalQuotas', { accountId: localTargetId });
      applyAccountsSnapshot(res);
      mount();emit();
      if (isActiveTarget && syncRes?.credentialMismatch) {
        notify?.({
          title: t('刷新额度'),
          message: uiText('检测到系统凭据与当前显示账号不一致，已跳过同步以保护本地凭据', 'Credential mismatch detected; skipped sync to protect local credentials'),
          tag: 'agy-account-quota-refresh'
        });
        return { ...(res || {}), ok: false, synced: false, credentialMismatch: syncRes.credentialMismatchInfo || true };
      }
      if (isActiveTarget && syncRes && syncRes.synced === false && !syncRes.stale) {
        if (syncRes.syncError) throw new Error(syncRes.syncError);
        return { ...(res || {}), ok: false, synced: false };
      }
      if (!isActiveTarget || !syncRes?.stale) {
        notify?.({
          title: t('刷新额度'),
          message: isGlobal
            ? uiText('已刷新当前账号实时额度，并更新其他账号重置状态', 'Active account quota refreshed and reset windows updated')
            : isActiveTarget
              ? uiText('当前账号实时额度已刷新', 'Active account quota refreshed')
              : uiText('已按重置时间更新该账号状态，实时额度将在切入后同步', 'Reset window status updated; live quota syncs after switching to this account'),
          tag: 'agy-account-quota-refresh'
        });
      }
      return res;
    }
    async function refreshAccountCredentials(accountId=''){
      const res=await request('accounts.refreshCredentials',{accountId});
      applyAccountsSnapshot(res);
      mount();emit();
      const msg=accountId
        ?(res.account?.hasCredential?uiText('系统凭据校验有效','Credential verified'):uiText('未检测到有效凭据，请点击添加账号重新登录','Credential missing or duplicate; please sign in again'))
        :(res.invalid>0
          ?uiText(`已校验 ${res.checked} 个账号：${res.valid} 个有效，${res.invalid} 个需重新登录`,`Checked ${res.checked} accounts: ${res.valid} valid, ${res.invalid} need re-login`)
          :uiText(`全部 ${res.valid} 个账号的系统凭据均有效`,`All ${res.valid} account credentials verified`));
      notify?.({title:t('刷新凭证'),message:msg,tag:'agy-account-cred-refresh'});
      return res;
    }
    let pendingTurnJump = null;
    const openNativeSettings=()=>{document.querySelector('[data-testid="settings-button"]')?.click();};
    const openManagementTab=tabName=>{requestedTab=tabName;emit();void adapter.router?.()?.navigate?.({to:'/powertools'});};
    const consumeRequestedTab=()=>{const next=requestedTab;requestedTab='';return next;};
    const EXT_AUX_WIDTH_KEY = 'agy_powertools_ext_aux_width';
    const clampExtAuxWidth = (rawPx, containerW) => {
      const cw = Number.isFinite(containerW) && containerW > 0 ? containerW : (globalThis.innerWidth || document?.documentElement?.clientWidth || 1280);
      const maxW = Math.max(360, Math.round(cw * 0.72));
      const fallback = Math.min(maxW, Math.max(360, Math.round(Math.min(cw * 0.5, 640))));
      const parsed = Number(rawPx);
      if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
      return Math.min(maxW, Math.max(360, Math.round(parsed)));
    };
    const readExtAuxWidth = containerW => {
      try {
        const raw = globalThis.localStorage?.getItem?.(EXT_AUX_WIDTH_KEY);
        if (raw != null && raw !== '') return clampExtAuxWidth(Number(raw), containerW);
      } catch {}
      return clampExtAuxWidth(NaN, containerW);
    };
    const writeExtAuxWidth = widthPx => {
      try {
        if (Number.isFinite(widthPx) && widthPx > 0) globalThis.localStorage?.setItem?.(EXT_AUX_WIDTH_KEY, String(Math.round(widthPx)));
        else globalThis.localStorage?.removeItem?.(EXT_AUX_WIDTH_KEY);
      } catch {}
    };
    const clearAuxTabListeners = () => {
      if (auxTabBarCleanup) { try { auxTabBarCleanup(); } catch {} auxTabBarCleanup = null; }
      if (auxOverviewCleanup) { try { auxOverviewCleanup(); } catch {} auxOverviewCleanup = null; }
      if (auxTabStripEl) { auxTabStripEl.removeAttribute?.('data-agy-ext-tab-active'); auxTabStripEl = null; }
      auxTabBarEl = null;
    };
    const clearAuxPaneHostLayout = () => {
      if (auxOpenRetryTimer) { try { clearTimeout(auxOpenRetryTimer); } catch {} auxOpenRetryTimer = null; }
      if (auxPaneHostEl) {
        auxPaneHostEl.removeAttribute?.('data-agy-ext-aux-open');
        auxPaneHostEl.style?.removeProperty?.('--pt-ext-aux-w');
        auxPaneHostEl = null;
      }
      if (auxBodyHostEl) {
        auxBodyHostEl.removeAttribute?.('data-agy-ext-aux-body');
        auxBodyHostEl = null;
      }
      clearAuxTabListeners();
      auxPaneNativeWidth = 0;
      if (auxPaneResizeObserver) {
        try { auxPaneResizeObserver.disconnect(); } catch {}
        auxPaneResizeObserver = null;
      }
    };
    const unmountAuxSubagentBodyOnly = () => {
      const entry = roots.get('ext-aux-pane');
      if (entry) {
        try { entry.root.unmount(); } catch {}
        try { entry.mount.remove(); } catch {}
        roots.delete('ext-aux-pane');
      }
      if (auxBodyHostEl) {
        auxBodyHostEl.removeAttribute?.('data-agy-ext-aux-body');
        auxBodyHostEl = null;
      }
      if (auxTabStripEl) auxTabStripEl.removeAttribute?.('data-agy-ext-tab-active');
    };
    const unmountAuxSubagentPane = () => {
      unmountAuxSubagentBodyOnly();
      const tabEntry = roots.get('ext-aux-tab');
      if (tabEntry) {
        try { tabEntry.root.unmount(); } catch {}
        try { tabEntry.mount.remove(); } catch {}
        roots.delete('ext-aux-tab');
      }
      auxPaneWidth = 0;
      clearAuxPaneHostLayout();
    };
    const findNativeAuxPaneChrome = auxSplit => {
      const info = inspectAuxSplitState(auxSplit);
      const nativeAux = info.nativeAux;
      if (!nativeAux || typeof nativeAux.querySelector !== 'function') {
        return { ...info, tabBar: null, tabStrip: null, auxBody: null };
      }
      const tabBar = nativeAux.querySelector('.agy-layout-vars.border-b') || nativeAux.querySelector('[class*="border-b"]') || null;
      const tabStrip = tabBar?.querySelector?.('.overflow-x-auto') || tabBar || null;
      const auxBody = tabBar?.nextElementSibling || null;
      return { ...info, tabBar, tabStrip, auxBody };
    };
    const countNativeAuxTabs = tabStrip => {
      if (!tabStrip?.children) return 0;
      let count = 0;
      for (const child of tabStrip.children) {
        if (!child || child.dataset?.agyPowertoolsRoot) continue;
        const r = child.getBoundingClientRect?.();
        if (!r || r.width > 0 || child.textContent?.trim()) count += 1;
      }
      return count;
    };
    const safeQuery = (el, sel) => { try { return el?.querySelector?.(sel) || null; } catch { return null; } };
    const safeQueryAll = (el, sel) => { try { return typeof el?.querySelectorAll === 'function' ? [...el.querySelectorAll(sel)] : []; } catch { return []; } };
    const cancelAuxBrowserCheck = () => {
      auxBrowserCheckSeq++;
      auxBrowserCheckPending = false;
      if (auxBrowserCheckTimer) {
        try { clearTimeout(auxBrowserCheckTimer); } catch {}
        auxBrowserCheckTimer = null;
      }
    };
    const isAuxBrowserTabActive = auxBody => Boolean(safeQuery(auxBody, '[data-testid="browser-url-bar"]'));
    const AUX_CLOSE_ATTR_RE = /(?:^|[\s_-])close(?:$|[\s_-])/i;
    const AUX_CLOSE_LABEL_RE = /^\s*(?:close(?:\s+|$)|关闭|關閉)/i;
    const AUX_ACTION_ICON_TEXT_RE = /^(?:close|add|more_horiz|more_vert|menu|chevron_left|chevron_right|dock_to_right|dock_to_left|×|✕|✖|\+)$/i;
    const AUX_ACTION_LABEL_RE = /\b(?:new\s*tab|add\s*tab|open\s*new|more\s*actions?|toggle|split|collapse|expand)\b|新建标签|新建分頁|新增分頁|关闭面板|關閉面板/i;
    const AUX_BROWSER_TESTID_RE = /browser/i;
    const AUX_BROWSER_LABEL_RE = /\bbrowser\b|浏览器|瀏覽器/i;
    const AUX_BROWSER_EXACT_TEXT_RE = /^(?:browser|built-in browser|浏览器|内置浏览器|瀏覽器|內建瀏覽器|https?:\/\/\S+)$/i;
    const AUX_BROWSER_ICON_RE = /^(?:language|public|web|globe|captive_portal|travel_explore)$/i;
    const AUX_TAB_INACTIVE_CLASS_RE = /(?:^|\s)(?:text-muted-foreground|opacity-(?:50|60|65|70|75|80))(?=\s|$)/;
    const AUX_TAB_ACTIVE_CLASS_RE = /(?:^|\s)(?:bg-background|bg-card|bg-surface|bg-elevated|text-foreground|border-b-2|border-b-primary|active)(?=\s|$)/;
    const isAuxPowertoolsNode = el => Boolean(
      !el
      || el.dataset?.agyPowertoolsRoot
      || el.getAttribute?.('data-agy-powertools-root')
      || el.getAttribute?.('data-testid') === 'agy-ext-aux-tab'
      || el.closest?.('[data-agy-powertools-root], [data-testid="agy-ext-aux-tab"]')
    );
    const isAuxCloseOrActionEl = el => {
      if (!el) return true;
      const testId = String(el.getAttribute?.('data-testid') || el.dataset?.testid || '');
      const ariaLabel = String(el.getAttribute?.('aria-label') || '');
      const title = String(el.getAttribute?.('title') || el.getAttribute?.('data-pt-tip') || '');
      const cls = typeof el.className === 'string' ? el.className : '';
      const role = String(el.getAttribute?.('role') || '').toLowerCase();
      const text = String(el.textContent || '').trim();
      if (AUX_CLOSE_ATTR_RE.test(testId) || AUX_CLOSE_ATTR_RE.test(cls)) return true;
      if (role !== 'tab' && (AUX_CLOSE_LABEL_RE.test(ariaLabel) || AUX_CLOSE_LABEL_RE.test(title))) return true;
      if (role !== 'tab' && (AUX_ACTION_LABEL_RE.test(ariaLabel) || AUX_ACTION_LABEL_RE.test(title) || /new-tab|add-tab|toggle-aux|more-actions/i.test(testId))) return true;
      if (role !== 'tab' && text && AUX_ACTION_ICON_TEXT_RE.test(text)) return true;
      if (role !== 'tab' && safeQuery(el, 'svg.lucide-x, [data-icon="x"], [data-icon="close"]') && (!text || AUX_ACTION_ICON_TEXT_RE.test(text))) return true;
      return false;
    };
    const isMarkedActiveTab = el => {
      if (!el) return false;
      const check = node => {
        if (!node?.getAttribute) return false;
        if (node.getAttribute('aria-selected') === 'true') return true;
        if (node.getAttribute('data-state') === 'active') return true;
        if (node.getAttribute('data-active') === 'true' || node.getAttribute('data-active') === '1') return true;
        if (node.getAttribute('data-selected') === 'true' || node.getAttribute('data-selected') === '1') return true;
        const cur = node.getAttribute('aria-current');
        if (cur && cur !== 'false') return true;
        return false;
      };
      if (check(el)) return true;
      if (safeQuery(el, '[aria-selected="true"], [data-state="active"], [data-active="true"], [data-selected="true"], [aria-current]:not([aria-current="false"])')) return true;
      if (Array.isArray(el.children)) {
        for (const ch of el.children) { if (check(ch)) return true; }
      }
      return false;
    };
    const isStrongBrowserAuxTab = item => {
      if (!item) return false;
      const testId = String(item.getAttribute?.('data-testid') || item.dataset?.testid || '');
      if (AUX_BROWSER_TESTID_RE.test(testId)) return true;
      if (safeQuery(item, '[data-testid*="browser"]')) return true;
      if (Array.isArray(item.children)) {
        for (const ch of item.children) {
          const chTestId = String(ch?.getAttribute?.('data-testid') || ch?.dataset?.testid || '');
          if (AUX_BROWSER_TESTID_RE.test(chTestId)) return true;
        }
      }
      const ariaLabel = String(item.getAttribute?.('aria-label') || '');
      if (AUX_BROWSER_LABEL_RE.test(ariaLabel)) return true;
      const title = String(item.getAttribute?.('title') || item.getAttribute?.('data-pt-tip') || '').trim();
      if (title && AUX_BROWSER_EXACT_TEXT_RE.test(title)) return true;
      const cleanedText = String(item.textContent || '').trim().replace(/(?:\s*(?:close|×|✕|✖))+$/i, '').trim();
      if (cleanedText && AUX_BROWSER_EXACT_TEXT_RE.test(cleanedText)) return true;
      return false;
    };
    const isSoftBrowserAuxTab = item => {
      if (!item) return false;
      for (const icon of safeQueryAll(item, '.google-symbols, .material-symbols, .material-icons, [data-icon]')) {
        const iconText = String(icon.textContent || icon.getAttribute?.('data-icon') || '').trim();
        if (AUX_BROWSER_ICON_RE.test(iconText)) return true;
      }
      if (safeQuery(item, 'img[src^="http"], img[src^="data:"], img[alt*="favicon"]')) return true;
      return false;
    };
    const collectNativeAuxTabItems = tabStrip => {
      if (!tabStrip?.children) return [];
      const items = [];
      for (const child of tabStrip.children) {
        if (!child || isAuxPowertoolsNode(child)) continue;
        const nestedTabs = child.getAttribute?.('role') !== 'tab'
          ? safeQueryAll(child, '[role="tab"]').filter(el => el && !isAuxPowertoolsNode(el))
          : [];
        if (nestedTabs.length >= 2) {
          for (const tab of nestedTabs) items.push(tab);
          continue;
        }
        items.push(child);
      }
      return items;
    };
    const resolveAuxTabClickTarget = item => {
      if (!item || isAuxPowertoolsNode(item) || isAuxCloseOrActionEl(item)) return null;
      const tag = String(item.tagName || '').toUpperCase();
      const role = String(item.getAttribute?.('role') || '').toLowerCase();
      if (tag === 'BUTTON' || tag === 'A' || role === 'tab') {
        return typeof item.click === 'function' ? item : null;
      }
      const descendants = typeof item.querySelectorAll === 'function'
        ? safeQueryAll(item, '[role="tab"], button, a, [tabindex]')
        : (Array.isArray(item.children) ? [...item.children] : []);
      for (const desc of descendants) {
        if (!desc || isAuxPowertoolsNode(desc) || isAuxCloseOrActionEl(desc)) continue;
        const dTag = String(desc.tagName || '').toUpperCase();
        const dRole = String(desc.getAttribute?.('role') || '').toLowerCase();
        const dText = String(desc.textContent || '').trim();
        const dLabel = String(desc.getAttribute?.('aria-label') || desc.getAttribute?.('title') || '').trim();
        const hasTabIndex = Boolean(desc.hasAttribute?.('tabindex') || (typeof desc.tabIndex === 'number' && desc.tabIndex >= 0));
        if (!(dTag === 'BUTTON' || dTag === 'A' || dRole === 'tab' || hasTabIndex)) continue;
        if (dRole !== 'tab' && !dText && !dLabel) continue;
        if (typeof desc.click === 'function') return desc;
      }
      return typeof item.click === 'function' ? item : null;
    };
    const findAuxNonBrowserSiblingTabs = tabStrip => {
      const items = collectNativeAuxTabItems(tabStrip);
      const validTabs = [];
      for (const item of items) {
        if (!item || isAuxPowertoolsNode(item) || isAuxCloseOrActionEl(item)) continue;
        const r = item.getBoundingClientRect?.();
        const text = String(item.textContent || '').trim();
        if (r && r.width <= 0 && !text) continue;
        const target = resolveAuxTabClickTarget(item);
        if (!target) continue;
        validTabs.push({ item, target });
      }
      if (validTabs.length <= 1) return [];
      const anyExplicitActive = validTabs.some(t => isMarkedActiveTab(t.item));
      const candidates = [];
      for (const entry of validTabs) {
        if (isMarkedActiveTab(entry.item)) continue;
        if (isStrongBrowserAuxTab(entry.item) || isSoftBrowserAuxTab(entry.item)) continue;
        const cls = `${typeof entry.item.className === 'string' ? entry.item.className : ''} ${typeof entry.target.className === 'string' ? entry.target.className : ''}`;
        const looksInactive = AUX_TAB_INACTIVE_CLASS_RE.test(cls);
        const looksActive = !looksInactive && AUX_TAB_ACTIVE_CLASS_RE.test(cls);
        const score = anyExplicitActive ? 0 : (looksInactive ? -1 : looksActive ? 2 : 0);
        candidates.push({ ...entry, score });
      }
      candidates.sort((a, b) => a.score - b.score);
      return candidates.slice(0, 3).map(c => c.target);
    };
    const clickAuxTabSuppressed = target => {
      if (!target || typeof target.click !== 'function') return false;
      suppressAuxTabDeactivate = true;
      try {
        target.click();
        return true;
      } catch {
        return false;
      } finally {
        suppressAuxTabDeactivate = false;
      }
    };
    const attachAuxTabListeners = (tabBar, tabStrip) => {
      if (auxTabBarEl !== tabBar) {
        if (auxTabBarCleanup) { try { auxTabBarCleanup(); } catch {} auxTabBarCleanup = null; }
        auxTabBarEl = tabBar || null;
        if (tabBar && typeof tabBar.addEventListener === 'function') {
          const onBarClick = event => {
            if (suppressAuxTabDeactivate || !auxSubagentSelected) return;
            const target = event?.target;
            if (target?.closest?.('[data-testid="agy-ext-aux-tab"], [data-agy-powertools-root="ext-aux-tab"]')) return;
            // User clicked a native tab or the native '+' new-tab button -> show native tab, keep our tab pill!
            cancelAuxBrowserCheck();
            auxBrowserActivationMode = '';
            auxSubagentSelected = false;
            if (auxSubagentConvId && activeAuxSubagentId) {
              rememberAuxSubagentForConv(auxSubagentConvId, { sessionId: activeAuxSubagentId, selected: false, role: auxSubagentRole, status: auxSubagentStatus, closedByUser: false });
            }
            mount();
            emit();
          };
          tabBar.addEventListener('click', onBarClick, true);
          auxTabBarCleanup = () => { tabBar.removeEventListener('click', onBarClick, true); };
        }
      }
      auxTabStripEl = tabStrip || null;
      if (!auxOverviewCleanup && typeof document?.addEventListener === 'function') {
        const onDocClick = event => {
          if (suppressAuxTabDeactivate || !auxSubagentSelected) return;
          const target = event?.target;
          if (!target?.closest) return;
          if (target.closest('[data-testid="agy-external-overview-panel"]')) return;
          // Clicking native Overview items (Review/Files/Terminal/Plugins) or native subagent rows switches aux pane to native content
          if (target.closest('[data-testid^="overview-panel-row-"], [data-testid="subagent-group-collapsible"] button, [data-testid="overview-panel"] a')) {
            cancelAuxBrowserCheck();
            auxBrowserActivationMode = '';
            auxSubagentSelected = false;
            if (auxSubagentConvId && activeAuxSubagentId) {
              rememberAuxSubagentForConv(auxSubagentConvId, { sessionId: activeAuxSubagentId, selected: false, role: auxSubagentRole, status: auxSubagentStatus, closedByUser: false });
            }
            mount();
            emit();
          }
        };
        document.addEventListener('click', onDocClick, true);
        auxOverviewCleanup = () => { document.removeEventListener('click', onDocClick, true); };
      }
    };
    const inspectAuxSplitState = auxSplit => {
      const splitRect = auxSplit?.getBoundingClientRect?.();
      const splitW = splitRect && Number.isFinite(splitRect.width) && splitRect.width > 0
        ? splitRect.width
        : (Number(auxSplit?.clientWidth) || globalThis.innerWidth || document?.documentElement?.clientWidth || 1280);
      const nativeChildren = [...(auxSplit?.children || [])].filter(el => el && !el.dataset?.agyPowertoolsRoot);
      const nativeAux = nativeChildren[2] || null;
      let nativeAuxWidth = 0;
      if (nativeAux) {
        const cs = typeof getComputedStyle === 'function' ? (() => { try { return getComputedStyle(nativeAux); } catch { return null; } })() : null;
        const hidden = Boolean(cs && (cs.display === 'none' || cs.visibility === 'hidden'));
        if (!hidden) {
          const r = nativeAux.getBoundingClientRect?.();
          const rawW = r && Number.isFinite(r.width) ? r.width : (Number(nativeAux.offsetWidth) || Number(nativeAux.clientWidth) || 0);
          if (rawW > 4) {
            nativeAuxWidth = splitRect && Number.isFinite(splitRect.right) && r && Number.isFinite(r.left) && splitRect.right - r.left > 4
              ? Math.round(splitRect.right - r.left)
              : Math.round(rawW);
          }
        }
      }
      return { splitW, nativeAux, nativeAuxOpen: nativeAuxWidth > 4, nativeAuxWidth };
    };
    const applyAuxPaneLayout = (host, mountEl, isAuxSplit) => {
      if (!host || !mountEl) return;
      if (auxPaneHostEl && auxPaneHostEl !== host) clearAuxPaneHostLayout();
      auxPaneHostEl = host;
      const info = isAuxSplit
        ? inspectAuxSplitState(host)
        : {
            splitW: globalThis.innerWidth || document?.documentElement?.clientWidth || 1280,
            nativeAux: null,
            nativeAuxOpen: false,
            nativeAuxWidth: 0
          };
      auxPaneNativeWidth = info.nativeAuxOpen ? info.nativeAuxWidth : 0;
      const mode = isAuxSplit ? (info.nativeAuxOpen ? 'overlay-aux' : 'split') : 'fallback';
      const preferredW = auxPaneWidth > 0 ? clampExtAuxWidth(auxPaneWidth, info.splitW) : readExtAuxWidth(info.splitW);
      const widthPx = mode === 'overlay-aux'
        ? Math.max(240, Math.min(info.nativeAuxWidth, Math.round(info.splitW)))
        : preferredW;
      if (isAuxSplit && host.getAttribute?.('data-agy-ext-aux-open') !== mode) host.setAttribute?.('data-agy-ext-aux-open', mode);
      if (mountEl.dataset && mountEl.dataset.auxMode !== mode) mountEl.dataset.auxMode = mode;
      if (mountEl.getAttribute?.('data-aux-mode') !== mode) mountEl.setAttribute?.('data-aux-mode', mode);
      const nextFlex = mode === 'split' ? `0 0 ${widthPx}px` : '';
      const nextWidthStr = `${widthPx}px`;
      if (mountEl.style) {
        if (mountEl.style.flex !== nextFlex) mountEl.style.flex = nextFlex;
        if (mountEl.style.width !== nextWidthStr) mountEl.style.width = nextWidthStr;
      }
      if (host.style?.getPropertyValue?.('--pt-ext-aux-w') !== nextWidthStr) {
        host.style?.setProperty?.('--pt-ext-aux-w', nextWidthStr);
      }
      if (isAuxSplit && typeof globalThis.ResizeObserver === 'function' && !auxPaneResizeObserver) {
        try {
          auxPaneResizeObserver = new globalThis.ResizeObserver(() => {
            if (disposed || !activeAuxSubagentId) return;
            const current = roots.get('ext-aux-pane');
            if (current?.mount?.isConnected && auxPaneHostEl?.isConnected) {
              applyAuxPaneLayout(auxPaneHostEl, current.mount, true);
            }
          });
          auxPaneResizeObserver.observe(host);
          if (info.nativeAux) auxPaneResizeObserver.observe(info.nativeAux);
        } catch {
          auxPaneResizeObserver = null;
        }
      }
    };
    const getAuxPaneWidth = () => {
      const entry = roots.get('ext-aux-pane');
      const rect = entry?.mount?.getBoundingClientRect?.();
      if (rect && Number.isFinite(rect.width) && rect.width > 0) return Math.round(rect.width);
      const inlineW = parseFloat(entry?.mount?.style?.width || '');
      if (Number.isFinite(inlineW) && inlineW > 0) return Math.round(inlineW);
      const hostRect = auxPaneHostEl?.getBoundingClientRect?.();
      const splitW = hostRect && Number.isFinite(hostRect.width) && hostRect.width > 0
        ? hostRect.width
        : (globalThis.innerWidth || document?.documentElement?.clientWidth || 1280);
      return auxPaneWidth > 0 ? clampExtAuxWidth(auxPaneWidth, splitW) : readExtAuxWidth(splitW);
    };
    const setAuxPaneWidth = (nextWidth, { persist = false } = {}) => {
      const host = auxPaneHostEl || document.querySelector('[data-testid="aux-pane-split"]');
      const hostRect = host?.getBoundingClientRect?.();
      const splitW = hostRect && Number.isFinite(hostRect.width) && hostRect.width > 0
        ? hostRect.width
        : (globalThis.innerWidth || document?.documentElement?.clientWidth || 1280);
      const reset = nextWidth === 0 || nextWidth === null;
      let clamped = reset ? clampExtAuxWidth(NaN, splitW) : clampExtAuxWidth(nextWidth, splitW);
      const entry = roots.get('ext-aux-pane');
      const mode = entry?.mount?.dataset?.auxMode || 'split';
      if (mode === 'overlay-aux' && auxPaneNativeWidth > 4) {
        clamped = Math.max(240, Math.min(clamped, auxPaneNativeWidth));
      }
      auxPaneWidth = reset ? 0 : clamped;
      if (persist) writeExtAuxWidth(reset ? 0 : clamped);
      if (entry?.mount?.style) {
        if (mode === 'split') entry.mount.style.flex = `0 0 ${clamped}px`;
        entry.mount.style.width = `${clamped}px`;
      }
      host?.style?.setProperty?.('--pt-ext-aux-w', `${clamped}px`);
      return clamped;
    };
    const clearActiveAuxState = ({ unmount = true } = {}) => {
      cancelAuxBrowserCheck();
      suppressAuxTabDeactivate = false;
      auxBrowserActivationMode = '';
      activeAuxSubagentId = '';
      auxSubagentSelected = false;
      auxSubagentConvId = '';
      auxSubagentRole = '';
      auxSubagentStatus = 'completed';
      auxOpenedNativePane = false;
      auxSawNativeOpen = false;
      if (auxOpenRetryTimer) { try { clearTimeout(auxOpenRetryTimer); } catch {} auxOpenRetryTimer = null; }
      if (unmount) unmountAuxSubagentPane();
    };
    const ensureNativeAuxPaneOpen = () => {
      const auxSplit = document.querySelector('[data-testid="aux-pane-split"]');
      if (!auxSplit) return;
      const chrome = findNativeAuxPaneChrome(auxSplit);
      if (!chrome.nativeAuxOpen && chrome.nativeAux) {
        const toggleBtn = document.querySelector('[data-testid="toggle-aux-sidebar"]');
        if (toggleBtn && typeof toggleBtn.click === 'function') {
          auxOpenedNativePane = true;
          auxSawNativeOpen = false;
          try { toggleBtn.click(); } catch {}
          if (auxOpenRetryTimer) { try { clearTimeout(auxOpenRetryTimer); } catch {} }
          auxOpenRetryTimer = setTimeout(() => {
            auxOpenRetryTimer = null;
            if (!disposed && activeAuxSubagentId) { mount(); emit(); }
          }, 90);
        }
      }
    };
    const syncCurrentAuxMemory = () => {
      const cid = auxSubagentConvId || currentId();
      if (cid && activeAuxSubagentId) {
        rememberAuxSubagentForConv(cid, {
          sessionId: activeAuxSubagentId,
          selected: auxSubagentSelected,
          role: auxSubagentRole,
          status: auxSubagentStatus,
          closedByUser: false
        });
      }
    };
    const syncAuxSubagentForConversation = curConvRaw => {
      if (disposed || location.pathname === '/powertools' || !options.enabled || !options.externalSubagents) return false;
      const curConv = String(curConvRaw || '').trim();
      const prevConv = lastAuxConvId || auxSubagentConvId || '';
      if (curConv === prevConv) {
        if (activeAuxSubagentId && auxSubagentConvId && auxSubagentConvId !== curConv) {
          clearActiveAuxState({ unmount: true });
          return true;
        }
        return false;
      }
      const wasDockOpen = Boolean(activeAuxSubagentId);
      const wasDockSelected = Boolean(auxSubagentSelected);
      if (prevConv && activeAuxSubagentId && (!auxSubagentConvId || auxSubagentConvId === prevConv)) {
        rememberAuxSubagentForConv(prevConv, {
          sessionId: activeAuxSubagentId,
          selected: auxSubagentSelected,
          role: auxSubagentRole,
          status: auxSubagentStatus,
          closedByUser: false
        });
      }
      lastAuxConvId = curConv;
      const switchSeq = ++auxConvSwitchSeq;
      clearActiveAuxState({ unmount: true });
      if (!curConv) return true;
      const saved = auxSubagentByConv.get(curConv);
      if (saved?.closedByUser === true) return true;

      const pickFirstScopedWorker = snap => {
        const scoped = filterWorkersForConv(snap, curConv);
        return scoped.active[0] || scoped.recent[0] || null;
      };
      const activateForConv = (sid, { selected = true, role = '', status = 'completed' } = {}) => {
        if (!sid) return;
        cancelAuxBrowserCheck();
        activeAuxSubagentId = sid;
        auxSubagentSelected = Boolean(selected);
        auxBrowserActivationMode = auxSubagentSelected ? 'passive' : '';
        auxSubagentConvId = curConv;
        auxSubagentRole = String(role || '').trim();
        auxSubagentStatus = String(status || 'completed').trim() || 'completed';
        rememberAuxSubagentForConv(curConv, {
          sessionId: sid,
          selected: auxSubagentSelected,
          role: auxSubagentRole,
          status: auxSubagentStatus,
          closedByUser: false
        });
        if (auxSubagentSelected) ensureNativeAuxPaneOpen();
      };

      if (saved?.sessionId) {
        activateForConv(saved.sessionId, {
          selected: saved.selected !== false,
          role: saved.role || '',
          status: saved.status || 'completed'
        });
        void request('external.workers.status', { conversationId: curConv }, 10000).then(res => {
          if (disposed || !res?.ok || (!Array.isArray(res.active) && !Array.isArray(res.recent))) return;
          rememberExternalWorkersForConv(curConv, res);
          if (switchSeq !== auxConvSwitchSeq || currentId() !== curConv || location.pathname === '/powertools') return;
          if (activeAuxSubagentId !== saved.sessionId) return;
          const scoped = filterWorkersForConv(res, curConv);
          const all = [...scoped.active, ...scoped.recent];
          const stillThere = all.find(w => String(w?.sessionId || w?.runId || '').trim() === saved.sessionId);
          if (stillThere) {
            const nextRole = String(stillThere.role || stillThere.model || auxSubagentRole || '').trim();
            const nextStatus = String(stillThere.status || auxSubagentStatus || 'completed').trim();
            if (nextRole !== auxSubagentRole || nextStatus !== auxSubagentStatus) {
              auxSubagentRole = nextRole;
              auxSubagentStatus = nextStatus;
              syncCurrentAuxMemory();
              mount();
              emit();
            }
            return;
          }
          const replacement = all[0] || null;
          if (replacement) {
            const nextSid = String(replacement.sessionId || replacement.runId || '').trim();
            activateForConv(nextSid, {
              selected: auxSubagentSelected,
              role: replacement.role || replacement.model || '',
              status: replacement.status || 'completed'
            });
          } else {
            auxSubagentByConv.delete(curConv);
            clearActiveAuxState({ unmount: true });
          }
          mount();
          emit();
        }).catch(() => {});
        return true;
      }

      if (wasDockOpen) {
        const cached = externalWorkersByConv.get(curConv);
        const cachedFirst = cached ? pickFirstScopedWorker(cached) : null;
        if (cachedFirst) {
          const nextSid = String(cachedFirst.sessionId || cachedFirst.runId || '').trim();
          if (nextSid) {
            activateForConv(nextSid, {
              selected: wasDockSelected,
              role: cachedFirst.role || cachedFirst.model || '',
              status: cachedFirst.status || 'completed'
            });
            return true;
          }
        }
        void request('external.workers.status', { conversationId: curConv }, 10000).then(res => {
          if (disposed || !res?.ok || (!Array.isArray(res.active) && !Array.isArray(res.recent))) return;
          rememberExternalWorkersForConv(curConv, res);
          if (switchSeq !== auxConvSwitchSeq || currentId() !== curConv || location.pathname === '/powertools') return;
          if (activeAuxSubagentId || auxSubagentByConv.get(curConv)?.closedByUser) return;
          const first = pickFirstScopedWorker(res);
          const nextSid = String(first?.sessionId || first?.runId || '').trim();
          if (!nextSid) return;
          activateForConv(nextSid, {
            selected: wasDockSelected,
            role: first.role || first.model || '',
            status: first.status || 'completed'
          });
          mount();
          emit();
        }).catch(() => {});
      }
      return true;
    };
    const openExternalSubagent=(sessionId,opts={})=>{
      const sid=String(sessionId||'').trim();
      const fullscreen=Boolean(opts?.fullscreen)||location.pathname==='/powertools';
      if(fullscreen){
        clearActiveAuxState({ unmount: true });
        requestedExternalSubagentId=sid;
        if(location.pathname.startsWith('/c/'))requestedReturnPath=location.pathname;
        void adapter.router?.()?.navigate?.({to:'/powertools'});
        emit();
        return;
      }
      const curConv=currentId();
      lastAuxConvId=curConv;
      auxConvSwitchSeq++;
      cancelAuxBrowserCheck();
      activeAuxSubagentId=sid;
      auxSubagentSelected=true;
      auxBrowserActivationMode='explicit';
      auxSubagentConvId=curConv;
      auxSubagentRole=(typeof opts?.role==='string'&&opts.role.trim())?opts.role.trim():'';
      auxSubagentStatus=(typeof opts?.status==='string'&&opts.status.trim())?opts.status.trim():'completed';
      if(location.pathname.startsWith('/c/'))requestedReturnPath=location.pathname;
      if(curConv){
        rememberAuxSubagentForConv(curConv,{
          sessionId:sid,
          selected:true,
          role:auxSubagentRole,
          status:auxSubagentStatus,
          closedByUser:false
        });
      }
      ensureNativeAuxPaneOpen();
      mount();
      emit();
    };
    const applyAuxBrowserTier2Fallback = ({ explicit = false, targetSid = '', convId = '', role = '', status = 'completed' } = {}) => {
      const sid = String(targetSid || activeAuxSubagentId || '').trim();
      const cid = String(convId || auxSubagentConvId || currentId() || '').trim();
      if (explicit && sid) {
        if (cid) {
          rememberAuxSubagentForConv(cid, {
            sessionId: sid,
            selected: false,
            role: String(role || auxSubagentRole || '').trim(),
            status: String(status || auxSubagentStatus || 'completed').trim() || 'completed',
            closedByUser: false
          });
        }
        openExternalSubagent(sid, { fullscreen: true });
        return 'fullscreen';
      }
      cancelAuxBrowserCheck();
      auxBrowserActivationMode = '';
      auxSubagentSelected = false;
      syncCurrentAuxMemory();
      unmountAuxSubagentBodyOnly();
      Promise.resolve().then(() => { if (!disposed) emit(); });
      return 'deactivated';
    };
    const resolveAuxBrowserOcclusion = (chrome, auxSplit) => {
      const browserActive = isAuxBrowserTabActive(chrome?.auxBody);
      const mode = auxBrowserActivationMode;
      auxBrowserActivationMode = '';
      if (!browserActive) {
        if (auxBrowserCheckPending) cancelAuxBrowserCheck();
        return 'ok';
      }
      if (auxBrowserCheckPending && !mode) return 'pending';
      if (!mode) {
        // Steady-state: browser tab appeared externally on top of an already-mounted docked pane -> avoid broken overlay.
        return applyAuxBrowserTier2Fallback({ explicit: false });
      }
      const explicit = mode === 'explicit';
      const targetSid = activeAuxSubagentId;
      const targetConvId = auxSubagentConvId || currentId();
      const targetRole = auxSubagentRole;
      const targetStatus = auxSubagentStatus;
      const candidates = findAuxNonBrowserSiblingTabs(chrome?.tabStrip);
      if (candidates.length === 0) {
        return applyAuxBrowserTier2Fallback({
          explicit,
          targetSid,
          convId: targetConvId,
          role: targetRole,
          status: targetStatus
        });
      }

      // Tier 1: Click a sibling non-browser native tab while suppressing our capture-phase deactivation handler.
      cancelAuxBrowserCheck();
      clickAuxTabSuppressed(candidates[0]);
      const postChrome = auxSplit ? findNativeAuxPaneChrome(auxSplit) : chrome;
      if (!isAuxBrowserTabActive(postChrome?.auxBody || chrome?.auxBody)) {
        return 'ok';
      }

      // In Electron/React 18+, programmatic .click() inside an outer React event handler can batch Antigravity's
      // tab switch commit until the outer handler returns. Verify asynchronously before triggering Tier 2 fallback.
      const remaining = candidates.slice(1);
      const seq = ++auxBrowserCheckSeq;
      auxBrowserCheckPending = true;
      const isStale = () => (
        disposed
        || seq !== auxBrowserCheckSeq
        || !auxSubagentSelected
        || activeAuxSubagentId !== targetSid
        || location.pathname === '/powertools'
      );
      const checkLatest = allowRetry => {
        if (isStale()) {
          if (seq === auxBrowserCheckSeq) auxBrowserCheckPending = false;
          return;
        }
        const latestSplit = document.querySelector('[data-testid="aux-pane-split"]');
        const latestChrome = latestSplit ? findNativeAuxPaneChrome(latestSplit) : null;
        if (!latestChrome?.nativeAuxOpen || !latestChrome.auxBody || !isAuxBrowserTabActive(latestChrome.auxBody)) {
          auxBrowserCheckPending = false;
          if (auxBrowserCheckTimer) { try { clearTimeout(auxBrowserCheckTimer); } catch {} auxBrowserCheckTimer = null; }
          mount();
          emit();
          return;
        }
        if (allowRetry && remaining.length > 0) {
          const nextTarget = remaining.shift();
          clickAuxTabSuppressed(nextTarget);
          const afterNext = latestSplit ? findNativeAuxPaneChrome(latestSplit) : latestChrome;
          if (!isAuxBrowserTabActive(afterNext?.auxBody || latestChrome.auxBody)) {
            auxBrowserCheckPending = false;
            if (auxBrowserCheckTimer) { try { clearTimeout(auxBrowserCheckTimer); } catch {} auxBrowserCheckTimer = null; }
            mount();
            emit();
            return;
          }
          Promise.resolve().then(() => checkLatest(true));
          return;
        }
        if (allowRetry && typeof setTimeout === 'function') {
          auxBrowserCheckTimer = setTimeout(() => {
            auxBrowserCheckTimer = null;
            checkLatest(false);
          }, 80);
          return;
        }
        auxBrowserCheckPending = false;
        const outcome = applyAuxBrowserTier2Fallback({
          explicit,
          targetSid,
          convId: targetConvId,
          role: targetRole,
          status: targetStatus
        });
        if (outcome === 'deactivated') {
          mount();
          emit();
        }
      };
      Promise.resolve().then(() => checkLatest(true));
      return 'pending';
    };
    const closeExternalSubagent=(opts={})=>{
      const closingConv=auxSubagentConvId||currentId();
      if(closingConv&&!opts?.preserveHistory){
        rememberAuxSubagentForConv(closingConv,{
          sessionId:'',
          selected:false,
          role:'',
          status:'completed',
          closedByUser:true
        });
      }
      if(!activeAuxSubagentId&&!roots.has('ext-aux-pane')&&!roots.has('ext-aux-tab'))return;
      const shouldCloseNative=Boolean(!opts?.skipNativeToggle&&auxOpenedNativePane&&auxTabStripEl&&countNativeAuxTabs(auxTabStripEl)===0);
      clearActiveAuxState({ unmount: true });
      if(shouldCloseNative){
        const toggleBtn=document.querySelector('[data-testid="toggle-aux-sidebar"]');
        if(toggleBtn&&typeof toggleBtn.click==='function'){try{toggleBtn.click();}catch{}}
      }
      emit();
    };
    const activateAuxSubagentTab=()=>{
      if(!activeAuxSubagentId)return;
      cancelAuxBrowserCheck();
      auxSubagentSelected=true;
      auxBrowserActivationMode='explicit';
      syncCurrentAuxMemory();
      mount();
      emit();
    };
    const deactivateAuxSubagentTab=()=>{
      cancelAuxBrowserCheck();
      auxBrowserActivationMode='';
      if(!auxSubagentSelected)return;
      auxSubagentSelected=false;
      syncCurrentAuxMemory();
      mount();
      emit();
    };
    const isAuxSubagentSelected=()=>Boolean(activeAuxSubagentId&&auxSubagentSelected);
    const auxSubagentMeta=()=>({sessionId:activeAuxSubagentId,role:auxSubagentRole,status:auxSubagentStatus});
    const setAuxSubagentMeta=meta=>{
      if(!meta||typeof meta!=='object')return;
      let changed=false;
      if(typeof meta.role==='string'&&meta.role.trim()&&meta.role.trim()!==auxSubagentRole){auxSubagentRole=meta.role.trim();changed=true;}
      if(typeof meta.status==='string'&&meta.status.trim()&&meta.status.trim()!==auxSubagentStatus){auxSubagentStatus=meta.status.trim();changed=true;}
      if(changed){syncCurrentAuxMemory();mount();emit();}
    };
    const expandExternalSubagentFullscreen=sessionId=>{
      const sid=String(sessionId||activeAuxSubagentId||'').trim();
      openExternalSubagent(sid,{fullscreen:true});
    };
    const dockExternalSubagent=sessionId=>{
      const sid=String(sessionId||requestedExternalSubagentId||activeAuxSubagentId||'').trim();
      cancelAuxBrowserCheck();
      activeAuxSubagentId=sid;
      auxSubagentSelected=true;
      auxBrowserActivationMode='passive';
      requestedExternalSubagentId='';
      const target=requestedReturnPath||(lastId?`/c/${encodeURIComponent(lastId)}`:'/');
      const targetConv=target.match(/^\/c\/([a-zA-Z0-9_-]+)/)?.[1]||'';
      auxSubagentConvId=targetConv||lastId||'';
      lastAuxConvId=auxSubagentConvId;
      if(auxSubagentConvId&&sid){
        rememberAuxSubagentForConv(auxSubagentConvId,{
          sessionId:sid,
          selected:true,
          role:auxSubagentRole,
          status:auxSubagentStatus,
          closedByUser:false
        });
      }
      requestedReturnPath='';
      void adapter.router?.()?.navigate?.({to:target});
      mount();
      emit();
    };
    const selectAuxSubagent=sessionId=>{
      const sid=String(sessionId||'').trim();
      if(!sid||!activeAuxSubagentId)return;
      cancelAuxBrowserCheck();
      activeAuxSubagentId=sid;
      auxSubagentSelected=true;
      auxBrowserActivationMode='explicit';
      syncCurrentAuxMemory();
      mount();
      emit();
    };
    const activeAuxSubagent=()=>activeAuxSubagentId;
    const consumeRequestedExternalSubagent=()=>{const v=requestedExternalSubagentId;requestedExternalSubagentId='';return v;};
    const externalReturnPath=()=>requestedReturnPath;
    const returnFromPowertools=()=>{const target=requestedReturnPath||'/';requestedReturnPath='';void adapter.router?.()?.navigate?.({to:target});};
    const tryFlushPendingTurnJump=()=>{
      if(!pendingTurnJump)return false;
      if(Date.now()>pendingTurnJump.expiresAt){pendingTurnJump=null;return false;}
      if(currentId()===pendingTurnJump.conversationId&&adapter.navigateTurn?.({stepIndexStart:pendingTurnJump.stepIndexStart})){
        pendingTurnJump=null;
        return true;
      }
      return false;
    };
    const jumpToSearchHit=hit=>{
      if(!hit?.conversationId)return;
      if(Number.isInteger(hit.stepIndexStart)&&hit.stepIndexStart>=0){
        pendingTurnJump={conversationId:hit.conversationId,stepIndexStart:hit.stepIndexStart,expiresAt:Date.now()+8000};
      }
      void navigateToConversation(hit.conversationId,hit.projectId||'').then(()=>{
        if(!tryFlushPendingTurnJump()&&pendingTurnJump){
          setTimeout(()=>{if(!disposed)tryFlushPendingTurnJump();},150);
          setTimeout(()=>{if(!disposed)tryFlushPendingTurnJump();},450);
        }
      });
    };
    const isExecActive=ex=>Boolean(ex&&(ex.status===2||ex.status===4||(ex.status===1&&ex.terminationReason!==2&&![1,3,6,11].includes(ex.terminationReason)&&(ex.notFullyIdle||ex.activeSubagents?.length))));
    const isCurrentTurnRunning = () => {
      const cid = currentId();
      if (!cid) return false;
      const ex = adapter.executionState?.(cid);
      if (ex && (!ex.conversationId || ex.conversationId === cid)) return isExecActive(ex);
      const ids = adapter.runningConversationIds?.();
      return Array.isArray(ids) && ids.includes(cid);
    };
    const isTurnRunning=()=>isExecActive(adapter.executionState?.(currentId()))||((adapter.runningConversationIds?.()?.length||0)>0);
    function proxyBannerIdentity(status) {
      if (!status) return '';
      return `${status.reason || ''}:${status.configuredUrl || status.activeUrl || ''}:${status.configuredForceHttp1 ? '1' : '0'}`;
    }
    function hideProxyBanner() {
      proxyBannerCleanup?.();
      proxyBannerCleanup = null;
      proxyBannerKey = '';
      proxyBannerMode = 'prompt';
      proxyBannerMessage = '';
    }
    function dismissProxyBanner() {
      if (proxyStatus) dismissedProxyBannerKey = proxyBannerIdentity(proxyStatus);
      hideProxyBanner();
    }
    async function testProxy(proxyUrl) {
      return request('proxy.test', { proxyUrl });
    }
    async function detectProxies() {
      return request('proxy.detect', {}, 10000);
    }
    async function relaunchWithProxy({ force = false } = {}) {
      const res = await request('proxy.relaunch', { force: force === true });
      if (res?.portUnreachable) {
        setSwitching(false);
        return res;
      }
      if (res?.ok && res?.relaunching && !res?.manualRestartRequired) {
        setSwitching(true);
        cancelAutoSwitch();
        hideProxyBanner();
        return res;
      }
      setSwitching(false);
      const blockedMsg = uiText('自动重启未启动或被安全软件拦截，请手动完全退出 Antigravity 后重新打开。', 'Automatic restart did not start or was blocked by security software. Quit Antigravity completely and reopen it manually.');
      if (proxyStatus) {
        dismissedProxyBannerKey = '';
        proxyBannerKey = proxyBannerIdentity(proxyStatus);
      }
      proxyBannerMode = 'error';
      proxyBannerMessage = res?.message || res?.error || blockedMsg;
      if (proxyStatus && proxyStatus.mismatch) syncProxyBanner();
      return {
        ok: false,
        relaunching: false,
        manualRestartRequired: true,
        reason: res?.reason || 'relaunch-blocked',
        manualCommand: res?.manualCommand || '',
        message: proxyBannerMessage
      };
    }
    function syncProxyBanner() {
      if (disposed || !options.enabled || !proxyStatus || !proxyStatus.mismatch || proxyStatus.canRelaunch === false || switchingInProgress || autoSwitchTarget || proxyStatus.relaunching) {
        hideProxyBanner();
        return;
      }
      const key = proxyBannerIdentity(proxyStatus);
      if (dismissedProxyBannerKey === key) {
        hideProxyBanner();
        return;
      }
      if (typeof document?.createElement !== 'function' || !document.body) return;
      if (proxyBannerKey !== key) {
        proxyBannerMode = 'prompt';
        proxyBannerMessage = '';
      }
      proxyBannerCleanup?.();
      proxyBannerCleanup = null;
      proxyBannerKey = key;

      const en = options.language === 'en';
      const urlText = proxyStatus.configuredDisplayUrl || proxyStatus.activeDisplayUrl || '';
      const host = document.createElement('div');
      host.dataset.agyPowertoolsRoot = 'proxy-prompt-banner';
      host.dataset.testid = 'agy-proxy-prompt-banner';
      host.setAttribute('role', 'status');
      host.setAttribute('style', 'position:fixed;right:18px;bottom:18px;z-index:9150;max-width:380px;padding:12px 14px;border-radius:12px;border:1px solid var(--border);background:var(--card);color:var(--foreground);box-shadow:0 10px 28px rgba(0,0,0,.22);display:flex;flex-direction:column;gap:10px;font-size:12px');

      const msgEl = document.createElement('div');
      msgEl.setAttribute('style', 'line-height:1.5;word-break:break-word');
      if (proxyBannerMode === 'relaunching') {
        msgEl.textContent = uiText('正在重启 Antigravity…', 'Relaunching Antigravity...');
      } else if (proxyBannerMode === 'confirm-running') {
        msgEl.textContent = uiText('当前会话仍有任务正在运行，现在重启会中断本轮生成。', 'A conversation turn is still running. Relaunching now will interrupt generation.');
      } else if (proxyBannerMode === 'unreachable' || proxyBannerMode === 'error') {
        msgEl.textContent = proxyBannerMessage || uiText('代理端口尚未监听，请先启动代理软件。', 'Proxy port is not listening. Start your proxy app first.');
      } else if (proxyStatus.reason === 'needs-disable') {
        msgEl.textContent = uiText('已关闭独立代理，当前窗口仍在使用旧代理，是否重启恢复直连？', 'Proxy was disabled, but this window is still using it. Relaunch to restore direct connection?');
      } else if (proxyStatus.reason === 'config-changed') {
        msgEl.textContent = uiText(`代理配置已变更（${urlText}），是否重启 Antigravity 生效？`, `Proxy settings changed (${urlText}). Relaunch Antigravity to apply?`);
      } else {
        msgEl.textContent = uiText(`已配置独立代理（${urlText}），当前窗口尚未开启，是否重启开启？`, `Proxy (${urlText}) is configured but not active in this window. Relaunch to enable?`);
      }

      const actions = document.createElement('div');
      actions.setAttribute('style', 'display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap');
      const makeBtn = (label, primary, testId, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = label;
        btn.dataset.testid = testId;
        btn.setAttribute('style', primary
          ? 'padding:5px 11px;border-radius:7px;border:1px solid transparent;background:var(--primary);color:var(--primary-foreground,#fff);cursor:pointer;font:inherit;font-weight:var(--agy-fw-medium,500)'
          : 'padding:5px 10px;border-radius:7px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);cursor:pointer;font:inherit');
        btn.addEventListener('click', onClick);
        return btn;
      };

      const runRestart = async (force = false) => {
        if (!force && proxyBannerMode === 'prompt' && isTurnRunning()) {
          proxyBannerMode = 'confirm-running';
          syncProxyBanner();
          return;
        }
        proxyBannerMode = 'relaunching';
        syncProxyBanner();
        try {
          const res = await relaunchWithProxy({ force });
          if (res?.portUnreachable) {
            proxyBannerMode = 'unreachable';
            proxyBannerMessage = res.message || res.error || uiText('代理端口未监听，请先启动代理软件。', 'Proxy port is not listening.');
            syncProxyBanner();
          } else if (!res?.ok || !res?.relaunching || res?.manualRestartRequired) {
            proxyBannerMode = 'error';
            proxyBannerMessage = res?.message || res?.error || uiText('自动重启未启动或被安全软件拦截，请手动完全退出 Antigravity 后重新打开。', 'Automatic restart did not start or was blocked by security software. Quit Antigravity completely and reopen it manually.');
            syncProxyBanner();
          }
        } catch (error) {
          proxyBannerMode = 'error';
          proxyBannerMessage = error?.message || uiText('重启失败，请稍后重试。', 'Failed to relaunch.');
          syncProxyBanner();
        }
      };

      if (proxyBannerMode === 'prompt') {
        const primaryLabel = proxyStatus.reason === 'needs-disable'
          ? uiText('立即重启恢复', 'Relaunch now')
          : proxyStatus.reason === 'config-changed'
            ? uiText('立即重启生效', 'Relaunch to apply')
            : uiText('立即重启开启', 'Relaunch to enable');
        actions.append(
          makeBtn(uiText('本次忽略', 'Ignore for now'), false, 'agy-proxy-banner-dismiss', () => dismissProxyBanner()),
          makeBtn(primaryLabel, true, 'agy-proxy-banner-relaunch', () => { void runRestart(false); })
        );
      } else if (proxyBannerMode === 'confirm-running') {
        actions.append(
          makeBtn(uiText('取消', 'Cancel'), false, 'agy-proxy-banner-cancel', () => { proxyBannerMode = 'prompt'; syncProxyBanner(); }),
          makeBtn(uiText('仍要重启', 'Relaunch anyway'), true, 'agy-proxy-banner-force', () => { void runRestart(false); })
        );
      } else if (proxyBannerMode === 'unreachable') {
        actions.append(
          makeBtn(uiText('忽略', 'Ignore'), false, 'agy-proxy-banner-dismiss', () => dismissProxyBanner()),
          makeBtn(uiText('重试', 'Retry'), false, 'agy-proxy-banner-retry', () => { void runRestart(false); }),
          makeBtn(uiText('仍要重启', 'Relaunch anyway'), true, 'agy-proxy-banner-force', () => { void runRestart(true); })
        );
      } else if (proxyBannerMode === 'error') {
        actions.append(
          makeBtn(uiText('忽略', 'Ignore'), false, 'agy-proxy-banner-dismiss', () => dismissProxyBanner()),
          makeBtn(uiText('重试', 'Retry'), true, 'agy-proxy-banner-retry', () => { void runRestart(false); })
        );
      }

      host.append(msgEl);
      if (proxyBannerMode !== 'relaunching') host.append(actions);
      document.body.append(host);
      proxyBannerCleanup = () => { host.remove(); };
    }
    function loadProxyStatus() {
      if (loadingProxyStatus) return loadingProxyStatus;
      loadingProxyStatus = request('proxy.status').then(next => {
        if (next && typeof next === 'object') {
          proxyStatus = next;
          syncProxyBanner();
          syncUpdateBanner();
          emit();
        }
        return next;
      }).finally(() => { loadingProxyStatus = null; });
      return loadingProxyStatus;
    }
    const isMacHost = () => {
      if (typeof globalThis.__agyPlatform === 'string' && globalThis.__agyPlatform) return globalThis.__agyPlatform === 'darwin';
      return typeof navigator === 'object' && /Mac/i.test(navigator.platform || navigator.userAgent || '');
    };
    const isWindowsHost = () => {
      if (typeof globalThis.__agyPlatform === 'string' && globalThis.__agyPlatform) return globalThis.__agyPlatform === 'win32';
      return typeof navigator === 'object' && /Win/i.test(navigator.platform || navigator.userAgent || '');
    };
    function refreshMacDirectLauncher() {
      if (disposed || !isMacHost()) return Promise.resolve(null);
      if (loadingMacDirectLauncher) return loadingMacDirectLauncher;
      loadingMacDirectLauncher = request('launcher.macStatus').then(next => {
        if (!disposed && next && typeof next === 'object') {
          macDirectLauncher = next;
          emit();
        }
        return next;
      }).finally(() => { loadingMacDirectLauncher = null; });
      return loadingMacDirectLauncher;
    }
    async function createMacDirectLauncher() {
      const res = await request('launcher.macCreate');
      if (!disposed && res && typeof res === 'object') {
        macDirectLauncher = { ...(macDirectLauncher || {}), ...res };
        emit();
      }
      return res;
    }
    async function removeMacDirectLauncher() {
      const res = await request('launcher.macRemove');
      if (!disposed && res && typeof res === 'object') {
        macDirectLauncher = { ...(macDirectLauncher || {}), ...res };
        emit();
      }
      return res;
    }
    async function revealMacDirectLauncher() {
      return request('launcher.macReveal');
    }
    function refreshWindowsDirectLauncher() {
      if (disposed || !isWindowsHost()) return Promise.resolve(null);
      if (loadingWindowsDirectLauncher) return loadingWindowsDirectLauncher;
      loadingWindowsDirectLauncher = request('launcher.windowsDirectStatus').then(next => {
        if (!disposed && next && typeof next === 'object') {
          windowsDirectLauncher = next;
          emit();
        }
        return next;
      }).finally(() => { loadingWindowsDirectLauncher = null; });
      return loadingWindowsDirectLauncher;
    }
    async function createWindowsDirectLauncher() {
      const res = await request('launcher.windowsDirectCreate');
      if (!disposed && res && typeof res === 'object') {
        windowsDirectLauncher = { ...(windowsDirectLauncher || {}), ...res };
        emit();
      }
      return res;
    }
    async function removeWindowsDirectLauncher() {
      const res = await request('launcher.windowsDirectRemove');
      if (!disposed && res && typeof res === 'object') {
        windowsDirectLauncher = { ...(windowsDirectLauncher || {}), ...res };
        emit();
      }
      return res;
    }
    async function revealWindowsDirectLauncher() {
      return request('launcher.windowsDirectReveal');
    }
    const compareSemver = (a, b) => {
      const parse = value => String(value || '').trim().match(/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/i);
      const x = parse(a), y = parse(b);
      if (!x || !y) return null;
      for (let i = 1; i <= 3; i++) {
        const left = Number(x[i]), right = Number(y[i]);
        if (left !== right) return left > right ? 1 : -1;
      }
      if (!x[4] && !y[4]) return 0;
      if (!x[4]) return 1;
      if (!y[4]) return -1;
      const left = x[4].split('.'), right = y[4].split('.');
      for (let i = 0; i < Math.max(left.length, right.length); i++) {
        if (left[i] === undefined) return -1;
        if (right[i] === undefined) return 1;
        if (left[i] === right[i]) continue;
        const ln = /^\d+$/.test(left[i]), rn = /^\d+$/.test(right[i]);
        if (ln && rn) return Number(left[i]) > Number(right[i]) ? 1 : -1;
        if (ln !== rn) return ln ? -1 : 1;
        return left[i] > right[i] ? 1 : -1;
      }
      return 0;
    };
    const isSameMajor = (a, b) => {
      const ma = String(a || '').replace(/^v/i, '').split('.')[0];
      const mb = String(b || '').replace(/^v/i, '').split('.')[0];
      return Boolean(ma && mb && ma === mb);
    };
    const detectClientVersion = () => {
      if (typeof globalThis.navigator !== 'object') return '';
      return String(globalThis.navigator?.userAgent || '').match(/Antigravity\/([0-9.]+)/)?.[1] || '';
    };
    const hasPendingUpdate = () => Boolean(
      updateNotice?.status === 'available'
      && updateNotice.version
      && (!updateNotice.channel || updateNotice.channel === (options.updateChannel === 'beta' ? 'beta' : 'stable'))
      && compareSemver(updateNotice.version, version) === 1
      && updateNotice.version !== updateNotice.dismissedVersion
    );
    const extractUpdateSummary = notes => {
      const lines = String(notes || '').replace(/\r\n?/g, '\n').split('\n');
      const wantEn = !options.language.startsWith('zh-');
      let inSection = !wantEn;
      for (const raw of lines) {
        const line = raw.trim();
        if (!line) continue;
        if (/^##\s+English/i.test(line)) { inSection = wantEn; continue; }
        if (/^##\s+中文/.test(line)) { inSection = !wantEn; continue; }
        if (!inSection) continue;
        if (/^[-*+]\s+/.test(line)) {
          const clean = line
            .replace(/^[-*+]\s+/, '')
            .replace(/\*\*([^*]+)\*\*/g, '$1')
            .replace(/`([^`]+)`/g, '$1')
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            .replace(/[\u00b7\u2022\u2027\u30fb]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (clean) return clean.length > 92 ? `${clean.slice(0, 91)}…` : clean;
        }
      }
      return '';
    };
    function hideUpdateBanner() {
      updateBannerCleanup?.();
      updateBannerCleanup = null;
      updateBannerKey = '';
    }
    function dismissInstallingUpdateBanner() {
      dismissedInstallingUpdateAttemptId = updateInstallAttemptId || 1;
      hideUpdateBanner();
      emit();
    }
    function stopUpdateInstallPoll() {
      if (updateInstallPollTimer) { clearInterval(updateInstallPollTimer); updateInstallPollTimer = null; }
    }
    function startUpdateInstallPoll(targetVersion, { silent = false } = {}) {
      stopUpdateInstallPoll();
      const checkOnce = async () => {
        if (disposed) { stopUpdateInstallPoll(); return; }
        try {
          const st = await request('update.status');
          if (disposed) return;
          updateBannerInstallState = st && typeof st === 'object'
            ? (st.version ? st : { ...st, version: targetVersion })
            : st;
          if (!['preparing', 'downloading', 'verifying', 'installing'].includes(st?.status)) {
            stopUpdateInstallPoll();
            if (st?.status === 'completed') {
              notify?.({
                title: uiText('Powertools 更新完成', 'Powertools updated'),
                message: uiText(`已热更新至 v${targetVersion}，无需重启客户端`, `Updated to v${targetVersion} with no restart needed`),
                tag: 'agy-auto-update'
              });
              if (silent) {
                updateNotice = { ...(updateNotice || {}), status: 'current', version: targetVersion };
              }
            }
          }
          syncUpdateBanner();
          emit();
        } catch {}
      };
      updateInstallPollTimer = setInterval(() => { void checkOnce(); }, 900);
    }
    const isUpdateVersionChanged = (reply, error) => Boolean(
      reply?.code === 'VERSION_CHANGED'
      || (reply?.status === 'failed' && /版本信息已变化/.test(String(reply?.error || '')))
      || /版本信息已变化/.test(String(error?.message || ''))
    );
    async function installAvailableUpdate(targetVersion, { silent = false } = {}) {
      const ver = String(targetVersion || updateNotice?.version || '').trim();
      if (!ver || disposed) return null;
      updateInstallAttemptId += 1;
      dismissedInstallingUpdateAttemptId = 0;
      updateBannerInstallState = { status: 'preparing', version: ver };
      if (!silent) syncUpdateBanner();
      emit();
      try {
        const res = await request('update.install', { version: ver, clientVersion: detectClientVersion() });
        if (isUpdateVersionChanged(res, null)) {
          autoInstalledVersion = '';
          updateBannerInstallState = null;
          if (res?.latest && typeof res.latest === 'object') {
            updateNotice = res.latest;
            syncUpdateBanner();
            emit();
          } else {
            await checkForUpdateNotice({ force: true });
          }
          return res;
        }
        updateBannerInstallState = res || { status: 'preparing', version: ver };
        if (['preparing', 'downloading', 'verifying', 'installing'].includes(updateBannerInstallState.status)) {
          startUpdateInstallPoll(ver, { silent });
        }
        syncUpdateBanner();
        emit();
        return res;
      } catch (error) {
        if (isUpdateVersionChanged(null, error)) {
          autoInstalledVersion = '';
          updateBannerInstallState = null;
          await checkForUpdateNotice({ force: true });
          return updateNotice;
        }
        updateBannerInstallState = { status: 'failed', version: ver, error: error?.message || '' };
        syncUpdateBanner();
        emit();
        return updateBannerInstallState;
      }
    }
    async function dismissUpdate(targetVersion) {
      const ver = String(targetVersion || updateNotice?.version || '').trim();
      if (!ver) return null;
      updateNotice = { ...(updateNotice || {}), dismissedVersion: ver };
      dismissedInstallingUpdateAttemptId = 0;
      if (updateBannerInstallState?.status === 'failed' || updateBannerInstallState?.status === 'rolled-back') {
        updateBannerInstallState = null;
      }
      hideUpdateBanner();
      emit();
      try {
        const next = await request('update.dismiss', { version: ver });
        if (next && typeof next === 'object') {
          updateNotice = next;
          syncUpdateBanner();
          emit();
        }
        return next;
      } catch {
        return updateNotice;
      }
    }
    async function maybeAutoInstallUpdate() {
      if (disposed || !options.enabled || !options.autoInstallUpdates || !hasPendingUpdate()) return false;
      if (!updateNotice?.canInstall || !isSameMajor(version, updateNotice.version)) return false;
      if (autoInstalledVersion === updateNotice.version || switchingInProgress || isTurnRunning()) return false;
      const st = updateBannerInstallState?.status;
      if (['preparing', 'downloading', 'verifying', 'installing', 'completed'].includes(st)) return false;
      autoInstalledVersion = updateNotice.version;
      await installAvailableUpdate(updateNotice.version, { silent: true });
      return true;
    }
    function syncUpdateBanner() {
      const instStatus = updateBannerInstallState?.status || 'idle';
      const isInstalling = ['preparing', 'downloading', 'verifying', 'installing'].includes(instStatus);
      const isFailedInstall = instStatus === 'failed' || instStatus === 'rolled-back';
      const activeInstall = ['preparing', 'downloading', 'verifying', 'installing', 'failed', 'rolled-back', 'completed'].includes(instStatus)
        && updateBannerInstallState?.version
        && compareSemver(updateBannerInstallState.version, version) === 1;
      const hiddenWhileInstalling = isInstalling
        && dismissedInstallingUpdateAttemptId > 0
        && dismissedInstallingUpdateAttemptId === (updateInstallAttemptId || 1);
      const shouldShow = Boolean(
        !disposed
        && options.enabled
        && !switchingInProgress
        && !autoSwitchTarget
        && !proxyBannerKey
        && location.pathname !== '/powertools'
        && !hiddenWhileInstalling
        && ((hasPendingUpdate() && !options.autoInstallUpdates) || (activeInstall && (!options.autoInstallUpdates || isFailedInstall)))
      );
      if (!shouldShow) {
        hideUpdateBanner();
        return;
      }
      if (typeof document?.createElement !== 'function' || !document.body) return;
      const targetVer = updateNotice?.version || updateBannerInstallState?.version || '';
      const isPrerelease = Boolean(
        updateNotice?.version && updateNotice.version === targetVer
          ? updateNotice.prerelease
          : (updateBannerInstallState?.prerelease ?? updateNotice?.prerelease)
      );
      const key = `${targetVer}|${isPrerelease ? 1 : 0}|${instStatus}|${updateBannerInstallState?.error || ''}|${options.language}|${updateNotice?.clientUpgraded ? 1 : 0}`;
      if (updateBannerKey === key && updateBannerCleanup) return;
      updateBannerCleanup?.();
      updateBannerCleanup = null;
      updateBannerKey = key;

      const host = document.createElement('div');
      host.dataset.agyPowertoolsRoot = 'update-prompt-banner';
      host.dataset.testid = 'agy-update-prompt-banner';
      host.setAttribute('role', 'status');
      host.setAttribute('style', 'position:fixed;right:18px;bottom:18px;z-index:9140;width:368px;max-width:calc(100vw - 36px);padding:13px 14px;border-radius:12px;border:1px solid var(--border);background:var(--card);color:var(--foreground);box-shadow:0 10px 28px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:9px;font-size:12px');

      const head = document.createElement('div');
      head.setAttribute('style', 'display:flex;align-items:center;justify-content:space-between;gap:6px 8px;flex-wrap:wrap');
      const titleWrap = document.createElement('div');
      titleWrap.setAttribute('style', 'display:inline-flex;align-items:center;gap:7px;min-width:0;font-weight:var(--agy-fw-semibold,600);font-size:13px');
      const dot = document.createElement('span');
      const dotColor = instStatus === 'completed' ? 'var(--success)' : (instStatus === 'failed' || instStatus === 'rolled-back') ? 'var(--error)' : 'var(--muted-foreground)';
      dot.setAttribute('style', `width:7px;height:7px;border-radius:9999px;flex:none;background:${dotColor}`);
      const titleSpan = document.createElement('span');
      titleSpan.textContent = instStatus === 'completed'
        ? uiText('Powertools 更新完成', 'Powertools updated')
        : updateNotice?.clientUpgraded
          ? uiText('发现客户端适配更新', 'Compatibility update available')
          : uiText('发现 Powertools 新版本', 'Powertools update available');
      titleWrap.append(dot, titleSpan);

      const verPill = document.createElement('span');
      verPill.dataset.testid = 'agy-update-banner-version';
      verPill.setAttribute('style', 'flex:none;font-size:11px;font-weight:var(--agy-fw-medium,500);font-variant-numeric:tabular-nums;padding:1px 7px;border-radius:9999px;background:color-mix(in srgb,var(--secondary) 85%,transparent);color:var(--muted-foreground);border:1px solid color-mix(in srgb,var(--border) 85%,transparent);white-space:nowrap');
      verPill.textContent = `v${version} -> v${targetVer}`;
      if (isPrerelease || isInstalling) {
        const headRight = document.createElement('div');
        headRight.setAttribute('style', 'display:inline-flex;align-items:center;gap:5px;flex:none;margin-left:auto');
        headRight.append(verPill);
        if (isPrerelease) {
          const betaTag = document.createElement('span');
          betaTag.dataset.testid = 'agy-update-banner-beta';
          betaTag.setAttribute('style', 'flex:none;display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:9999px;font-size:10px;line-height:1;font-weight:var(--agy-fw-semibold,600);letter-spacing:.02em;background:color-mix(in srgb,var(--warning) 14%,transparent);color:var(--warning);border:1px solid color-mix(in srgb,var(--warning) 34%,transparent);white-space:nowrap');
          betaTag.textContent = 'Beta';
          headRight.append(betaTag);
        }
        if (isInstalling) {
          const closeLabel = uiText('关闭', 'Close');
          const closeBtn = document.createElement('button');
          closeBtn.type = 'button';
          closeBtn.textContent = '×';
          closeBtn.dataset.testid = 'agy-update-banner-close';
          closeBtn.setAttribute('aria-label', closeLabel);
          closeBtn.setAttribute('title', closeLabel);
          closeBtn.setAttribute('style', 'display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border-radius:6px;border:1px solid color-mix(in srgb,var(--border) 85%,transparent);background:color-mix(in srgb,var(--secondary) 65%,transparent);color:var(--muted-foreground);cursor:pointer;font:inherit;font-size:14px;line-height:1');
          closeBtn.addEventListener('click', () => { dismissInstallingUpdateBanner(); });
          headRight.append(closeBtn);
        }
        head.append(titleWrap, headRight);
      } else {
        head.append(titleWrap, verPill);
      }

      const msgEl = document.createElement('div');
      msgEl.setAttribute('style', 'line-height:1.5;color:var(--muted-foreground);word-break:break-word');
      const progressText = {
        preparing: uiText('正在准备更新…', 'Preparing update…'),
        downloading: uiText('正在下载更新包…', 'Downloading package…'),
        verifying: uiText('正在校验文件完整性…', 'Verifying package checksum…'),
        installing: uiText('正在安装新版本…', 'Installing update…')
      };
      if (progressText[instStatus]) {
        msgEl.textContent = progressText[instStatus];
      } else if (instStatus === 'completed') {
        msgEl.textContent = uiText(`已安装 v${targetVer}，伴生进程正在重载生效，无需重启客户端。`, `Installed v${targetVer}. Reloading automatically without restarting the client.`);
      } else if (instStatus === 'failed' || instStatus === 'rolled-back') {
        const baseErr = instStatus === 'rolled-back'
          ? uiText('更新失败，已回滚至当前版本。', 'Update failed and rolled back.')
          : uiText('更新失败，请稍后重试或前往发布页下载。', 'Update failed. Retry or download from the release page.');
        msgEl.textContent = updateBannerInstallState?.error ? `${baseErr} (${updateBannerInstallState.error})` : baseErr;
      } else {
        const summary = extractUpdateSummary(updateNotice?.notes);
        msgEl.textContent = summary || uiText('包含问题修复与客户端适配更新，支持热更新，无需重启客户端。', 'Includes fixes and client compatibility updates with in-place hot update.');
      }

      const actions = document.createElement('div');
      actions.setAttribute('style', 'display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;padding-top:1px');
      const makeBtn = (label, variant, testId, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = label;
        btn.dataset.testid = testId;
        btn.setAttribute('style', variant === 'primary'
          ? 'padding:5px 11px;border-radius:7px;border:1px solid transparent;background:var(--primary);color:var(--primary-foreground,#fff);cursor:pointer;font:inherit;font-weight:var(--agy-fw-medium,500)'
          : variant === 'secondary'
            ? 'padding:5px 10px;border-radius:7px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);cursor:pointer;font:inherit'
            : 'padding:5px 8px;border-radius:7px;border:1px solid transparent;background:transparent;color:var(--muted-foreground);cursor:pointer;font:inherit');
        btn.addEventListener('click', onClick);
        return btn;
      };

      if (!isInstalling && instStatus !== 'completed') {
        actions.append(
          makeBtn(uiText('忽略此版本', 'Skip version'), 'ghost', 'agy-update-banner-dismiss', () => { void dismissUpdate(targetVer); }),
          makeBtn(uiText('更新说明', 'Release notes'), 'secondary', 'agy-update-banner-notes', () => { openUpdateSettings(); })
        );
        if (updateNotice?.canInstall) {
          actions.append(
            makeBtn(
              (instStatus === 'failed' || instStatus === 'rolled-back') ? uiText('重试更新', 'Retry') : uiText('立即更新', 'Update now'),
              'primary',
              'agy-update-banner-install',
              () => { void installAvailableUpdate(targetVer); }
            )
          );
        } else if (updateNotice?.releaseUrl) {
          actions.append(
            makeBtn(uiText('查看发布页', 'View release'), 'primary', 'agy-update-banner-release', () => {
              try { window.open(updateNotice.releaseUrl, '_blank', 'noopener,noreferrer'); } catch {}
            })
          );
        }
      } else if (instStatus === 'completed') {
        actions.append(
          makeBtn(uiText('知道了', 'Done'), 'secondary', 'agy-update-banner-done', () => {
            dismissedInstallingUpdateAttemptId = 0;
            updateBannerInstallState = null;
            updateNotice = { ...(updateNotice || {}), status: 'current', version: targetVer };
            hideUpdateBanner();
            emit();
          })
        );
      }

      host.append(head, msgEl);
      if (actions.children.length > 0) host.append(actions);
      document.body.append(host);
      updateBannerCleanup = () => { host.remove(); };
    }
    function checkForUpdateNotice({ force = false } = {}) {
      if (disposed) return Promise.resolve(null);
      if (loadingUpdateCheck && !force) return loadingUpdateCheck;
      const seq = ++updateCheckSeq;
      const reqPromise = request('update.autoCheck', { clientVersion: detectClientVersion(), force: force === true })
        .then(next => {
          if (disposed || seq !== updateCheckSeq || !next || typeof next !== 'object') return next;
          const activeChannel = options.updateChannel === 'beta' ? 'beta' : 'stable';
          if (next.channel && next.channel !== activeChannel) return next;
          updateNotice = next;
          if (options.autoInstallUpdates) void maybeAutoInstallUpdate();
          syncUpdateBanner();
          emit();
          return next;
        })
        .catch(() => null)
        .finally(() => { if (loadingUpdateCheck === reqPromise) loadingUpdateCheck = null; });
      loadingUpdateCheck = reqPromise;
      return reqPromise;
    }
    const DASHBOARD_QUOTA_STALE_MS = 15000;
    const loadDashboard = (force = false, { refreshQuota = true } = {}) => {
      const isForce = Boolean(force);
      const nowMs = Date.now();
      const shouldForceQuota = Boolean(isForce);
      const shouldRefreshQuota = Boolean(isForce || !account || nowMs - lastAccountAt > DASHBOARD_QUOTA_STALE_MS);
      if (options.enabled && refreshQuota && shouldRefreshQuota) {
        void refreshAccount(shouldForceQuota).catch(() => null);
      }
      if (loadingDashboard && (!isForce || loadingDashboardForce)) return loadingDashboard;
      const seq = ++dashboardReqSeq;
      const cap = adapter.capabilities?.() || {};
      const reqPromise = request('dashboard', { force: isForce, accountKey: cap.email || '' }).then(data => {
        if (seq === dashboardReqSeq) {
          const fxChanged = adoptFxRate(data?.fxRate, { rates: data?.fxRates });
          dashboard = data;
          if (fxChanged && activeCurrencyCode() !== 'USD') mount();
          emit();
        }
        return data;
      }).finally(() => {
        if (loadingDashboard === reqPromise) {
          loadingDashboard = null;
          loadingDashboardForce = false;
        }
      });
      loadingDashboard = reqPromise;
      loadingDashboardForce = isForce;
      return reqPromise;
    };
    const setBeamPreview = next => {
      beamPreview = Boolean(next && options.enabled && options.composerWorkingBeam);
      mount();
      emit();
    };
    const setSidebarBeamPreview = next => {
      sidebarBeamPreview = Boolean(next && options.enabled && (options.sidebarRunningBeam || options.sidebarRunningGroup));
      sidebarMonitor?.sync?.(true);
      mount();
      emit();
    };
    const openUpdateSettings = () => {
      expandUpdateNotes = true;
      scrollToAbout = true;
      hideUpdateBanner();
      openManagementTab('settings');
    };
    const activeQuotaTone = () => {
      const q = resolveComposerQuota('', options.composerQuotaHaloWindow);
      if (!q) return '';
      const pct = Math.max(0, Math.min(100, q.fraction * 100));
      return pct < 20 ? 'critical' : pct < 50 ? 'warning' : 'ok';
    };
    const panelBindings = {
      ...(typeof k0 !== 'undefined' ? { k0 } : {}),
      ...(typeof HC !== 'undefined' ? { HC } : {}),
      ...(typeof IC !== 'undefined' ? { IC } : {}),
      ...(typeof JC !== 'undefined' ? { JC } : {}),
      ...(typeof Uy !== 'undefined' ? { Uy } : {}),
      ...(typeof dq !== 'undefined' ? { dq } : {}),
      ...(globalThis.__agyNativeBindings && typeof globalThis.__agyNativeBindings === 'object' ? globalThis.__agyNativeBindings : {})
    };
    const panels = globalThis.__agyPanels?.({ adapter, motion, bindings: panelBindings, t, version, defaults, project:globalThis.__agyProject, platform:typeof globalThis.__agyPlatform==='string'?globalThis.__agyPlatform:'', state:()=>state||lastConversation, options:()=>options, fxRate:()=>currentFxRate(), fxRates:()=>currentFxRates(), account:()=>account, accountFetchedAt:()=>accountFetchedAt||null, accounts:()=>accountsState, proxyStatus:()=>proxyStatus, macDirectLauncher:()=>macDirectLauncher, windowsDirectLauncher:()=>windowsDirectLauncher,
      currentState:()=>state?.conversationId===currentId()?state:null,
      beamPreview:()=>beamPreview, setBeamPreview,
      sidebarBeamPreview:()=>sidebarBeamPreview, setSidebarBeamPreview,
      quotaTone:activeQuotaTone,
      updateNotice:()=>updateNotice, updateInstallState:()=>updateBannerInstallState,
      consumeExpandUpdateNotes:()=>{const next=expandUpdateNotes;expandUpdateNotes=false;return next;},
      consumeScrollToAbout:()=>{const next=scrollToAbout;scrollToAbout=false;return next;},
      openUpdateSettings,
      syncUpdateNotice:next=>{if(next===null){updateCheckSeq+=1;loadingUpdateCheck=null;updateNotice=null;syncUpdateBanner();emit();}else if(next&&typeof next==='object'){updateNotice=next;syncUpdateBanner();emit();}},
      syncUpdateResult:res=>{if(res&&['available','current'].includes(res.status)){const sameChannel=!res.channel||!updateNotice?.channel||res.channel===updateNotice.channel;updateNotice={...res,prerelease:Boolean(res.prerelease),dismissedVersion:res.dismissedVersion??(sameChannel?(updateNotice?.dismissedVersion||''):'')};syncUpdateBanner();emit();}},
      dismissUpdate, installAvailableUpdate, checkForUpdateNotice,
      loginSession:()=>adapter.loginSession?.()||{active:false,authUrl:'',mode:'none',canSwitchToAuthCode:false},
      onLoginSessionChange:cb=>adapter.onLoginSessionChange?.(cb),
      switchLoginToAuthCode:(opts={openBrowser:false})=>adapter.switchAccountLoginToAuthCode?adapter.switchAccountLoginToAuthCode({openBrowser:Boolean(opts?.openBrowser)}):Promise.resolve({active:false,authUrl:'',mode:'none',canSwitchToAuthCode:false}),
      submitLoginAuthCode:(code='')=>adapter.submitAccountLoginAuthCode?adapter.submitAccountLoginAuthCode(code):Promise.resolve({accepted:false,retryError:''}),
      cancelAccountLogin,
      dashboard:()=>dashboard, estimates:()=>estimates, capabilities:()=>adapter.capabilities?.(), settingsError:()=>settingsError, customFontError:()=>describeFontError(fontSaveError||customFontError), customFontNotice:()=>customFontAccessError?uiText(`系统字体列表读取失败（${describeFontError(customFontAccessError)}），当前字体已通过字形检测。`,`The system font list could not be read (${describeFontError(customFontAccessError)}); this font passed glyph detection.`):'', loadLocalFonts, fontInfo, refreshState:refresh, change:changeSettings, resetSettings: async () => {
        try {
          const prevPricingMode = options.pricingMode;
          const prevIncludeCliUsage = Boolean(options.includeCliUsage);
          const prevSharedQuotaPool = Boolean(options.syncSharedQuotaPool);
          const prevUpdateChannel = options.updateChannel === 'beta' ? 'beta' : 'stable';
          const prevProxy = `${options.proxyEnabled}|${options.proxyUrl}|${options.proxyBypass}|${options.proxyForceHttp1}`;
          const cssActiveSeqBefore = hostCustomCssActiveSeq;
          const cssThemeSeqBefore = hostCustomCssThemeSeq;
          let next;
          try { next = await request('settings.reset'); } catch { next = await request('settings.set', { settings: defaults }); }
          await acceptSettings(next, { cssActiveSeqBefore, cssThemeSeqBefore });
          fontSaveError = null; customFontKey = '';
          applyOptions(); settingsError = ''; mount();
          if (Boolean(options.includeCliUsage) !== prevIncludeCliUsage) {
            void loadDashboard(true, { refreshQuota: false }).catch(() => {});
          } else if (options.pricingMode !== prevPricingMode || Boolean(options.syncSharedQuotaPool) !== prevSharedQuotaPool) {
            void loadDashboard(false, { refreshQuota: needsBackgroundQuotaSync() }).catch(() => {});
          }
          if (options.pricingMode !== prevPricingMode || Boolean(options.syncSharedQuotaPool) !== prevSharedQuotaPool) {
            if (account?.groups?.length) {
              const cap = adapter.capabilities?.() || {};
              const groups = serializeQuotaGroups(account.groups);
              void request('quota.observe', { groups, accountKey: cap.email || '' }).then(obsReply => {
                if (obsReply?.estimates && !disposed) {
                  estimates = obsReply.estimates;
                  emit();
                }
              }).catch(() => {});
            }
            void refresh();
          }
          if (`${options.proxyEnabled}|${options.proxyUrl}|${options.proxyBypass}|${options.proxyForceHttp1}` !== prevProxy) {
            void loadProxyStatus().catch(() => {});
          }
          if ((options.updateChannel === 'beta' ? 'beta' : 'stable') !== prevUpdateChannel) {
            updateCheckSeq += 1;
            loadingUpdateCheck = null;
            updateNotice = null;
            autoInstalledVersion = '';
            if (!['preparing', 'downloading', 'verifying', 'installing'].includes(updateBannerInstallState?.status)) {
              updateBannerInstallState = null;
            }
            syncUpdateBanner();
          }
          syncTaskbarBadge();
          emit();
        } catch (error) {
          settingsError = error.message;
          emit();
        }
      }, customCssText: () => liveCustomCss, customCssTheme: () => liveCustomCssTheme, loadCustomCss: async themeId => {
        const payload = typeof themeId === 'string' && themeId ? { themeId } : {};
        const res = await request('customCss.get', payload);
        return adoptCustomCssReply(res);
      }, saveCustomCss: async (css, themeId) => {
        const payload = { css: String(css ?? '') };
        if (typeof themeId === 'string' && themeId) payload.themeId = themeId;
        const res = await request('customCss.set', payload);
        return adoptCustomCssReply(res);
      }, createCustomCssTheme: async name => {
        const payload = name && typeof name === 'object'
          ? { name: String(name.name ?? ''), ...(typeof name.css === 'string' ? { css: name.css } : {}) }
          : { name: String(name ?? '') };
        const res = await request('customCss.createTheme', payload);
        return adoptCustomCssReply(res, { updateSettingsTheme: true });
      }, deleteCustomCssTheme: async id => {
        const themeId = id && typeof id === 'object' ? String(id.themeId ?? id.id ?? '') : String(id ?? '');
        const res = await request('customCss.deleteTheme', { themeId });
        return adoptCustomCssReply(res, { updateSettingsTheme: Boolean(res?.switchedToDefault || res?.activeTheme) });
      }, resetCustomCssTheme: async id => {
        const themeId = id && typeof id === 'object' ? String(id.themeId ?? id.id ?? '') : String(id ?? '');
        const payload = themeId ? { themeId } : {};
        const res = await request('customCss.resetTheme', payload);
        return adoptCustomCssReply(res);
      }, exportSettings: async () => {
        const payload = await request('settings.export');
        const json = JSON.stringify({
          format: payload.format,
          schemaVersion: payload.schemaVersion,
          pluginVersion: payload.pluginVersion,
          exportedAt: payload.exportedAt,
          settings: payload.settings
        }, null, 2) + '\n';
        const hasBlob = typeof globalThis.Blob === 'function' && typeof globalThis.URL?.createObjectURL === 'function';
        const url = hasBlob
          ? globalThis.URL.createObjectURL(new globalThis.Blob([json], { type: 'application/json;charset=utf-8' }))
          : `data:application/json;charset=utf-8,${encodeURIComponent(json)}`;
        const link = document.createElement('a');
        link.href = url;
        link.download = 'agy-powertools-settings.json';
        if (link.style) link.style.display = 'none';
        if (document.body?.appendChild) document.body.appendChild(link);
        else document.body?.append?.(link);
        link.click?.();
        link.remove?.();
        if (url.startsWith('blob:')) setTimeout(() => { try { globalThis.URL.revokeObjectURL(url); } catch {} }, 1500);
        return { ok: true, strippedProxyAuth: Boolean(payload.strippedProxyAuth) };
      }, importSettings: async rawText => {
        const describeImportError = error => {
          const code = error?.code || '';
          switch (code) {
            case 'empty-file': return uiText('配置文件内容为空', 'Settings file is empty');
            case 'too-large': return uiText('配置文件过大，最大支持 128 KB', 'Settings file is too large (max 128 KB)');
            case 'invalid-json': return uiText('配置文件 JSON 格式无效', 'Invalid JSON in settings file');
            case 'invalid-data': return uiText('配置数据格式无效', 'Invalid settings data format');
            case 'invalid-format': return uiText('不支持的配置文件格式', 'Unsupported settings file format');
            case 'unsupported-version': return uiText('不支持的配置文件版本', 'Unsupported settings file version');
            case 'missing-settings': return uiText('配置文件缺少有效的设置项', 'Settings file is missing a valid settings object');
            case 'no-applicable-settings': return uiText('未找到可应用的有效设置项', 'No applicable settings found in file');
            default: return toTw(error?.message || '');
          }
        };
        const failImport = code => {
          const err = new Error(describeImportError({ code }));
          err.code = code;
          throw err;
        };
        if (typeof rawText !== 'string' || !rawText.trim()) failImport('empty-file');
        const byteSize = typeof globalThis.TextEncoder === 'function' ? new globalThis.TextEncoder().encode(rawText).length : rawText.length;
        if (byteSize > 128 * 1024) failImport('too-large');
        const prevPricingMode = options.pricingMode;
        const prevSharedQuotaPool = Boolean(options.syncSharedQuotaPool);
        const prevUpdateChannel = options.updateChannel === 'beta' ? 'beta' : 'stable';
        const prevProxy = `${options.proxyEnabled}|${options.proxyUrl}|${options.proxyBypass}|${options.proxyForceHttp1}`;
        const cssActiveSeqBefore = hostCustomCssActiveSeq;
        const cssThemeSeqBefore = hostCustomCssThemeSeq;
        let res;
        try {
          res = await request('settings.import', { payload: rawText });
        } catch (error) {
          const localized = new Error(describeImportError(error));
          if (error?.code) localized.code = error.code;
          throw localized;
        }
        let finalSettings = res?.settings && typeof res.settings === 'object' ? { ...res.settings } : {};
        const importedKeys = Array.isArray(res?.importedKeys) ? res.importedKeys : [];
        const importedCustomFont = importedKeys.includes('customFont');
        let missingFont = '';
        if (importedCustomFont && typeof finalSettings.customFont === 'string' && finalSettings.customFont.trim()) {
          if (fontSaveError || customFontError) installedFontFamilies = null;
          try {
            await checkCustomFont(finalSettings.customFont);
          } catch {
            missingFont = finalSettings.customFont.trim();
            try {
              const cleared = await request('settings.set', { settings: { customFont: '', customFontWeight: 0 } });
              if (cleared && typeof cleared === 'object') finalSettings = cleared;
              else finalSettings = { ...finalSettings, customFont: '', customFontWeight: 0 };
            } catch {
              finalSettings = { ...finalSettings, customFont: '', customFontWeight: 0 };
            }
          }
        }
        await acceptSettings(finalSettings, { cssActiveSeqBefore, cssThemeSeqBefore });
        if (importedCustomFont) {
          fontSaveError = null;
          customFontError = null;
          customFontKey = '';
        }
        applyOptions();
        settingsError = '';
        if (importedCustomFont) await syncCustomFont();
        mount();
        if (options.pricingMode !== prevPricingMode || Boolean(options.syncSharedQuotaPool) !== prevSharedQuotaPool) {
          void loadDashboard(true, { refreshQuota: false }).catch(() => {});
          if (account?.groups?.length) {
            const cap = adapter.capabilities?.() || {};
            const groups = serializeQuotaGroups(account.groups);
            void request('quota.observe', { groups, accountKey: cap.email || '' }).then(obsReply => {
              if (obsReply?.estimates && !disposed) {
                estimates = obsReply.estimates;
                emit();
              }
            }).catch(() => {});
          }
          void refresh();
        }
        if (`${options.proxyEnabled}|${options.proxyUrl}|${options.proxyBypass}|${options.proxyForceHttp1}` !== prevProxy) {
          dismissedProxyBannerKey = '';
          void loadProxyStatus().catch(() => {});
        } else {
          syncProxyBanner();
        }
        if ((options.updateChannel === 'beta' ? 'beta' : 'stable') !== prevUpdateChannel) {
          updateCheckSeq += 1;
          loadingUpdateCheck = null;
          updateNotice = null;
          autoInstalledVersion = '';
          if (!['preparing', 'downloading', 'verifying', 'installing'].includes(updateBannerInstallState?.status)) {
            updateBannerInstallState = null;
          }
        }
        syncUpdateBanner();
        syncTaskbarBadge();
        sidebarMonitor?.sync?.();
        syncBetaAi();
        emit();
        return {
          ok: true,
          appliedCount: res?.appliedCount || 0,
          skippedKeys: Array.isArray(res?.skippedKeys) ? res.skippedKeys : [],
          strippedProxyAuth: Boolean(res?.strippedProxyAuth),
          missingFont
        };
      }, request, loadDashboard, loadAccounts, switchAccount, startAddAccount, renameAccount, setAccountDisabled, reorderAccounts, removeAccount, refreshAccountQuotas, refreshAccountCredentials, loadProxyStatus, testProxy, detectProxies, relaunchWithProxy, dismissProxyBanner, isRemoteSsh: isRemoteSshWindow, loadSyncStatus: () => request('sync.status'), runUsageSync: async () => { const cap = adapter.capabilities?.() || {}; const res = await request('sync.run', { accountKey: cap.email || '', forceSsh: true }); await loadDashboard(true, { refreshQuota: false }).catch(() => {}); return res; }, refreshMacDirectLauncher, createMacDirectLauncher, removeMacDirectLauncher, revealMacDirectLauncher, refreshWindowsDirectLauncher, createWindowsDirectLauncher, removeWindowsDirectLauncher, revealWindowsDirectLauncher,
      betaProvidersList: () => request('beta.providersList', {}, 10000),
      betaProviderSave: payload => {
        const raw = payload && typeof payload === 'object' ? payload : {};
        const src = raw.provider && typeof raw.provider === 'object' ? raw.provider : raw;
        const providerId = typeof src.id === 'string' && src.id.trim()
          ? src.id.trim()
          : (typeof raw.providerId === 'string' ? raw.providerId.trim() : '');
        const providerObj = { ...src, ...(providerId ? { id: providerId } : {}) };
        const flat = { ...src };
        delete flat.id;
        return request('beta.providerSave', {
          ...flat,
          ...(providerId ? { providerId } : {}),
          provider: providerObj
        }, 10000);
      },
      betaProviderDelete: async id => {
        const providerId = id && typeof id === 'object'
          ? String(id.providerId ?? id.id ?? '').trim()
          : String(id ?? '').trim();
        const res = await request('beta.providerDelete', { providerId }, 10000);
        if (res?.settings && typeof res.settings === 'object') {
          options = { ...defaults, ...res.settings };
          hostCustomCssActive = undefined;
          syncCustomCss();
          emit();
        }
        return res;
      },
      betaAiListModels: payload => request('beta.aiListModels', payload || {}, 20000),
      betaAiTest: payload => request('beta.aiTest', payload || {}, 25000),
      betaListModels: payload => request('beta.aiListModels', payload || {}, 20000),
      betaTestConnection: payload => request('beta.aiTest', payload || {}, 25000),
      betaClearTranslateCache: () => request('beta.clearTranslateCache', {}, 10000).then(res => {
        if (res?.ok) betaAiCtrl?.clearTranslationMemo?.();
        return res;
      }),
      currentConversationId: () => currentId(),
      externalWorkers: () => externalWorkersSnapshot,
      externalWorkersForConversation: getExternalWorkersForConv,
      listExternalWorkers: fetchExternalWorkers,
      getExternalWorkerStatus: opts => {
        const payload = opts && typeof opts === 'object' ? { ...opts } : (opts ? { sessionId: String(opts) } : {});
        return request('external.workers.status', payload, 10000).then(res => {
          if (res?.ok && !payload.sessionId) {
            if (payload.conversationId) {
              rememberExternalWorkersForConv(payload.conversationId, res);
            } else {
              externalWorkersSnapshot = {
                ...(externalWorkersSnapshot && typeof externalWorkersSnapshot === 'object' ? externalWorkersSnapshot : {}),
                activeWorkers: Array.isArray(res.active) ? res.active : [],
                recentWorkers: Array.isArray(res.recent) ? res.recent : [],
                active: Array.isArray(res.active) ? res.active : [],
                recent: Array.isArray(res.recent) ? res.recent : []
              };
            }
          }
          return res;
        });
      },
      getExternalWorkerDetail: sessionId => request('external.workers.detail', { sessionId: String(sessionId || '') }, 10000),
      sendExternalWorkerMessage: (sessionId, prompt) => request('external.workers.send', { sessionId: String(sessionId || ''), prompt: String(prompt || '') }, 15000),
      abortExternalWorker: sessionId => {
        const id = sessionId && typeof sessionId === 'object' ? String(sessionId.sessionId ?? '').trim() : String(sessionId ?? '').trim();
        return request('external.workers.abort', { sessionId: id }, 10000);
      },
      clearExternalWorkers: opts => {
        const convId = opts && typeof opts === 'object' ? String(opts.conversationId || '').trim() : '';
        return request('external.workers.clear', convId ? { conversationId: convId } : {}, 10000).then(res => {
          if (res?.ok !== false) {
            const retainedRecent = Array.isArray(res?.recent) ? res.recent : [];
            if (convId) {
              const prev = externalWorkersByConv.get(convId);
              if (prev) rememberExternalWorkersForConv(convId, { ...prev, recent: retainedRecent });
              if (externalWorkersSnapshot && typeof externalWorkersSnapshot === 'object') {
                const retainedIds = new Set(retainedRecent.map(w => String(w?.sessionId || '')).filter(Boolean));
                const filterOutCleared = list => (Array.isArray(list) ? list : []).filter(w => {
                  const pid = String(w?.parentConversationId || '').trim();
                  const sid = String(w?.sessionId || '').trim();
                  return pid !== convId || retainedIds.has(sid);
                });
                const nextRecent = filterOutCleared(externalWorkersSnapshot.recent || externalWorkersSnapshot.recentWorkers);
                externalWorkersSnapshot = { ...externalWorkersSnapshot, recent: nextRecent, recentWorkers: nextRecent };
              }
            } else {
              externalWorkersByConv.clear();
              if (externalWorkersSnapshot && typeof externalWorkersSnapshot === 'object') {
                const nextActive = Array.isArray(res?.active) ? res.active : (externalWorkersSnapshot.active || externalWorkersSnapshot.activeWorkers || []);
                externalWorkersSnapshot = { ...externalWorkersSnapshot, active: nextActive, activeWorkers: nextActive, recent: retainedRecent, recentWorkers: retainedRecent };
              }
            }
          }
          return res;
        });
      },
      deleteExternalWorker: sessionId => {
        const id = sessionId && typeof sessionId === 'object' ? String(sessionId.sessionId ?? '').trim() : String(sessionId ?? '').trim();
        return request('external.workers.delete', { sessionId: id }, 10000);
      },
      openExternalSubagent, closeExternalSubagent, activateAuxSubagentTab, deactivateAuxSubagentTab, isAuxSubagentSelected, auxSubagentMeta, setAuxSubagentMeta, expandExternalSubagentFullscreen, dockExternalSubagent, selectAuxSubagent, activeAuxSubagent, getAuxPaneWidth, setAuxPaneWidth, consumeRequestedExternalSubagent, externalReturnPath, returnFromPowertools,
      openNativeSettings, cancelAutoSwitch, openManagementTab, consumeRequestedTab, jumpToSearchHit, isTurnRunning, navigateTurn:turn=>adapter.navigateTurn?.(turn),
      subscribe:listener=>{listeners.add(listener);return()=>listeners.delete(listener);}, revision:()=>revision });
    const currentId = () => location.pathname.match(/^\/c\/([a-zA-Z0-9_-]+)/)?.[1] || '';
    const isWindowFocused = () => (typeof document.hasFocus === 'function' ? document.hasFocus() : true);
    const unfocusedFinishedIds = new Set();
    const stateCache = new Map();
    const rememberState = (id, value) => {
      if (!id || !value) return;
      stateCache.delete(id);
      stateCache.set(id, value);
      if (stateCache.size > 32) stateCache.delete(stateCache.keys().next().value);
    };
    const extractConversationPreview = reply => {
      if (!reply || typeof reply !== 'object') return null;
      const turns = Array.isArray(reply.turns) ? reply.turns : [];
      const lastTurn = turns.length ? turns[turns.length - 1] : null;
      const prompt = String(lastTurn?.prompt || lastTurn?.promptTitle || '').trim();
      const assistantPreview = String(lastTurn?.assistantPreview || '').trim();
      const progress = reply.progress && typeof reply.progress === 'object' ? reply.progress : null;
      const progressText = progress?.status === 'running'
        ? String(progress.phaseDetail || progress.current || progress.title || '').trim()
        : '';
      const timeMs = Number(lastTurn?.completedAtMs || lastTurn?.startedAtMs || 0);
      if (!prompt && !assistantPreview && !progressText && !turns.length) return null;
      return {
        turnCount: turns.length,
        turnNumber: Number(lastTurn?.turnNumber || turns.length || 0),
        prompt: prompt.slice(0, 220),
        assistantPreview: assistantPreview.slice(0, 320),
        progressText: progressText.slice(0, 180),
        timeMs: Number.isFinite(timeMs) && timeMs > 0 ? timeMs : 0
      };
    };
    const previewInflight = new Map();
    const getCachedConversationPreview = id => {
      if (!id) return null;
      const cached = (state?.conversationId === id ? state : null) || stateCache.get(id) || null;
      return extractConversationPreview(cached);
    };
    const loadConversationPreview = id => {
      if (!id || disposed || !options.enabled) return Promise.resolve(null);
      if (previewInflight.has(id)) return previewInflight.get(id);
      const cached = (state?.conversationId === id ? state : null) || stateCache.get(id) || null;
      const knownRev = Number(cached?.stateRev || 0);
      const sshWindowAccount = isRemoteSshWindow() ? String(adapter.capabilities?.()?.email || '').trim().toLowerCase() : '';
      const task = request('state', {
        conversationId: id,
        execution: adapter.executionState?.(id),
        ...(knownRev ? { knownRev } : {}),
        ...(sshWindowAccount ? { accountKey: sshWindowAccount } : {})
      }, 6000)
        .then(reply => {
          if (reply && !reply.unchanged) {
            rememberState(id, reply);
            if (id === currentId() && state?.conversationId !== id) {
              state = reply; lastConversation = reply;
            }
            return extractConversationPreview(reply);
          }
          return extractConversationPreview(cached);
        })
        .catch(() => extractConversationPreview(cached))
        .finally(() => previewInflight.delete(id));
      previewInflight.set(id, task);
      return task;
    };
    const sidebarMonitor = typeof globalThis.__agySidebarMonitor === 'function'
      ? globalThis.__agySidebarMonitor({
          document,
          adapter,
          options: () => options,
          currentId,
          isWindowFocused,
          unfocusedFinishedIds: () => [...unfocusedFinishedIds],
          onConversationOpen: id => {
            if (id) unfocusedFinishedIds.delete(id);
            syncTaskbarBadge();
            sidebarMonitor?.sync?.();
          },
          getCachedConversationPreview,
          loadConversationPreview,
          sidebarBeamPreview: () => sidebarBeamPreview,
          quotaTone: activeQuotaTone,
          navigateToConversation,
          icon: (name, size = 14, extra) => (typeof dq === 'function' ? h(dq, { name, size, ...(extra || {}) }) : null)
        })
      : null;
    autoAllowController = typeof installAutoAllow === 'function'
      ? installAutoAllow(document, {
          getOptions: () => options,
          getOriginalText: el => localizer?.originalText?.(el) || '',
          onEvent: info => {
            const entry = { ...info, conversationId: currentId() || '' };
            autoAllowLog.push(entry);
            if (autoAllowLog.length > 50) autoAllowLog.splice(0, autoAllowLog.length - 50);
            try { console.info?.('[agy-powertools][autoAllow]', entry.event, entry.reason || entry.optionKind || '', entry.promptSummary || ''); } catch {}
            void request('autoAllow.log', { entry }).catch(() => {});
          },
          signal: signalController.signal
        })
      : null;
    function createConversationCollapseController() {
      const VIEW_SEL = '[data-testid="conversation-view"]';
      const THINKING_SEL = '[data-testid="thinking-collapsible-trigger"]';
      const THINKING_EXCLUDED_SEL = '[data-testid="subagent-tab-conversation"],[data-testid="side-question-tab-conversation"],[data-agy-powertools-root],[data-agy-ext-root]';
      const MCP_STEP_SEL = '[data-testid="mcp-tool-step"]';
      const MCP_EXCLUDED_SEL = '[data-agy-powertools-root],[data-agy-ext-root]';
      const FOLD_MUTATION_IGNORE_SEL = '[data-agy-powertools-root],[data-agy-ext-root]';
      const MCP_INTERACTIVE_SEL = 'button,a,input,textarea,select,[role="button"]';
      const MCP_ERROR_SEL = '[role="alert"],[data-testid*="error"],[data-status="error"],[data-error="true"],.text-destructive,.text-error,.text-red-500,.text-red-400,.border-destructive,.border-error,.fill-red-200,.stroke-red-600';
      const BLOCKING_OVERLAY_SEL = [
        '[data-testid="agy-quick-popover"]',
        '[data-testid="agy-context-popup"]',
        '[data-testid="agy-stats-popup"]',
        '[data-testid="agy-composer-quota-popover"]',
        '[data-testid="agy-subagent-popover"]',
        '[data-testid="agy-external-target-picker"]',
        '[data-testid="agy-external-permission-popover"]',
        '[data-testid="agy-ext-subagent-switcher-popover"]',
        '[data-testid="agy-ext-subagent-ctx-popover"]',
        '[data-testid="agy-ext-subagent-speed-popover"]',
        '[data-testid="agy-subws-perm-popover"]',
        '[data-testid="agy-account-popover"]',
        '[data-testid="agy-file-context-menu"]',
        '[data-testid="agy-media-context-menu"]',
        '[data-radix-popper-content-wrapper]',
        '[role="dialog"]',
        '[role="menu"]'
      ].join(',');
      const MCP_TERMINAL_STATUSES = new Set([3, 6, 12]);
      const WAITING_TEXT_RE = /^(?:waiting(?:\.\.\.|…)?|等待(?:确认|中)?(?:\.\.\.|…)?)$/i;

      let userCollapsedThinking = new WeakSet();
      let attemptedExpand = new WeakSet();
      let userExpandedMcp = new WeakSet();
      let attemptedCollapse = new WeakSet();
      let programmaticToggle = false;
      let observedView = null;
      let viewObserver = null;
      let overlayObserver = null;
      let listenerCleanup = null;
      let syncing = false;
      let syncQueued = false;
      let prevThinkingOn = false;
      let prevMcpOn = false;

      const isActivationKey = event => {
        if (!event || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return false;
        return event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar' || event.code === 'Space';
      };

      const hasClassToken = (el, token) => {
        if (!el) return false;
        if (el.classList?.contains?.(token)) return true;
        return typeof el.className === 'string' && el.className.split(/\s+/).includes(token);
      };

      const isElementVisible = el => {
        if (!el || el.isConnected === false) return false;
        for (let cur = el; cur; cur = cur.parentElement) {
          if (cur.isConnected === false || cur.hidden === true || cur.hasAttribute?.('hidden')) return false;
          if (hasClassToken(cur, 'hidden')) return false;
          const style = cur.style;
          if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
          const styleAttr = cur.getAttribute?.('style');
          if (typeof styleAttr === 'string' && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\b/i.test(styleAttr)) return false;
          if (typeof globalThis.getComputedStyle === 'function') {
            try {
              const cs = globalThis.getComputedStyle(cur);
              if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
            } catch {}
          }
        }
        return true;
      };

      const isOverlayVisible = el => {
        if (!isElementVisible(el)) return false;
        for (let cur = el; cur; cur = cur.parentElement) {
          if (cur.getAttribute?.('aria-hidden') === 'true') return false;
          if (cur === el && cur.getAttribute?.('data-state') === 'closed') return false;
        }
        if (el.matches?.('[data-radix-popper-content-wrapper]')) {
          const closedChild = el.querySelector?.('[data-state="closed"]');
          if (closedChild && !el.querySelector?.('[data-state="open"]')) return false;
        }
        return true;
      };

      const hasBlockingOverlay = () => {
        if (typeof document.querySelectorAll !== 'function') return false;
        const overlays = document.querySelectorAll(BLOCKING_OVERLAY_SEL) || [];
        for (const el of overlays) {
          if (isOverlayVisible(el)) return true;
        }
        return false;
      };

      const isDisabled = el => Boolean(
        !el || el.disabled === true || el.getAttribute?.('aria-disabled') === 'true' || el.hasAttribute?.('disabled')
      );

      const findReactProps = el => {
        if (!el || typeof el !== 'object') return null;
        try {
          for (const key of Object.keys(el)) {
            if (key.startsWith('__reactProps$')) {
              const props = el[key];
              if (props && typeof props === 'object' && typeof props.onClick === 'function') return props;
            }
          }
        } catch {}
        return null;
      };

      // Prefer React's direct onClick handler with a non-bubbling synthetic event so
      // Radix DismissableLayer / document outside-click listeners never close open overlays.
      const invokeToggle = el => {
        if (!el) return false;
        programmaticToggle = true;
        try {
          const reactProps = findReactProps(el);
          if (reactProps && typeof reactProps.onClick === 'function') {
            const nativeEvent = {
              type: 'click',
              target: el,
              currentTarget: el,
              bubbles: false,
              cancelable: true,
              defaultPrevented: false,
              isTrusted: false,
              preventDefault() { this.defaultPrevented = true; },
              stopPropagation() {},
              stopImmediatePropagation() {}
            };
            reactProps.onClick({
              type: 'click',
              target: el,
              currentTarget: el,
              bubbles: false,
              cancelable: true,
              defaultPrevented: false,
              isTrusted: false,
              preventDefault() { this.defaultPrevented = true; nativeEvent.defaultPrevented = true; },
              isDefaultPrevented() { return this.defaultPrevented; },
              stopPropagation() {},
              stopImmediatePropagation() {},
              isPropagationStopped() { return true; },
              nativeEvent
            });
            return true;
          }
          if (typeof el.click === 'function') {
            el.click();
            return true;
          }
          return false;
        } catch {
          return false;
        } finally {
          programmaticToggle = false;
        }
      };

      const isThinkingTarget = trigger => {
        if (!trigger || trigger.isConnected === false) return false;
        if (observedView && typeof observedView.contains === 'function' && !observedView.contains(trigger)) return false;
        if (trigger.closest?.(THINKING_EXCLUDED_SEL)) return false;
        return true;
      };

      const getMcpHeader = stepEl => {
        if (!stepEl) return null;
        if (typeof stepEl.querySelector === 'function') {
          try {
            const direct = stepEl.querySelector(':scope > [role="button"][aria-expanded]');
            if (direct) return direct;
          } catch {}
        }
        if (stepEl.children) {
          for (const child of stepEl.children) {
            if (child?.getAttribute?.('role') === 'button' && child.getAttribute?.('aria-expanded') != null) return child;
          }
        }
        return null;
      };

      const inspectMcpFiberState = stepEl => {
        if (typeof adapter.fiber !== 'function') return null;
        let node;
        try { node = adapter.fiber(stepEl); } catch { return null; }
        let found = false;
        let status = null;
        let loading = false;
        let error = false;
        let requestedInteraction = false;
        for (let depth = 0; node && depth <= 4; node = node.return, depth++) {
          const p = node.memoizedProps;
          if (!p || typeof p !== 'object') continue;
          for (const src of [p, p.step]) {
            if (!src || typeof src !== 'object') continue;
            if (status === null && typeof src.status === 'number') {
              status = src.status;
              found = true;
            }
            if ('loading' in src) {
              if (src.loading) loading = true;
              found = true;
            }
            if ('error' in src) {
              if (src.error) error = true;
              found = true;
            }
            if ('requestedInteraction' in src) {
              if (src.requestedInteraction) requestedInteraction = true;
              found = true;
            }
          }
          if (status !== null && (loading || error || requestedInteraction)) break;
        }
        return found ? { status, loading, error, requestedInteraction } : null;
      };

      const isMcpStepProtected = (stepEl, header, fiberState) => {
        if (fiberState) {
          return fiberState.status === 9
            || fiberState.status === 7
            || Boolean(fiberState.error)
            || Boolean(fiberState.requestedInteraction);
        }
        if (!header) return true;
        const stepStatus = String(stepEl.getAttribute?.('data-status') || '').trim().toLowerCase();
        if (stepStatus === 'waiting' || stepStatus === 'error' || stepStatus === 'failed') return true;
        if (stepEl.querySelector?.('input,textarea,select,form,[data-testid*="waiting"],[data-status="waiting"]')) return true;
        if (stepEl.getAttribute?.('data-error') === 'true' || header.getAttribute?.('data-error') === 'true') return true;
        if (hasClassToken(header, 'text-destructive') || hasClassToken(header, 'text-error') || stepEl.querySelector?.(MCP_ERROR_SEL)) return true;
        const descendants = stepEl.querySelectorAll?.('*') || [];
        for (const el of descendants) {
          if (!el || el === header || (header.contains?.(el) && el !== header)) continue;
          const raw = String(localizer?.originalText?.(el) || el.textContent || '').trim();
          if (raw && raw.length <= 40 && WAITING_TEXT_RE.test(raw)) return true;
        }
        return false;
      };

      const shouldAutoCollapseMcpStep = (stepEl, header) => {
        if (!header) return false;
        const fiberState = inspectMcpFiberState(stepEl);
        if (isMcpStepProtected(stepEl, header, fiberState)) return false;
        const mode = options.autoCollapseMcpMode === 'always' ? 'always' : 'done';
        if (mode === 'always') return true;
        if (fiberState) {
          return MCP_TERMINAL_STATUSES.has(fiberState.status) && !fiberState.loading;
        }
        if (hasClassToken(header, 'animate-shimmer-text') || header.querySelector?.('.animate-shimmer-text')) return false;
        const stepStatus = String(stepEl.getAttribute?.('data-status') || '').trim().toLowerCase();
        if (stepStatus === 'running' || stepStatus === 'loading') return false;
        return true;
      };

      const stopOverlayWatch = () => {
        if (overlayObserver) {
          try { overlayObserver.disconnect(); } catch {}
          overlayObserver = null;
        }
      };

      const watchOverlayDismissal = () => {
        if (overlayObserver || disposed || !observedView || typeof MutationObserver !== 'function') return;
        const root = document.body || document.documentElement;
        if (!root) return;
        overlayObserver = new MutationObserver(() => {
          if (disposed || !observedView) {
            stopOverlayWatch();
            return;
          }
          if (!hasBlockingOverlay()) {
            stopOverlayWatch();
            syncElements();
          }
        });
        overlayObserver.observe(root, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['hidden', 'style', 'class', 'aria-hidden', 'data-state']
        });
      };

      const recordUserInteraction = event => {
        if (disposed || programmaticToggle || event?.isTrusted !== true) return;
        if (event.type === 'keydown' && !isActivationKey(event)) return;
        if (event.type === 'click' && (event.defaultPrevented || (typeof event.button === 'number' && event.button !== 0))) return;
        const rawTarget = event.target;
        const targetEl = rawTarget && rawTarget.nodeType === 3 ? rawTarget.parentElement : rawTarget;
        if (!targetEl || typeof targetEl.closest !== 'function') return;

        if (options.enabled && options.autoExpandThinking) {
          const trigger = targetEl.closest(THINKING_SEL);
          if (trigger && isThinkingTarget(trigger)) {
            const expanded = trigger.getAttribute?.('aria-expanded');
            if (expanded === 'true') userCollapsedThinking.add(trigger);
            else if (expanded === 'false') userCollapsedThinking.delete(trigger);
          }
        }

        if (options.enabled && options.autoCollapseMcpTools) {
          const stepEl = targetEl.closest(MCP_STEP_SEL);
          if (stepEl && !stepEl.closest?.(MCP_EXCLUDED_SEL)) {
            const header = getMcpHeader(stepEl);
            if (header && (targetEl === header || header.contains?.(targetEl))) {
              const nestedInteractive = targetEl.closest(MCP_INTERACTIVE_SEL);
              if (nestedInteractive && nestedInteractive !== header) return;
              const expanded = header.getAttribute?.('aria-expanded');
              if (expanded === 'false') userExpandedMcp.add(stepEl);
              else if (expanded === 'true') userExpandedMcp.delete(stepEl);
            }
          }
        }
      };

      const runSyncPass = () => {
        if (disposed || !observedView || observedView.isConnected === false) return;
        if (hasBlockingOverlay()) {
          watchOverlayDismissal();
          return;
        }
        stopOverlayWatch();
        if (options.enabled && options.autoExpandThinking) {
          const triggers = observedView.querySelectorAll?.(THINKING_SEL) || [];
          for (const trigger of triggers) {
            if (!isThinkingTarget(trigger) || !isElementVisible(trigger) || isDisabled(trigger)) continue;
            const expanded = trigger.getAttribute?.('aria-expanded');
            if (expanded === 'true') {
              attemptedExpand.delete(trigger);
            } else if (expanded === 'false' && !userCollapsedThinking.has(trigger) && !attemptedExpand.has(trigger)) {
              attemptedExpand.add(trigger);
              invokeToggle(trigger);
            }
          }
        }
        if (options.enabled && options.autoCollapseMcpTools) {
          const steps = observedView.querySelectorAll?.(MCP_STEP_SEL) || [];
          for (const stepEl of steps) {
            if (!stepEl || stepEl.isConnected === false || !isElementVisible(stepEl)) continue;
            if (stepEl.closest?.(MCP_EXCLUDED_SEL)) continue;
            const header = getMcpHeader(stepEl);
            if (!header || !isElementVisible(header) || isDisabled(header)) continue;
            const expanded = header.getAttribute?.('aria-expanded');
            if (expanded === 'false') {
              attemptedCollapse.delete(stepEl);
            } else if (expanded === 'true' && !userExpandedMcp.has(stepEl) && !attemptedCollapse.has(stepEl) && shouldAutoCollapseMcpStep(stepEl, header)) {
              attemptedCollapse.add(stepEl);
              invokeToggle(header);
            }
          }
        }
      };

      const syncElements = () => {
        if (syncing) { syncQueued = true; return; }
        syncing = true;
        try {
          do {
            syncQueued = false;
            runSyncPass();
          } while (syncQueued && !disposed && observedView);
        } finally {
          syncing = false;
        }
      };

      const clearThinkingState = () => {
        userCollapsedThinking = new WeakSet();
        attemptedExpand = new WeakSet();
      };

      const clearMcpState = () => {
        userExpandedMcp = new WeakSet();
        attemptedCollapse = new WeakSet();
      };

      const disconnect = () => {
        stopOverlayWatch();
        if (viewObserver) {
          try { viewObserver.disconnect(); } catch {}
          viewObserver = null;
        }
        if (listenerCleanup) {
          try { listenerCleanup(); } catch {}
          listenerCleanup = null;
        }
        observedView = null;
        clearThinkingState();
        clearMcpState();
      };

      const isIgnoredFoldRecord = record => {
        if (!record) return true;
        const target = record.target;
        if (target && typeof target.closest === 'function' && target.closest(FOLD_MUTATION_IGNORE_SEL)) return true;
        if (record.type === 'childList') {
          const nodes = [...(record.addedNodes || []), ...(record.removedNodes || [])];
          if (nodes.length > 0 && nodes.every(n => n?.nodeType === 1 && n.matches?.(FOLD_MUTATION_IGNORE_SEL))) return true;
        }
        return false;
      };

      const attach = view => {
        if (observedView === view && viewObserver && listenerCleanup) return;
        disconnect();
        if (!view || typeof MutationObserver !== 'function') return;
        observedView = view;
        view.addEventListener?.('click', recordUserInteraction, true);
        view.addEventListener?.('keydown', recordUserInteraction, true);
        listenerCleanup = () => {
          view.removeEventListener?.('click', recordUserInteraction, true);
          view.removeEventListener?.('keydown', recordUserInteraction, true);
        };
        viewObserver = new MutationObserver(records => {
          if (disposed || !observedView) return;
          if (Array.isArray(records) && records.length > 0 && records.every(isIgnoredFoldRecord)) return;
          syncElements();
        });
        viewObserver.observe(view, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['aria-expanded']
        });
      };

      return {
        sync() {
          if (disposed) { disconnect(); return; }
          const thinkingOn = Boolean(options.enabled && options.autoExpandThinking);
          const mcpOn = Boolean(options.enabled && options.autoCollapseMcpTools);
          if (!thinkingOn && prevThinkingOn) clearThinkingState();
          if (!mcpOn && prevMcpOn) clearMcpState();
          prevThinkingOn = thinkingOn;
          prevMcpOn = mcpOn;
          if (!thinkingOn && !mcpOn) {
            if (observedView || viewObserver || overlayObserver || listenerCleanup) disconnect();
            return;
          }
          const view = document.querySelector?.(VIEW_SEL) || null;
          if (!view) {
            if (observedView || viewObserver || overlayObserver || listenerCleanup) disconnect();
            return;
          }
          attach(view);
          syncElements();
        },
        reset() {
          disconnect();
        },
        dispose() {
          disconnect();
        }
      };
    }
    conversationCollapseController = createConversationCollapseController();
    let betaAiCtrl = null, betaAiLoading = null, betaAiLoadEpoch = 0;
    function disposeBetaAi() {
      betaAiLoadEpoch++;
      betaAiLoading = null;
      if (betaAiCtrl) {
        try { betaAiCtrl.dispose?.(); } catch {}
        betaAiCtrl = null;
      }
    }
    function syncBetaAi() {
      if (!disposed && options.enabled && options.externalSubagents && !externalWorkersSnapshot && !externalWorkersInFlight) {
        void fetchExternalWorkers({ forceCodexCatalog: false }).catch(() => {});
      }
      if (disposed || !options.enabled || (!options.betaThinkingTranslate && !options.betaActivityTranslate && !options.betaComposerPredict && !options.betaPromptEnhance)) {
        disposeBetaAi();
        return;
      }
      if (betaAiCtrl) {
        try { betaAiCtrl.sync?.(); } catch {}
        return;
      }
      const mountLoaded = () => {
        if (disposed || !options.enabled || (!options.betaThinkingTranslate && !options.betaActivityTranslate && !options.betaComposerPredict && !options.betaPromptEnhance)) return;
        if (betaAiCtrl) { try { betaAiCtrl.sync?.(); } catch {} return; }
        if (typeof globalThis.__agyBetaAi?.mountBetaAi === 'function') {
          betaAiCtrl = globalThis.__agyBetaAi.mountBetaAi({
            document,
            window: typeof window !== 'undefined' ? window : globalThis,
            adapter,
            options: () => options,
            currentId,
            isTurnRunning: isCurrentTurnRunning,
            subscribe,
            request,
            enhancePrompt: params => request('beta.enhancePrompt', params || {}, 48000),
            abortEnhance: reqId => request('beta.abortEnhance', typeof reqId === 'object' && reqId ? reqId : { reqId }, 5000),
            workspaceUri: cid => adapter.workspaceUri?.(cid) || '',
            readComposerDraft: el => adapter.readComposerDraft?.(el),
            replaceComposerText: (text, el) => adapter.replaceComposerText?.(text, el) === true,
            restoreComposerSnapshot: (snap, el) => adapter.restoreComposerSnapshot?.(snap, el) === true,
            uiText,
            t
          });
          try { betaAiCtrl?.sync?.(); } catch {}
        }
      };
      if (typeof globalThis.__agyBetaAi?.mountBetaAi === 'function') {
        mountLoaded();
        return;
      }
      if (betaAiLoading) return;
      const epoch = ++betaAiLoadEpoch;
      betaAiLoading = request('beta.ensureLoaded')
        .then(() => {
          if (disposed || epoch !== betaAiLoadEpoch) return;
          mountLoaded();
        })
        .catch(() => {})
        .finally(() => {
          if (epoch === betaAiLoadEpoch) betaAiLoading = null;
        });
    }
    const composerConversationId = (model, card) =>
      adapter.composerCascadeId?.(model) || adapter.composerCascadeId?.(card) || currentId();
    const stateForConversation = cid =>
      !cid ? null : (cid === currentId() ? (state?.conversationId === cid ? state : (stateCache.get(cid) || null)) : (stateCache.get(cid) || null));
    const prefetching = new Set();
    const prefetchConversation = id => {
      if (!id || disposed || !options.enabled || prefetching.has(id) || stateCache.has(id)) return;
      prefetching.add(id);
      const sshWindowAccount = isRemoteSshWindow() ? String(adapter.capabilities?.()?.email || '').trim().toLowerCase() : '';
      void request('state', { conversationId: id, execution: adapter.executionState?.(id), ...(sshWindowAccount ? { accountKey: sshWindowAccount } : {}) })
        .then(reply => {
          rememberState(id, reply);
          if (id === currentId() && state?.conversationId !== id) {
            state = reply; lastConversation = reply;
          }
          mount(); emit();
        })
        .catch(() => {})
        .finally(() => prefetching.delete(id));
    };
    let overviewSnapshot=null, overviewNavigation=null, mountedConversationId='', outlineReadyAt=0, outlineGraceTimer=null;
    const clearOutlineGraceTimer = () => { if (outlineGraceTimer) { clearTimeout(outlineGraceTimer); outlineGraceTimer = null; } };
    const rememberOverview = event => {
      const link=event.target.closest?.('a[href^="/c/"]');
      if(!link||!options.enabled)return;
      const nextId=link.getAttribute('href')?.match(/^\/c\/([a-zA-Z0-9_-]+)/)?.[1];
      if(nextId&&event.type==='pointerdown')prefetchConversation(nextId);
      if(!options.keepOverviewOpen)return;
      const panel=adapter.overview?.();
      if(nextId&&nextId!==currentId()&&panel?.cascadeId===currentId()){
        // Capture before the native outside-click handler dismisses an overlay.
        // Preserve the pointerdown snapshot through the following click event.
        if(overviewNavigation?.id!==nextId)overviewNavigation={id:nextId,open:panel.isPanelVisible,at:Date.now()};
      }
    };
    document.addEventListener('pointerdown',rememberOverview,{capture:true,signal:signalController.signal});
    document.addEventListener('click',rememberOverview,{capture:true,signal:signalController.signal});
    let resumeEditTimer = null, resumeEditTargetId = '';
    const clearResumeEditTimer = () => { if (resumeEditTimer) { clearTimeout(resumeEditTimer); resumeEditTimer = null; } resumeEditTargetId = ''; };
    const stopOverviewNavigation=adapter.router?.()?.subscribe?.('onBeforeNavigate',event=>{
      clearResumeEditTimer();
      if(adapter.pendingEdit)adapter.suspendEdit?.();
      const id=event.toLocation?.pathname?.match(/^\/c\/([a-zA-Z0-9_-]+)/)?.[1];
      if(id)prefetchConversation(id);
      if(!options.enabled||!options.keepOverviewOpen)return;
      const panel=adapter.overview?.();
      if(id&&panel&&panel.cascadeId!==id&&!(overviewNavigation?.id===id&&Date.now()-overviewNavigation.at<5000)){
        overviewNavigation={id,open:panel.isPanelVisible,at:Date.now()};
      }
    });
    const stopResolvedNavigation=adapter.router?.()?.subscribe?.('onResolved',()=>{
      const id=currentId();
      if(id&&stateCache.has(id)){state=stateCache.get(id);lastId=id;}
      mount();
      void refresh();
    });
    let lastOverviewPinKey = '', lastOverviewPinAt = 0, overviewPinResizeTimer = null, lastOverviewPinResizeAt = 0, userClosedOverviewId = '';
    const clearOverviewPinResizeTimer = () => {
      if (overviewPinResizeTimer) { clearTimeout(overviewPinResizeTimer); overviewPinResizeTimer = null; }
    };
    document.addEventListener?.('click', e => {
      const toggleBtn = e?.target?.closest?.('[data-testid="toggle-overview-panel"]');
      if (!toggleBtn) return;
      const ov = adapter.overview?.();
      const cid = ov?.cascadeId || currentId() || '';
      if (!cid) return;
      if (ov?.isPanelVisible) userClosedOverviewId = cid;
      else if (userClosedOverviewId === cid) userClosedOverviewId = '';
    }, { capture: true, signal: signalController.signal });
    function syncOverviewPin(ovArg) {
      if (disposed || !options.enabled || !options.pinOverview) {
        lastOverviewPinKey = '';
        lastOverviewPinAt = 0;
        userClosedOverviewId = '';
        clearOverviewPinResizeTimer();
        return false;
      }
      const ov = ovArg || adapter.overview?.();
      if (!ov || !ov.cascadeId || ov.hostMounted === false || ov.presentation === 'dropdown' || ov.breakpoint !== 'small' || typeof ov.setBreakpoint !== 'function') {
        return false;
      }
      if (userClosedOverviewId && userClosedOverviewId === ov.cascadeId) return false;
      const now = Date.now();
      const pinKey = `${ov.cascadeId || ''}|${ov.breakpoint}`;
      if (pinKey === lastOverviewPinKey && now - lastOverviewPinAt < 60) return false;
      lastOverviewPinKey = pinKey;
      lastOverviewPinAt = now;
      try {
        ov.setBreakpoint('medium', ov.cascadeId);
        if (ov.overlayOpen === true && typeof ov.setOverlayOpen === 'function') {
          ov.setOverlayOpen(false);
        }
        return true;
      } catch {
        return false;
      }
    }
    let overviewLayoutMarks = [];
    let floatingOverview = null;
    const onOverviewPinResize = () => {
      updateOverviewLimit();
      if (disposed || !options.enabled || !options.pinOverview) return;
      const now = Date.now();
      if (now - lastOverviewPinResizeAt >= 80) {
        lastOverviewPinResizeAt = now;
        syncOverviewPin();
      }
      clearOverviewPinResizeTimer();
      overviewPinResizeTimer = setTimeout(() => {
        overviewPinResizeTimer = null;
        if (disposed || !options.enabled || !options.pinOverview) return;
        lastOverviewPinResizeAt = Date.now();
        syncOverviewPin();
      }, 140);
    };
    const overviewPinResizeTarget = typeof window !== 'undefined' && typeof window.addEventListener === 'function'
      ? window
      : (typeof globalThis.addEventListener === 'function' ? globalThis : null);
    if (overviewPinResizeTarget) {
      overviewPinResizeTarget.addEventListener('resize', onOverviewPinResize, { passive: true, signal: signalController.signal });
    }
    function followOverview(){
      const id=currentId(),panel=adapter.overview?.();
      if(!id||panel?.cascadeId!==id){syncOverviewPin(panel);return;}
      if(!options.enabled||!options.keepOverviewOpen){overviewNavigation=null;overviewSnapshot={id,open:panel.isPanelVisible};syncOverviewPin(panel);return;}
      if((overviewNavigation?.id===id||overviewSnapshot&&overviewSnapshot.id!==id)&&options.keepOverviewOpen){
        const carry=overviewNavigation?.id===id&&Date.now()-overviewNavigation.at<5000?overviewNavigation.open:overviewSnapshot?.open;
        overviewNavigation=null;
        if(carry&&!panel.isPanelVisible){
          if(panel.presentation==='dropdown')panel.setDropdownOpen(true);
          else if(panel.breakpoint==='small'){
            if(options.pinOverview&&typeof panel.setBreakpoint==='function'){
              if(panel.isOpen===false){
                panel.setBreakpoint('medium',panel.cascadeId);
                panel.togglePanel?.();
              }else{
                syncOverviewPin(panel);
              }
            }else{
              panel.setOverlayOpen(true);
            }
          }
          else panel.togglePanel();
        }
      }
      syncOverviewPin(panel);
      overviewSnapshot={id,open:panel.isPanelVisible||Boolean(options.pinOverview&&panel.isOpen!==false&&panel.hasContent!==false&&panel.presentation!=='dropdown')};
    }
    const stripTrailingZero = str => str.replace(/\.0+$|(\.\d*[1-9])0+$/, '$1');
    const tokens = n => {
      if (n == null || !Number.isFinite(Number(n))) return '-';
      const v = Number(n);
      const abs = Math.abs(v);
      if (options.tokenUnit === 'zh') {
        const wan = options.language === 'zh-TW' ? '萬' : '万';
        const yi = options.language === 'zh-TW' ? '億' : '亿';
        if (abs >= 1e8) return `${stripTrailingZero((v / 1e8).toFixed(2))}${yi}`;
        if (abs >= 1e4) return `${stripTrailingZero((v / 1e4).toFixed(abs >= 1e6 ? 1 : 2))}${wan}`;
        return String(Math.round(v));
      }
      return abs >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : abs >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : abs >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : String(v);
    };
    const duration = ms => {
      if (ms == null || !Number.isFinite(Number(ms))) return '-';
      const totalSec = Math.max(0, Math.round(Number(ms) / 1000));
      const hours = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      if (options.language === 'tr') {
        return hours > 0 ? `${hours}sa ${mins}dk ${secs}sn` : mins > 0 ? `${mins}dk ${secs}sn` : `${secs}sn`;
      }
      if (options.language === 'th') {
        return hours > 0 ? `${hours} ชม. ${mins} น. ${secs} วิ` : mins > 0 ? `${mins} น. ${secs} วิ` : `${secs} วิ`;
      }
      if (!String(options.language || '').startsWith('zh-')) {
        return hours > 0 ? `${hours}h ${mins}m ${secs}s` : mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
      }
      const hourUnit = options.language === 'zh-TW' ? '小時' : '小时';
      return hours > 0 ? `${hours}${hourUnit}${mins}分${secs}秒` : mins > 0 ? `${mins}分${secs}秒` : `${secs}秒`;
    };
    const formatLatency = ms => {
      if (ms == null || !Number.isFinite(Number(ms))) return '-';
      const num = Math.max(0, Number(ms));
      if (num < 1000) return `${Math.round(num)}ms`;
      if (num < 10000) {
        const sec = stripTrailingZero((num / 1000).toFixed(1));
        if (options.language === 'tr') return `${sec}sn`;
        if (options.language === 'th') return `${sec} วิ`;
        if (String(options.language || '').startsWith('zh-')) return `${sec}秒`;
        return `${sec}s`;
      }
      return duration(num);
    };
    const completed = iso => `${uiText('完成于','Completed at')} ${new Date(iso).toLocaleString(options.language, { hour12: false })}`;
    const row = (label, value, key) => h('div', { key, className: 'flex items-center justify-between gap-3 px-2 py-1 text-compact tabular-nums' },
      h('span', { className: 'text-muted-foreground' }, t(label)), h('span', { className: 'text-foreground whitespace-nowrap' }, value));
    const separator = key => h('div', { key, className: 'h-px bg-border my-2 -mx-1' });
    const contextPalette = {
      'Chat Messages': '#2563eb',
      'System Prompt': '#ea580c',
      'Tools': '#0d9488',
      'MCP Tools': '#64748b',
      'MCP tools': '#64748b',
      'Skills': '#78716c',
      'Subagents': '#6366f1',
      'Plugins': '#8b5cf6',
      'Rules': '#94a3b8',
      'Memories': '#a1a1aa',
      'Memory files': '#a1a1aa',
      'Unspecified': '#9ca3af',
      '输入上下文': '#2563eb'
    };
    const fallbackSwatches = ['#64748b', '#78716c', '#94a3b8', '#a1a1aa'];
    const contextCategoryName = raw => {
      const isZh = String(options.language || '').startsWith('zh-');
      const map = !isZh
        ? { 'Chat Messages': 'Messages', 'System Prompt': 'System prompt', 'Tools': 'System tools', 'MCP Tools': 'MCP tools', 'MCP tools': 'MCP tools', 'Skills': 'Skills', 'Subagents': 'Subagents', 'Plugins': 'Plugins', 'Rules': 'Rules', 'Memories': 'Memory files', 'Memory files': 'Memory files', 'Unspecified': 'Other', '输入上下文': 'Input context', '剩余空间': 'Free space' }
        : { 'Chat Messages': '消息', 'System Prompt': '系统提示', 'Tools': '系统工具', 'MCP Tools': 'MCP 工具', 'MCP tools': 'MCP 工具', 'Skills': '技能', 'Subagents': '子智能体', 'Plugins': '插件', 'Rules': '规则', 'Memories': '记忆文件', 'Memory files': '记忆文件', 'Unspecified': '其他开销', '输入上下文': '输入上下文', '剩余空间': '剩余空间' };
      const label = map[raw] || (isZh ? t(raw) : raw);
      return isZh ? toTw(label) : t(label);
    };
    const categoryRank = label => {
      if (label === 'Chat Messages' || label === '输入上下文') return 0;
      if (label === 'System Prompt') return 1;
      if (label === 'Tools') return 2;
      if (label === '剩余空间') return 99;
      return 10;
    };

    function Ring({ percent, size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 18 18', className: 'shrink-0 -rotate-90', 'aria-hidden': true },
        h('circle', { cx: 9, cy: 9, r: 6.5, fill: 'none', stroke: 'currentColor', strokeOpacity: 0.2, strokeWidth: 2 }),
        h('circle', { cx: 9, cy: 9, r: 6.5, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeDasharray: 40.84,
          strokeDashoffset: 40.84 * (1 - Math.min(100, Math.max(0, percent || 0)) / 100) }));
    }

    const moneyText = value => {
      if (value == null || !Number.isFinite(Number(value))) return '-';
      const cur = activeCurrencyCode();
      const meta = currencyMeta[cur] || currencyMeta.USD;
      const amt = Number(value) * activeFxRateFor(cur);
      const abs = Math.abs(amt);
      const sign = amt < 0 ? '-' : '';
      const sym = meta.symbol;
      if (meta.decimals === 0) {
        if (abs === 0) return `${sym}0`;
        if (abs >= 1) return `${sign}${sym}${Math.round(abs).toLocaleString('en-US')}`;
        if (abs >= 0.01) return `${sign}${sym}${stripTrailingZero(abs.toFixed(2))}`;
        return `${sign}< ${sym}0.01`;
      }
      return `${sign}${sym}${abs.toFixed(abs !== 0 && abs < 0.01 ? 4 : 2)}`;
    };
    function SubagentSectionHeader({ label, count, testId }) {
      return h('div', { className: 'flex items-center gap-1.5 text-compact text-muted-foreground leading-none', style: { height: 18 }, 'data-testid': testId },
        typeof dq === 'function' ? h('span', { className: 'inline-flex items-center justify-center shrink-0 opacity-85 leading-none', style: { transform: 'translateY(-1px)' } }, h(dq, { name: 'smart_toy', size: 14 })) : null,
        h('span', { className: 'font-medium leading-none' }, label),
        count > 0 && h('span', {
          className: 'inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-secondary text-secondary-foreground tabular-nums leading-none',
          style: { fontSize: 10.5 }
        }, String(count)));
    }
    function syncSubagents(conversationId) {
      if (disposed || !options.enabled || !options.subagentTelemetry) {
        clearTimeout(subagentBatchTimer);
        subagentBatchTimer = null;
        if (subagentList.length) { subagentList = []; emit(); }
        return;
      }
      const fromStore = conversationId ? (adapter.subagents?.(conversationId) || []) : [];
      const seen = new Map(fromStore.map(item => [item.id, item]));
      const visibleDomIds = [];
      for (const node of document.querySelectorAll('[data-testid="subagent-node"][data-cascade-id]')) {
        const subId = node.dataset?.cascadeId;
        if (!subId || subId === conversationId) continue;
        visibleDomIds.push(subId);
        if (!seen.has(subId)) {
          seen.set(subId, { id: subId, parentId: conversationId, depth: 1, typeName: '', role: '', title: (node.textContent || '').trim().slice(0, 48) || 'Subagent', status: 'done', stepCount: 0, createdAtMs: null, lastModifiedAtMs: null });
        }
      }
      const extraFetchIds = [];
      const extraSet = new Set();
      for (const card of document.querySelectorAll('.surface-composer-card')) {
        if (card.querySelector('[data-testid="model-selector-trigger"]')) continue;
        const subId = adapter.composerCascadeId?.(card);
        if (subId && !extraSet.has(subId)) {
          extraSet.add(subId);
          extraFetchIds.push(subId);
        }
      }
      const list = [...seen.values()];
      const listChanged = list.length !== subagentList.length || list.some((s, i) => s.id !== subagentList[i]?.id || s.status !== subagentList[i]?.status || s.stepCount !== subagentList[i]?.stepCount);
      subagentList = list;
      if (listChanged) emit();

      const byNewest = [...list].sort((a, b) =>
        ((b.lastModifiedAtMs || b.createdAtMs || 0) - (a.lastModifiedAtMs || a.createdAtMs || 0)) || b.id.localeCompare(a.id)
      );
      const activeIds = byNewest.filter(s => s.status === 'running' || s.status === 'stopping').map(s => s.id);
      const orderedIds = [...new Set([...extraFetchIds, ...visibleDomIds, ...activeIds, ...byNewest.map(s => s.id)])];
      if (!orderedIds.length) return;

      const sigFor = id => {
        const meta = seen.get(id);
        return meta ? `${meta.status}:${meta.stepCount}` : 'dom';
      };
      const pendingIds = [];
      for (const id of orderedIds) {
        const meta = seen.get(id);
        const isActive = Boolean(meta && (meta.status === 'running' || meta.status === 'stopping'));
        const sig = sigFor(id);
        if (!subagentFetchedSig.has(id) || subagentFetchedSig.get(id) !== sig || isActive || (extraSet.has(id) && !subagentStats.has(id))) {
          pendingIds.push(id);
        }
      }
      if (!pendingIds.length || loadingSubagents) return;
      const batch = pendingIds.slice(0, 64);
      const hasMoreBackfill = pendingIds.length > batch.length;
      const batchSigs = new Map(batch.map(id => [id, sigFor(id)]));
      clearTimeout(subagentBatchTimer);
      subagentBatchTimer = null;
      loadingSubagents = request('subagents.stats', { conversationIds: batch }).then(res => {
        if (disposed || !res?.items) return;
        let updated = false;
        for (const id of batch) subagentFetchedSig.set(id, batchSigs.get(id));
        if (subagentFetchedSig.size > 400) {
          for (const oldKey of subagentFetchedSig.keys()) {
            subagentFetchedSig.delete(oldKey);
            if (subagentFetchedSig.size <= 320) break;
          }
        }
        for (const [id, item] of Object.entries(res.items)) {
          subagentStats.set(id, item);
          updated = true;
        }
        if (updated) emit();
        if (hasMoreBackfill && !disposed) {
          subagentBatchTimer = setTimeout(() => {
            subagentBatchTimer = null;
            if (!disposed) syncSubagents(conversationId);
          }, 120);
        }
      }).catch(() => {}).finally(() => { loadingSubagents = null; });
    }

    function SubagentStatsBody({ stats }) {
      const en = options.language === 'en';
      const tel = stats?.telemetry || {};
      return h(R.Fragment, null,
        row('累计 Token', tokens(tel.totalTokens), 'sub-tokens'),
        stats.costUsd != null && row('API 参考费用', moneyText(stats.costUsd), 'sub-cost'),
        row('输入', tokens(tel.inputTokens), 'sub-in'),
        row('缓存读取', tokens(tel.cacheReadTokens), 'sub-cache-read'),
        row('输出', tokens(tel.outputTokens), 'sub-out'),
        row('缓存命中', tel.cacheHitPercent == null ? tokens(null) : `${tel.cacheHitPercent}%`, 'sub-cache-hit'),
        tel.thinkingTokens > 0 && row('思考 Token', tokens(tel.thinkingTokens), 'sub-think'),
        row('请求次数', `${tel.requestCount || 0}${tel.errorCount > 0 ? ` (${tel.errorCount} ${t('错误')})` : ''}`, 'sub-reqs'),
        row('工具调用', String(tel.toolCount || 0), 'sub-tools'),
        row('平均速度', tel.tps == null ? tokens(null) : `${tel.tps} tok/s`, 'sub-tps'),
        tel.peakTps != null && row('峰值速度', `${tel.peakTps} tok/s`, 'sub-peak'),
        row('首 Token 延迟', formatLatency(tel.avgTtftMs), 'sub-ttft'),
        row('模型用时', duration(tel.modelTimeMs), 'sub-model-time'),
        tel.toolTimeMs != null && row('工具用时', duration(tel.toolTimeMs), 'sub-tool-time'));
    }

    function SubagentPopoverDetails({ meta, stats, showOpenButton = true }) {
      const statusText = meta?.status === 'running' ? uiText('运行中', 'Running') : meta?.status === 'killed' ? uiText('已中止', 'Stopped') : uiText('已完成', 'Done');
      return h('div', { className: 'flex flex-col pb-0.5', 'data-testid': 'agy-subagent-details' },
        h('div', { className: 'px-2 pt-1.5 pb-1 flex items-center justify-between gap-2' },
          h('div', { className: 'min-w-0 flex-1' },
            h('div', { className: 'text-sm font-medium text-foreground truncate', 'data-pt-tip': meta?.title || stats.conversationId }, meta?.title || stats.conversationId),
            h('div', { className: 'text-compact text-muted-foreground truncate', 'data-pt-tip': stats.modelName || undefined }, `${meta?.typeName ? `${meta.typeName} / ` : ''}${stats.modelName || t('未知模型')}`)),
          h('span', {
            style: { fontSize: 11, padding: '1px 7px', borderRadius: 9999, flexShrink: 0, background: meta?.status === 'running' ? 'color-mix(in srgb, var(--primary) 14%, transparent)' : 'var(--secondary)', color: meta?.status === 'running' ? 'var(--primary)' : 'var(--muted-foreground)' }
          }, statusText)),
        separator('sub-ctx-sep'),
        h(ContextDetails, { data: stats, isSubagent: true }),
        separator('sub-stats-sep'),
        h('div', { className: 'px-2 pt-1 pb-0.5 text-compact font-medium text-muted-foreground' }, uiText('子智能体统计', 'Subagent telemetry')),
        h(SubagentStatsBody, { stats }),
        showOpenButton && h('div', { className: 'px-2 pt-2 pb-1 flex justify-end' },
          h(Uy, { variant: 'secondary', size: 'sm', type: 'button', 'data-testid': 'agy-subagent-open-btn', onClick: () => { adapter.openSubagent?.(stats.conversationId); } }, uiText('查看子智能体', 'Open subagent'))));
    }

    function readSubagentExpanded(node) {
      if (!node) return false;
      const aria = node.getAttribute?.('aria-expanded');
      if (aria === 'true') return true;
      if (aria === 'false') return false;
      const iconText = String(node.querySelector?.('[data-testid="subagent-node-detail"] [data-testid="subagent-expand"]')?.textContent || '').trim();
      return /(?:down|expand_more|arrow_drop_down)/i.test(iconText);
    }
    function readSubagentChildCount(node, subId) {
      const detail = node?.querySelector?.('[data-testid="subagent-node-detail"]');
      const text = String(detail?.textContent || '');
      const m = text.match(/\((\d+)\b/);
      if (m) return Number(m[1]);
      if (subId && Array.isArray(subagentList) && subagentList.length) {
        return subagentList.filter(s => s && s.parentId === subId).length;
      }
      return 0;
    }
    function readCleanSubagentText(el, skipExpand = false) {
      if (!el) return '';
      if (el.childNodes && el.childNodes.length) {
        const parts = [];
        const walk = n => {
          if (!n) return;
          if (n.nodeType === 3) { parts.push(String(n.nodeValue ?? n.textContent ?? '')); return; }
          if (n.nodeType !== 1 && !n.tagName) return;
          if (n.dataset?.agyPowertoolsRoot || n.getAttribute?.('data-agy-powertools-root')) return;
          if (skipExpand && n.getAttribute?.('data-testid') === 'subagent-expand') return;
          const cls = typeof n.className === 'string' ? n.className : '';
          if (/\bagy-hover-actions\b|\bgoogle-symbols\b|material-symbols/.test(cls)) return;
          const tag = String(n.tagName || '').toUpperCase();
          if (tag === 'SVG' || tag === 'STYLE' || tag === 'SCRIPT') return;
          if (n.childNodes && n.childNodes.length) {
            for (const c of n.childNodes) walk(c);
          } else {
            parts.push(String(n.textContent || ''));
          }
        };
        walk(el);
        return parts.join(' ').replace(/\s+/g, ' ').trim();
      }
      let raw = String(el.textContent || '');
      if (skipExpand) {
        const exp = el.querySelector?.('[data-testid="subagent-expand"]');
        const expText = String(exp?.textContent || '').trim();
        if (expText) raw = raw.split(expText).join(' ');
      }
      return raw.replace(/\s+/g, ' ').trim();
    }
    function readSubagentFullTitle(node, subId) {
      if (!node) return '';
      const labelEl = node.querySelector?.('.agy-hover-label') || null;
      const detailEl = node.querySelector?.('[data-testid="subagent-node-detail"]') || null;
      const labelText = readCleanSubagentText(labelEl, false);
      const detailText = readCleanSubagentText(detailEl, true);
      if (labelText && detailText) {
        return labelText.includes(detailText) ? labelText : `${labelText} ${detailText}`;
      }
      if (labelText) return labelText;
      if (detailText) return detailText;
      const kids = node.children ? [...node.children] : [];
      const childParts = [];
      for (const child of kids) {
        if (!child) continue;
        if (child.dataset?.agyPowertoolsRoot || child.getAttribute?.('data-agy-powertools-root')) continue;
        if (child.getAttribute?.('data-testid') === 'subagent-expand') continue;
        const cls = typeof child.className === 'string' ? child.className : '';
        if (/\bagy-hover-actions\b|\bgoogle-symbols\b|material-symbols/.test(cls)) continue;
        const txt = readCleanSubagentText(child, true);
        if (txt) childParts.push(txt);
      }
      if (childParts.length) return childParts.join(' ').replace(/\s+/g, ' ').trim();
      const meta = subId ? subagentList.find(s => s && s.id === subId) : null;
      return String(meta?.title || '').trim();
    }
    function syncSubagentRowTitleTip(node, subId) {
      if (!node) return;
      const fullTitle = readSubagentFullTitle(node, subId);
      const detailEl = node.querySelector?.('[data-testid="subagent-node-detail"]') || null;
      const labelEl = node.querySelector?.('.agy-hover-label') || null;
      const targets = [];
      if (detailEl) targets.push(detailEl);
      if (labelEl && labelEl !== detailEl) targets.push(labelEl);
      if (!targets.length && node.children) {
        const titleChild = [...node.children].find(child => {
          if (!child) return false;
          if (child.dataset?.agyPowertoolsRoot || child.getAttribute?.('data-agy-powertools-root')) return false;
          if (child.getAttribute?.('data-testid') === 'subagent-expand') return false;
          const cls = typeof child.className === 'string' ? child.className : '';
          if (/\bagy-hover-actions\b|\bgoogle-symbols\b|material-symbols/.test(cls)) return false;
          return Boolean(readCleanSubagentText(child, true));
        });
        if (titleChild) targets.push(titleChild);
      }
      for (const el of targets) {
        if (!fullTitle) {
          if (el.getAttribute?.('data-agy-subagent-tip') === 'true') {
            el.removeAttribute?.('data-pt-tip');
            el.removeAttribute?.('data-pt-tip-place');
            el.removeAttribute?.('data-agy-subagent-tip');
            subagentTipTargets.delete(el);
          }
          continue;
        }
        if (el.hasAttribute?.('data-agy-native-title')) continue;
        if (el.getAttribute?.('data-pt-tip') !== fullTitle) {
          el.setAttribute?.('data-pt-tip', fullTitle);
        }
        if (el.getAttribute?.('data-pt-tip-place') !== 'left') {
          el.setAttribute?.('data-pt-tip-place', 'left');
        }
        el.setAttribute?.('data-agy-subagent-tip', 'true');
        subagentTipTargets.add(el);
      }
    }
    function clearSubagentRowDecorations() {
      for (const el of [...subagentTipTargets]) {
        try {
          if (el?.getAttribute?.('data-agy-subagent-tip') === 'true') {
            el.removeAttribute?.('data-pt-tip');
            el.removeAttribute?.('data-pt-tip-place');
            el.removeAttribute?.('data-agy-subagent-tip');
          }
        } catch {}
      }
      subagentTipTargets.clear();
      for (const node of [...proxiedSubagentNodes]) {
        try { node?.removeAttribute?.('data-agy-subagent-expand-proxied'); } catch {}
      }
      proxiedSubagentNodes.clear();
    }
    function SubagentExpandProxy({ node, subId }) {
      useRevision();
      const [, setTick] = R.useState ? R.useState(0) : [0, () => {}];
      R.useEffect?.(() => {
        if (!node || typeof MutationObserver !== 'function') return;
        const mo = new MutationObserver(() => {
          syncSubagentRowTitleTip(node, subId);
          setTick(n => n + 1);
        });
        try { mo.observe(node, { attributes: true, attributeFilter: ['aria-expanded'] }); } catch {}
        const detail = node.querySelector?.('[data-testid="subagent-node-detail"]');
        if (detail) {
          try { mo.observe(detail, { characterData: true, childList: true, subtree: true }); } catch {}
        }
        return () => mo.disconnect();
      }, [node, subId]);
      if (!options.enabled || !options.subagentTelemetry) return null;
      const nativeExpand = node?.querySelector?.('[data-testid="subagent-node-detail"] [data-testid="subagent-expand"]');
      if (!nativeExpand) return null;
      const isExpanded = readSubagentExpanded(node);
      const childCount = readSubagentChildCount(node, subId);
      const baseLabel = isExpanded
        ? uiText('折叠子智能体', 'Collapse subagents')
        : uiText('展开子智能体', 'Expand subagents');
      const tip = childCount > 0 ? `${baseLabel} (${childCount})` : baseLabel;
      const triggerExpand = e => {
        e.stopPropagation();
        e.preventDefault();
        const target = node?.querySelector?.('[data-testid="subagent-node-detail"] [data-testid="subagent-expand"]');
        target?.click?.();
      };
      return h('span', {
        role: 'button',
        tabIndex: 0,
        'data-testid': 'agy-subagent-expand-proxy',
        'data-subagent-id': subId,
        'aria-label': tip,
        'aria-expanded': isExpanded ? 'true' : 'false',
        'data-pt-tip': tip,
        'data-pt-tip-place': 'left',
        className: 'agy-subagent-expand-proxy shrink-0 inline-flex items-center justify-center gap-0.5 px-1 py-0.5 rounded text-[11px] leading-none tabular-nums text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer align-middle',
        onMouseDown: e => { e.stopPropagation(); },
        onAuxClick: e => { e.stopPropagation(); },
        onClick: triggerExpand,
        onKeyDown: e => {
          if (e.key === 'Enter' || e.key === ' ') triggerExpand(e);
        }
      },
        childCount > 0 && h('span', { className: 'leading-none' }, String(childCount)),
        h('svg', {
          width: 13,
          height: 13,
          viewBox: '0 0 16 16',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
          style: { display: 'block', flexShrink: 0, transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }
        }, h('path', { d: 'M6 4.25L10 8L6 11.75' })));
    }

    function SubagentNodeBadge({ subId }) {
      useRevision();
      if (!options.enabled || !options.subagentTelemetry) return null;
      const stats = subagentStats.get(subId);
      if (!stats) return null;
      const meta = subagentList.find(s => s.id === subId) || { id: subId, title: 'Subagent', status: 'done' };
      const cw = stats.contextWindow || {};
      const pctText = cw.usedPercent != null ? `${cw.usedPercent}%` : (cw.usedTokens > 0 ? tokens(cw.usedTokens) : '');
      const ringColor = cw.usedPercent >= 95 ? 'var(--error)' : cw.usedPercent >= 80 ? 'var(--warning)' : 'var(--primary)';
      const tip = `${stats.modelName || ''}${cw.maxTokens ? ` (${tokens(cw.usedTokens)} / ${tokens(cw.maxTokens)})` : ''}`;
      return h('div', {
        className: 'inline-flex items-center shrink-0',
        onClick: e => e.stopPropagation(),
        onMouseDown: e => e.stopPropagation()
      },
        h(HC, { placement: 'left-start', disableMobileSheet: false },
          h(IC, { asChild: true },
            h('button', {
              type: 'button',
              'data-testid': 'agy-subagent-badge',
              'data-subagent-id': subId,
              'data-pt-tip': tip || uiText('查看子智能体上下文与统计', 'View subagent context & telemetry'),
              'data-pt-tip-place': 'left',
              className: 'inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] leading-4 text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors cursor-pointer tabular-nums whitespace-nowrap'
            },
              h('span', { className: 'inline-flex items-center gap-1 font-medium', style: { color: ringColor } },
                h(Ring, { percent: cw.usedPercent, size: 13 }),
                pctText && h('span', null, pctText)),
              stats.shortModel && h('span', { className: 'px-1 rounded bg-secondary text-secondary-foreground' }, stats.shortModel))),
          h(JC, { className: '!w-80 max-h-[80vh] overflow-y-auto pt-popover-card', 'data-testid': 'agy-subagent-popover', 'aria-label': uiText('子智能体详情', 'Subagent details'), role: 'dialog' },
            h(SubagentPopoverDetails, { meta, stats }))));
    }

    function SubagentComposerEntry({ subId }) {
      useRevision();
      if (!options.enabled || !options.subagentTelemetry || (!options.contextRing && !options.speedStats)) return null;
      const stats = subagentStats.get(subId);
      if (!stats) return null;
      const cw = stats.contextWindow || {}, tel = stats.telemetry || {};
      const mutedIndicators = options.composerIndicatorTone === 'muted';
      const compactIndicators = Boolean(options.composerIndicatorCompact);
      const compactPrefix = cw.compactedPending ? '≈' : '';
      const ringText = cw.usedPercent == null
        ? ((cw.usedTokens || 0) > 0 ? `${compactPrefix}${tokens(cw.usedTokens)}` : '')
        : (cw.usedPercent > 0 ? `${compactPrefix}${cw.usedPercent}%` : ((cw.usedTokens || 0) > 0 ? `${compactPrefix}<0.1%` : ''));
      const showRingLabel = Boolean(ringText && !compactIndicators);
      const isOverCapacity = cw.usedPercent == null && Number(cw.reportedMaxTokens) > 0 && (cw.usedTokens || 0) > Number(cw.reportedMaxTokens);
      const ringPercent = isOverCapacity ? 100 : cw.usedPercent;
      const ringColor = mutedIndicators ? undefined : ((isOverCapacity || cw.usedPercent >= 95) ? 'var(--error)' : cw.usedPercent >= 80 ? 'var(--warning)' : undefined);
      const liveSpeed = tel.latestTps ?? tel.tps ?? null;
      const showSpeedLabel = Boolean(liveSpeed != null && !compactIndicators);
      const speedColor = (mutedIndicators || liveSpeed == null) ? undefined : liveSpeed >= 60 ? 'var(--success)' : liveSpeed < 25 ? 'var(--warning)' : undefined;
      return h('span', { className: 'inline-flex items-center gap-0.5 ml-0.5' },
        stats.shortModel && h('span', {
          'data-testid': 'agy-subagent-model-chip',
          'data-pt-tip': stats.modelName || stats.shortModel,
          className: 'text-xs px-1.5 py-0.5 rounded-md bg-secondary text-secondary-foreground whitespace-nowrap shrink-0'
        }, stats.shortModel),
        options.contextRing && h(HC, { placement: 'top-end', disableMobileSheet: false },
          h(IC, { asChild: true }, h(Uy, {
            variant: 'ghost', size: showRingLabel ? 'sm' : 'icon', type: 'button',
            'aria-label': t('上下文窗口'), 'data-testid': 'agy-subagent-context-ring-trigger',
            'data-indicator-tone': mutedIndicators ? 'muted' : 'semantic',
            'data-indicator-compact': compactIndicators ? 'true' : undefined,
            className: `${showRingLabel ? 'gap-1.5 ' : ''}text-muted-foreground${mutedIndicators ? ' hover:text-foreground' : ''}`,
            style: { color: ringColor }
          }, h(Ring, { percent: ringPercent }), showRingLabel ? h('span', { className: 'text-sm tabular-nums agy-composer-label' }, ringText) : null)),
          h(JC, { className: '!w-80 max-h-[80vh] overflow-y-auto pt-popover-card', 'data-testid': 'agy-subagent-popover', 'aria-label': t('上下文窗口'), role: 'dialog' },
            h(ContextDetails, { data: stats, isSubagent: true }))),
        options.speedStats && h(HC, { placement: 'top-end', disableMobileSheet: false },
          h(IC, { asChild: true }, h(Uy, {
            variant: 'ghost', size: showSpeedLabel ? 'sm' : 'icon', type: 'button',
            'aria-label': uiText('子智能体统计', 'Subagent telemetry'), 'data-testid': 'agy-subagent-speed-stats-trigger',
            'data-indicator-tone': mutedIndicators ? 'muted' : 'semantic',
            'data-indicator-compact': compactIndicators ? 'true' : undefined,
            'data-pt-tip': liveSpeed == null ? uiText('子智能体统计', 'Subagent telemetry') : `${uiText('子智能体统计', 'Subagent telemetry')} ${liveSpeed} tok/s`,
            className: `${showSpeedLabel ? 'gap-1.5 ' : ''}text-muted-foreground${mutedIndicators ? ' hover:text-foreground' : ''}`
          }, h('span', { style: { color: speedColor, display: 'inline-flex', alignItems: 'center' } }, h(SpeedIcon, { tps: liveSpeed })),
            showSpeedLabel && h('span', { className: 'text-sm tabular-nums agy-composer-label', style: { color: speedColor } }, `${liveSpeed} tok/s`))),
          h(JC, { className: '!w-72 max-h-[80vh] overflow-y-auto pt-popover-card', 'data-testid': 'agy-subagent-popover', 'aria-label': uiText('子智能体统计', 'Subagent telemetry'), role: 'dialog' },
            h('div', { className: 'flex flex-col pb-0.5' },
              h('div', { className: 'px-2 pt-1.5 pb-1 text-compact font-medium text-muted-foreground truncate', 'data-pt-tip': stats.modelName || undefined }, `${uiText('子智能体统计', 'Subagent telemetry')}${stats.shortModel ? ` (${stats.shortModel})` : ''}`),
              h(SubagentStatsBody, { stats })))));
    }

    function ContextDetails({ data, isSubagent = false }) {
      useRevision();
      const [hoveredKey, setHoveredKey] = typeof R.useState === 'function' ? R.useState(null) : [null, () => {}];
      const liveData = (!isSubagent && data?.conversationId ? stateForConversation(data.conversationId) : null) || data;
      const cw = liveData?.contextWindow || {};
      const categories = [...(Array.isArray(cw.categories) ? cw.categories : [])].sort((a, b) => {
        const ra = categoryRank(a.label), rb = categoryRank(b.label);
        if (ra !== rb) return ra - rb;
        return (b.tokens || 0) - (a.tokens || 0);
      });
      const nonFreeCategories = categories
        .map((c, origIdx) => ({ c, origIdx }))
        .filter(({ c }) => c.key !== 'free');
      const usedCategoryTotal = nonFreeCategories.reduce((sum, { c }) => sum + Math.max(0, Number(c.tokens) || 0), 0);
      const segmentWidthPct = c => {
        if (c.percent != null && Number.isFinite(Number(c.percent))) return Number(c.percent);
        if (usedCategoryTotal > 0 && (Number(c.tokens) || 0) > 0) return (Number(c.tokens) / usedCategoryTotal) * 100;
        return 0;
      };
      const colorFor = (c, idx) => c.key === 'free' ? 'var(--secondary)' : (contextPalette[c.label] || fallbackSwatches[idx % fallbackSwatches.length]);
      const usedHeadline = cw.usedPercent == null
        ? `${cw.compactedPending ? '≈' : ''}${tokens(cw.usedTokens)}`
        : uiText(`${cw.compactedPending ? '约已使用 ' : '已使用 '}${cw.usedPercent}%`, `${cw.compactedPending ? '~' : ''}${cw.usedPercent}% used`);
      const capacityRight = cw.maxTokens == null
        ? `${cw.compactedPending ? '≈' : ''}${tokens(cw.usedTokens)}`
        : `${cw.compactedPending ? '≈' : ''}${tokens(cw.usedTokens)} / ${tokens(cw.maxTokens)}`;
      const sectionTip = cw.compactedPending
        ? uiText(
            `刚完成上下文压缩${cw.preCompactPercent != null && cw.usedPercent != null ? `（原 ${cw.preCompactPercent}% -> 约 ${cw.usedPercent}%）` : ''}，下次发消息后将自动更新为服务端精确值。`,
            `Context just compacted${cw.preCompactPercent != null && cw.usedPercent != null ? ` (${cw.preCompactPercent}% -> ~${cw.usedPercent}%)` : ''}; exact provider tokens will update on your next message.`
          )
        : uiText('总用量来自最近一次模型请求，各分类占比按客户端估算折算。', 'Total usage comes from the latest model request; category shares follow client-side estimation.');
      const stepTotalIn = (cw.cacheReadTokens || 0) + (cw.inputTokens || 0);
      const stepCacheNum = stepTotalIn > 0 ? Math.min(100, Math.max(0, cw.cacheReadTokens / stepTotalIn * 100)) : 0;
      const stepNewNum = stepTotalIn > 0 ? Math.max(0, 100 - stepCacheNum) : 0;
      const stepCachePct = stepTotalIn > 0 ? `${stepCacheNum.toFixed(1)}%` : null;
      const stepNewPct = stepTotalIn > 0 ? `${stepNewNum.toFixed(1)}%` : null;
      const multiModels = Array.isArray(cw.models) ? cw.models : [];
      const showOrchestrator = Boolean(cw.hasOrchestrator) && multiModels.length > 1;
      const subEntries = !isSubagent && options.subagentTelemetry && liveData?.conversationId === currentId()
        ? subagentList.map(meta => ({ meta, stats: subagentStats.get(meta.id) })).filter(item => item.stats)
        : [];
      return h(R.Fragment, null,
        h('div', { className: 'flex flex-col px-2 pt-1.5 pb-1', 'data-testid': 'agy-context-breakdown' },
          h('div', { className: 'flex items-center justify-between gap-2 mb-1.5', 'data-pt-tip': sectionTip },
            h('span', { className: 'text-compact text-muted-foreground' }, uiText('上下文窗口', 'Context')),
            cw.compactedPending
              ? h('span', {
                  'data-testid': 'agy-compact-pending-badge',
                  style: { fontSize: 11, padding: '1px 6px', borderRadius: 9999, background: 'color-mix(in srgb, var(--primary) 14%, transparent)', color: 'var(--primary)' }
                }, uiText('刚完成压缩（估）', 'Compacted (est.)'))
              : cw.compactions > 0 && h('span', {
                  style: { fontSize: 11, padding: '1px 6px', borderRadius: 9999, background: 'var(--secondary)', color: 'var(--muted-foreground)' }
                }, uiText(`已压缩 ${cw.compactions} 次`, `Compacted ${cw.compactions}x`))),
          h('div', { className: 'flex items-baseline justify-between gap-3 mb-2 tabular-nums', 'data-pt-tip': sectionTip },
            h('span', { className: 'text-sm font-semibold text-foreground' }, usedHeadline),
            h('span', { className: 'text-compact text-muted-foreground whitespace-nowrap' }, capacityRight)),
          h('div', {
            style: { display: 'flex', height: 7, gap: 1, borderRadius: 9999, overflow: 'hidden', background: 'var(--secondary)', marginBottom: 8 },
            role: cw.usedPercent == null ? 'img' : 'meter',
            'aria-label': t('上下文用量'),
            'aria-valuenow': cw.usedPercent ?? undefined,
            'aria-valuemin': 0,
            'aria-valuemax': 100
          },
            nonFreeCategories.filter(({ c }) => segmentWidthPct(c) > 0).map(({ c, origIdx }) => {
              const segKey = c.key || c.label;
              return h('span', {
                key: segKey,
                className: 'agy-ctx-seg',
                'data-testid': `agy-ctx-seg-${segKey}`,
                'data-active': hoveredKey === segKey ? 'true' : undefined,
                'data-dimmed': hoveredKey && hoveredKey !== segKey ? 'true' : undefined,
                onMouseEnter: () => setHoveredKey(segKey),
                onMouseLeave: () => setHoveredKey(null),
                style: { width: `${Math.max(0.4, segmentWidthPct(c))}%`, background: colorFor(c, origIdx), height: '100%' }
              });
            })),
          h('div', { className: 'flex flex-col gap-0.5' },
            ...categories.map((c, i) => {
              const rowKey = c.key || c.label;
              return h('div', {
                key: rowKey,
                className: 'agy-ctx-row flex items-center gap-2.5 text-compact tabular-nums',
                'data-testid': `agy-ctx-row-${rowKey}`,
                'data-active': hoveredKey === rowKey ? 'true' : undefined,
                'data-dimmed': hoveredKey && hoveredKey !== rowKey ? 'true' : undefined,
                onMouseEnter: () => setHoveredKey(rowKey),
                onMouseLeave: () => setHoveredKey(null)
              },
                h('span', {
                  style: {
                    width: 10,
                    height: 10,
                    borderRadius: 2.5,
                    flexShrink: 0,
                    background: colorFor(c, i),
                    boxShadow: c.key === 'free' ? 'inset 0 0 0 1px var(--border)' : 'none'
                  }
                }),
                h('span', { className: 'flex-1 min-w-0 truncate text-secondary-foreground' }, contextCategoryName(c.label)),
                h('span', { className: 'text-muted-foreground text-right whitespace-nowrap' }, tokens(c.tokens)),
                h('span', { className: 'text-foreground font-medium text-right whitespace-nowrap', style: { minWidth: '3.4em' } }, c.percent == null ? '-' : `${Number(c.percent).toFixed(1)}%`));
            })),
          !cw.compactedPending && stepTotalIn > 0 && h('div', { className: 'flex flex-col gap-0.5 mt-2 pt-2 border-t border-border', 'data-testid': 'agy-step-cache-breakdown' },
            h('div', {
              className: 'agy-step-cache-bar',
              'data-testid': 'agy-step-cache-bar',
              role: 'img',
              'aria-label': uiText(`本步输入缓存复用 ${stepCachePct}，新增 ${stepNewPct}`, `Step input cache ${stepCachePct} cached, ${stepNewPct} new`)
            },
              stepCacheNum > 0 && h('span', {
                className: 'agy-step-cache-seg',
                'data-testid': 'agy-step-cache-bar-cached',
                style: {
                  width: `${stepCacheNum.toFixed(2)}%`,
                  background: 'var(--primary)',
                  borderRadius: stepNewNum > 0 ? '9999px 2px 2px 9999px' : '9999px'
                }
              }),
              stepNewNum > 0 && h('span', {
                className: 'agy-step-cache-seg',
                'data-testid': 'agy-step-cache-bar-new',
                style: {
                  width: `${stepNewNum.toFixed(2)}%`,
                  background: 'var(--chart-2, var(--warning))',
                  borderRadius: stepCacheNum > 0 ? '2px 9999px 9999px 2px' : '9999px'
                }
              })),
            h('div', { className: 'flex items-center gap-2.5 py-0.5 text-compact tabular-nums', 'data-pt-tip': uiText('最近一次请求中命中服务端缓存直接复用的上下文 Token', 'Prompt tokens served from server cache in the latest request') },
              h('span', { style: { width: 8, height: 8, borderRadius: 9999, flexShrink: 0, background: 'var(--primary)' } }),
              h('span', { className: 'flex-1 min-w-0 truncate text-secondary-foreground' }, uiText('缓存复用上下文', 'Cached context')),
              h('span', { className: 'text-muted-foreground text-right whitespace-nowrap' }, tokens(cw.cacheReadTokens)),
              h('span', { className: 'text-foreground font-medium text-right whitespace-nowrap', style: { minWidth: '3.4em' } }, stepCachePct)),
            h('div', { className: 'flex items-center gap-2.5 py-0.5 text-compact tabular-nums', 'data-pt-tip': uiText('最近一次请求中新发送或未命中缓存的输入 Token', 'Fresh non-cached input tokens sent in the latest request') },
              h('span', { style: { width: 8, height: 8, borderRadius: 9999, flexShrink: 0, background: 'var(--chart-2, var(--warning))' } }),
              h('span', { className: 'flex-1 min-w-0 truncate text-secondary-foreground' }, uiText('本步新增输入', 'New input')),
              h('span', { className: 'text-muted-foreground text-right whitespace-nowrap' }, tokens(cw.inputTokens)),
              h('span', { className: 'text-foreground font-medium text-right whitespace-nowrap', style: { minWidth: '3.4em' } }, stepNewPct)))),
        showOrchestrator && h(R.Fragment, null,
          separator('models-separator'),
          h('div', { className: 'flex flex-col px-2 pt-1 pb-1.5 gap-2', 'data-testid': 'agy-model-contexts' },
            h('div', { className: 'text-compact text-muted-foreground' }, uiText('Orchestrator 上下文', 'Orchestrator context')),
            ...multiModels.map(entry => {
              const roleText = entry.role === 'execution' ? uiText('执行', 'Exec') : entry.role === 'planner' ? uiText('规划', 'Plan') : '';
              const barPct = Math.min(100, Math.max(0, entry.usedPercent ?? 0));
              const barColor = entry.usedPercent >= 95 ? 'var(--error)' : entry.usedPercent >= 80 ? 'var(--warning)' : entry.isCurrent ? 'var(--primary)' : 'color-mix(in srgb, var(--primary) 60%, transparent)';
              return h('div', { key: entry.key, className: 'flex flex-col gap-1', 'data-pt-tip': entry.fullName || undefined },
                h('div', { className: 'flex items-center justify-between gap-2 text-compact tabular-nums' },
                  h('div', { className: 'flex items-center gap-1.5 min-w-0' },
                    h('span', {
                      style: {
                        width: 7,
                        height: 7,
                        borderRadius: 9999,
                        flexShrink: 0,
                        background: entry.isCurrent ? 'var(--primary)' : 'transparent',
                        border: entry.isCurrent ? 'none' : '1.5px solid var(--muted-foreground)'
                      }
                    }),
                    roleText && h('span', {
                      style: { fontSize: 11, padding: '0 4px', borderRadius: 4, background: 'var(--secondary)', color: 'var(--muted-foreground)', flexShrink: 0 }
                    }, roleText),
                    h('span', { className: `truncate ${entry.isCurrent ? 'font-medium text-foreground' : 'text-secondary-foreground'}` }, entry.shortName),
                    entry.isCurrent && h('span', {
                      style: { fontSize: 10, padding: '0 5px', borderRadius: 4, background: 'color-mix(in srgb, var(--primary) 14%, transparent)', color: 'var(--primary)', flexShrink: 0 }
                    }, uiText('当前', 'Active')),
                    entry.compactions > 0 && h('span', {
                      style: { fontSize: 10, padding: '0 4px', borderRadius: 9999, background: 'var(--secondary)', color: 'var(--muted-foreground)', flexShrink: 0 },
                      'data-pt-tip': uiText(`已压缩 ${entry.compactions} 次`, `Compacted ${entry.compactions} time(s)`)
                    }, `${entry.compactions}`)),
                  h('div', { className: 'flex items-center gap-1.5 whitespace-nowrap shrink-0' },
                    entry.usedPercent != null && h('span', { className: 'font-medium text-foreground' }, `${entry.usedPercent.toFixed(1)}%`))),
                h('div', { className: 'flex items-center gap-2 tabular-nums' },
                  h('div', { style: { flex: 1, height: 4, borderRadius: 9999, overflow: 'hidden', background: 'var(--secondary)' } },
                    h('div', { style: { width: `${barPct}%`, height: '100%', background: barColor, borderRadius: 9999 } })),
                  h('span', { style: { fontSize: 11 }, className: 'text-muted-foreground whitespace-nowrap shrink-0' }, entry.maxTokens ? `${tokens(entry.usedTokens)} / ${tokens(entry.maxTokens)}` : tokens(entry.usedTokens))));
            }))),
        subEntries.length > 0 && h(R.Fragment, null,
          separator('subagents-separator'),
          h('div', { className: 'flex flex-col px-2 pt-1 pb-1.5 gap-2', 'data-testid': 'agy-subagent-contexts' },
            h(SubagentSectionHeader, { label: uiText('子智能体上下文', 'Subagents'), count: subEntries.length }),
            h('div', { className: 'flex flex-col gap-2 max-h-48 overflow-y-auto' },
              ...subEntries.map(({ meta, stats: s }) => {
                const scw = s.contextWindow || {}, stel = s.telemetry || {};
                const pct = Math.min(100, Math.max(0, scw.usedPercent ?? 0));
                const barColor = scw.usedPercent >= 95 ? 'var(--error)' : scw.usedPercent >= 80 ? 'var(--warning)' : 'var(--primary)';
                const dotColor = meta.status === 'running' ? 'var(--primary)' : meta.status === 'killed' ? 'var(--muted-foreground)' : 'var(--success)';
                return h('button', {
                  key: meta.id, type: 'button',
                  'data-testid': `agy-subagent-ctx-${meta.id}`,
                  onClick: () => { adapter.openSubagent?.(meta.id); },
                  className: 'flex flex-col gap-1 w-full text-left rounded-md px-1.5 py-1 hover:bg-secondary/70 transition-colors cursor-pointer'
                },
                  h('div', { className: 'flex items-center justify-between gap-2 text-compact tabular-nums' },
                    h('div', { className: 'flex items-center gap-1.5 min-w-0' },
                      h('span', { style: { width: 6, height: 6, borderRadius: 9999, flexShrink: 0, background: dotColor } }),
                      h('span', { className: 'truncate font-medium text-foreground', 'data-pt-tip': `${meta.title}${s.modelName ? ` (${s.modelName})` : ''}` }, meta.title),
                      s.shortModel && h('span', { style: { fontSize: 10, padding: '0 4px', borderRadius: 4, background: 'var(--secondary)', color: 'var(--muted-foreground)', flexShrink: 0 } }, s.shortModel),
                      scw.compactions > 0 && h('span', { style: { fontSize: 10, padding: '0 4px', borderRadius: 9999, background: 'var(--secondary)', color: 'var(--muted-foreground)', flexShrink: 0 }, 'data-pt-tip': uiText(`已压缩 ${scw.compactions} 次`, `Compacted ${scw.compactions}x`) }, `${scw.compactions}`)),
                    scw.usedPercent != null && h('span', { className: 'font-medium text-foreground whitespace-nowrap shrink-0' }, `${scw.usedPercent}%`)),
                  h('div', { className: 'flex items-center gap-2 tabular-nums' },
                    h('div', { style: { flex: 1, height: 4, borderRadius: 9999, overflow: 'hidden', background: 'var(--secondary)' } },
                      h('div', { style: { width: `${pct}%`, height: '100%', background: barColor, borderRadius: 9999 } })),
                    h('span', { style: { fontSize: 11 }, className: 'text-muted-foreground whitespace-nowrap shrink-0' }, scw.maxTokens ? `${tokens(scw.usedTokens)} / ${tokens(scw.maxTokens)}` : tokens(scw.usedTokens))),
                  h('div', { className: 'flex items-center flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums text-muted-foreground', style: { fontSize: 11 } },
                    stel.totalTokens > 0 && h('span', null, `${uiText('总 ', 'Total ')}${tokens(stel.totalTokens)}`),
                    stel.cacheHitPercent != null && h('span', null, `${uiText('缓存 ', 'Cache ')}${stel.cacheHitPercent}%`),
                    stel.tps != null && h('span', null, `${stel.tps} tok/s`),
                    s.costUsd != null && s.costUsd > 0 && h('span', null, moneyText(s.costUsd))));
              })))));
    }

    let sparklineIdSeq = 0;

    function SessionStatsDetails({ data }) {
      useRevision();
      const [hoveredReqIdx, setHoveredReqIdx] = typeof R.useState === 'function' ? R.useState(null) : [null, () => {}];
      const fallbackSparkIdRef = typeof R.useRef === 'function' ? R.useRef(null) : null;
      if (fallbackSparkIdRef && !fallbackSparkIdRef.current) fallbackSparkIdRef.current = `s${++sparklineIdSeq}`;
      const rawSparkUid = typeof R.useId === 'function' ? R.useId() : (fallbackSparkIdRef?.current || `s${++sparklineIdSeq}`);
      const sparkGradId = `agy-spark-grad-${String(rawSparkUid).replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const liveData = (data?.conversationId ? stateForConversation(data.conversationId) : null) || data;
      const stats = liveData?.telemetry || {};
      const rawReqs = Array.isArray(liveData?.requests) ? liveData.requests : [];
      const resolveReqCacheHit = r => {
        if (r?.cacheHitPercent != null && Number.isFinite(Number(r.cacheHitPercent))) {
          return Math.min(100, Math.max(0, Number(Number(r.cacheHitPercent).toFixed(1))));
        }
        const inTok = Number(r?.inputTokens);
        const cacheTok = Number(r?.cacheReadTokens);
        const validIn = Number.isFinite(inTok) && inTok > 0 ? inTok : 0;
        const validCache = Number.isFinite(cacheTok) && cacheTok > 0 ? cacheTok : 0;
        const totalIn = validIn + validCache;
        return totalIn > 0 ? Math.min(100, Math.max(0, Number((validCache / totalIn * 100).toFixed(1)))) : null;
      };
      const buildSmoothPath = pts => {
        if (!pts.length) return '';
        let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i], p1 = pts[i + 1];
          const cx = (p0.x + p1.x) / 2;
          d += ` C${cx.toFixed(1)},${p0.y.toFixed(1)} ${cx.toFixed(1)},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
        }
        return d;
      };
      const isAuxSparkReq = r => r?.kind === 'compaction' || r?.role === 'compaction' || r?.kind === 'checkpoint' || r?.role === 'checkpoint';
      const speedSeries = rawReqs
        .map((r, i) => ({
          v: Number(r?.tps),
          outTok: Number(r?.outputTokens),
          durMs: Number(r?.tpsDurationMs > 0 ? r.tpsDurationMs : r?.durationMs),
          aux: isAuxSparkReq(r),
          cacheHit: resolveReqCacheHit(r),
          idx: i + 1,
          model: typeof r?.model === 'string' ? r.model.trim() : '',
          timestampMs: Number.isFinite(Number(r?.timestampMs)) ? Number(r.timestampMs) : null
        }))
        .filter(x => !x.aux && Number.isFinite(x.v) && x.v > 0)
        .slice(-14);
      const speedAvg = (() => {
        if (!speedSeries.length) return stats?.tps != null && Number.isFinite(Number(stats.tps)) ? Number(stats.tps) : null;
        const weighted = speedSeries.filter(x => Number.isFinite(x.outTok) && x.outTok > 0 && Number.isFinite(x.durMs) && x.durMs > 0);
        if (weighted.length === speedSeries.length) {
          const sumOut = weighted.reduce((n, x) => n + x.outTok, 0);
          const sumDur = weighted.reduce((n, x) => n + x.durMs, 0);
          if (sumDur > 0) return Number((sumOut * 1000 / sumDur).toFixed(1));
        }
        return Number((speedSeries.reduce((n, x) => n + x.v, 0) / speedSeries.length).toFixed(1));
      })();
      const hasCacheSeries = speedSeries.filter(x => x.cacheHit != null).length >= 2;
      const cwW = 244, cwH = 52, padX = 5, padTop = 7, padBot = 5;
      const plotW = cwW - padX * 2;
      let chartCoords = [], chartLinePath = '', chartAreaPath = '', chartAvgY = null, chartLastCoord = null;
      let cacheLinePath = '', cacheIsolatedPts = [], cacheLastCoord = null;
      if (speedSeries.length >= 2) {
        const vals = speedSeries.map(x => x.v);
        const maxVal = Math.max(...vals, speedAvg ?? 0, 1) * 1.08;
        const minVal = Math.max(0, Math.min(...vals, speedAvg ?? vals[0]) * 0.72);
        const span = Math.max(maxVal - minVal, 1);
        const toY = v => cwH - padBot - ((v - minVal) / span) * (cwH - padTop - padBot);
        const cacheToY = pct => cwH - padBot - (Math.min(100, Math.max(0, pct)) / 100) * (cwH - padTop - padBot);
        chartCoords = speedSeries.map((pt, i) => ({
          x: padX + (i / Math.max(speedSeries.length - 1, 1)) * plotW,
          y: toY(pt.v),
          cacheY: pt.cacheHit != null ? cacheToY(pt.cacheHit) : null,
          ...pt
        }));
        chartLinePath = buildSmoothPath(chartCoords);
        chartAreaPath = `${chartLinePath} L${chartCoords[chartCoords.length - 1].x.toFixed(1)},${cwH - 2} L${chartCoords[0].x.toFixed(1)},${cwH - 2} Z`;
        chartLastCoord = chartCoords[chartCoords.length - 1];
        if (speedAvg != null) chartAvgY = toY(speedAvg);
        if (hasCacheSeries) {
          const cacheSegments = [];
          let currentSeg = [];
          for (const c of chartCoords) {
            if (c.cacheY != null) {
              currentSeg.push({ x: c.x, y: c.cacheY });
            } else if (currentSeg.length) {
              cacheSegments.push(currentSeg);
              currentSeg = [];
            }
          }
          if (currentSeg.length) cacheSegments.push(currentSeg);
          cacheLinePath = cacheSegments.filter(seg => seg.length >= 2).map(buildSmoothPath).join(' ');
          cacheIsolatedPts = cacheSegments.filter(seg => seg.length === 1).map(seg => seg[0]);
          cacheLastCoord = [...chartCoords].reverse().find(c => c.cacheY != null) || null;
        }
      }
      const hoveredPt = hoveredReqIdx != null ? chartCoords.find(c => c.idx === hoveredReqIdx) || null : null;
      const fmtSparkTime = ms => {
        if (!Number.isFinite(ms)) return '';
        try { return new Date(ms).toLocaleTimeString(options.language || 'zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }); } catch { return ''; }
      };
      const hoverMeta = hoveredPt ? [hoveredPt.model, fmtSparkTime(hoveredPt.timestampMs)].filter(Boolean).join(' ') : '';
      const subItems = options.subagentTelemetry && liveData?.conversationId === currentId()
        ? subagentList.map(meta => subagentStats.get(meta.id)).filter(Boolean)
        : [];
      let subTokens = 0, subIn = 0, subCache = 0, subReqs = 0, subTools = 0, subCost = 0, subPriced = 0;
      for (const s of subItems) {
        const st = s.telemetry || {};
        subTokens += st.totalTokens || 0;
        subIn += st.inputTokens || 0;
        subCache += st.cacheReadTokens || 0;
        subReqs += st.requestCount || 0;
        subTools += st.toolCount || 0;
        if (typeof s.costUsd === 'number' && Number.isFinite(s.costUsd)) { subCost += s.costUsd; subPriced++; }
      }
      const subCachePct = subIn + subCache > 0 ? Number((subCache / (subIn + subCache) * 100).toFixed(1)) : null;
      return h('div', { className: 'flex flex-col pb-0.5', 'data-testid': 'agy-session-stats' },
        h('div', { className: 'px-2 pt-1.5 pb-1 text-compact font-medium text-muted-foreground' }, t('会话统计')),
        row('轮次 / 步数', `${stats.turnCount} / ${stats.stepCount}`, 'turns'),
        row('累计 Token', tokens(stats.totalTokens), 'tokens'),
        liveData.costUsd != null && row('API 参考费用', moneyText(liveData.costUsd), 'cost'),
        row('平均速度', stats.tps == null ? tokens(null) : `${stats.tps} tok/s`, 'speed'),
        h('div',{'data-pt-tip':t('峰值为单次请求的最高平均速度。')},row('峰值速度', stats.peakTps == null ? tokens(null) : `${stats.peakTps} tok/s`, 'peak')),
        row('最近速度', stats.latestTps == null ? tokens(null) : `${stats.latestTps} tok/s`, 'latest'),
        speedSeries.length >= 2 && h('div', { className: 'agy-spark-card', 'data-testid': 'agy-throughput-sparkline' },
          h('div', { className: 'agy-spark-head' },
            hoveredPt
              ? (hasCacheSeries
                  ? h('span', { className: 'agy-spark-val', 'data-testid': 'agy-spark-req' }, `#${hoveredPt.idx}`)
                  : h('span', { className: 'agy-spark-val', 'data-testid': 'agy-spark-readout' }, `#${hoveredPt.idx} ${hoveredPt.v} tok/s`))
              : h('span', { className: 'agy-spark-title' },
                  hasCacheSeries ? uiText('近期吞吐与缓存', 'Throughput & cache') : uiText('近期吞吐趋势', 'Recent throughput')),
            h('span', { className: 'agy-spark-meta', 'data-testid': 'agy-spark-meta' },
              hoveredPt
                ? (hoverMeta || uiText('单次请求', 'Single request'))
                : (speedAvg != null
                    ? uiText(`近 ${speedSeries.length} 次 均值 ${speedAvg} tok/s`, `Last ${speedSeries.length} avg ${speedAvg} tok/s`)
                    : uiText(`近 ${speedSeries.length} 次`, `Last ${speedSeries.length}`)))),
          h('svg', {
            viewBox: `0 0 ${cwW} ${cwH}`,
            'data-testid': 'agy-spark-svg',
            role: 'img',
            'aria-label': hasCacheSeries
              ? uiText('近期请求吞吐与缓存命中率曲线', 'Recent request throughput and cache hit rate chart')
              : uiText('近期请求吞吐曲线', 'Recent request throughput sparkline'),
            style: { width: '100%', height: cwH, display: 'block', overflow: 'visible', cursor: 'crosshair' },
            onMouseMove: ev => {
              if (!chartCoords.length) return;
              const rect = ev.currentTarget?.getBoundingClientRect?.();
              const width = rect && rect.width > 0 ? rect.width : cwW;
              const height = rect && rect.height > 0 ? rect.height : null;
              const left = rect ? rect.left : 0;
              // Account for SVG xMidYMid meet letterboxing when rendered aspect ratio differs from viewBox.
              const scale = height ? Math.min(width / cwW, height / cwH) : (width / cwW);
              const renderedW = cwW * scale;
              const offsetX = (width - renderedW) / 2;
              const relX = renderedW > 0 ? ((ev.clientX - left - offsetX) / renderedW) * cwW : 0;
              let best = chartCoords[0], bestDist = Infinity;
              for (const c of chartCoords) {
                const d = Math.abs(c.x - relX);
                if (d < bestDist) { bestDist = d; best = c; }
              }
              setHoveredReqIdx(best.idx);
            },
            onMouseLeave: () => setHoveredReqIdx(null)
          },
            h('defs', null,
              h('linearGradient', { id: sparkGradId, x1: '0', y1: '0', x2: '0', y2: '1' },
                h('stop', { offset: '0%', stopColor: 'var(--primary)', stopOpacity: '0.24' }),
                h('stop', { offset: '100%', stopColor: 'var(--primary)', stopOpacity: '0' }))),
            chartAvgY != null && h('line', {
              'data-testid': 'agy-spark-avg-line',
              x1: padX, y1: chartAvgY.toFixed(1), x2: cwW - padX, y2: chartAvgY.toFixed(1),
              stroke: 'var(--muted-foreground)', strokeWidth: 1, strokeDasharray: '3 3', opacity: 0.55
            }),
            h('path', { d: chartAreaPath, fill: `url(#${sparkGradId})` }),
            h('path', { d: chartLinePath, fill: 'none', stroke: 'var(--primary)', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
            hasCacheSeries && cacheLinePath && h('path', {
              'data-testid': 'agy-spark-cache-line',
              d: cacheLinePath, fill: 'none', stroke: 'var(--success)', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', opacity: 0.92
            }),
            hasCacheSeries && cacheIsolatedPts.map((pt, i) => h('circle', {
              key: `iso-${i}`, cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 1.8, fill: 'var(--success)', opacity: 0.9
            })),
            chartLastCoord && !hoveredPt && h(R.Fragment, null,
              h('circle', { cx: chartLastCoord.x.toFixed(1), cy: chartLastCoord.y.toFixed(1), r: 4.5, fill: 'var(--primary)', opacity: 0.22 }),
              h('circle', { cx: chartLastCoord.x.toFixed(1), cy: chartLastCoord.y.toFixed(1), r: 2.5, fill: 'var(--primary)' }),
              cacheLastCoord && h(R.Fragment, null,
                h('circle', { cx: cacheLastCoord.x.toFixed(1), cy: cacheLastCoord.cacheY.toFixed(1), r: 3.5, fill: 'var(--success)', opacity: 0.2 }),
                h('circle', { cx: cacheLastCoord.x.toFixed(1), cy: cacheLastCoord.cacheY.toFixed(1), r: 2, fill: 'var(--success)' }))),
            hoveredPt && h(R.Fragment, null,
              h('line', {
                'data-testid': 'agy-spark-crosshair',
                x1: hoveredPt.x.toFixed(1), y1: 2, x2: hoveredPt.x.toFixed(1), y2: cwH - 2,
                stroke: 'var(--foreground)', strokeWidth: 1, strokeDasharray: '2 2', opacity: 0.35
              }),
              h('circle', {
                'data-testid': 'agy-spark-dot',
                cx: hoveredPt.x.toFixed(1), cy: hoveredPt.y.toFixed(1), r: 3.5,
                fill: 'var(--card, var(--background))', stroke: 'var(--primary)', strokeWidth: 2
              }),
              hoveredPt.cacheY != null && h('circle', {
                'data-testid': 'agy-spark-cache-dot',
                cx: hoveredPt.x.toFixed(1), cy: hoveredPt.cacheY.toFixed(1), r: 3,
                fill: 'var(--card, var(--background))', stroke: 'var(--success)', strokeWidth: 1.8
              }))),
          hasCacheSeries && h('div', { className: 'agy-spark-legend', 'data-testid': 'agy-spark-legend' },
            h('span', { className: 'agy-spark-legend-item' },
              h('span', { className: 'agy-spark-legend-swatch', style: { background: 'var(--primary)' } }),
              hoveredPt
                ? h(R.Fragment, null,
                    h('span', null, uiText('速度', 'Speed')),
                    h('span', { className: 'agy-spark-speed-val', 'data-testid': 'agy-spark-readout' }, `${hoveredPt.v} tok/s`))
                : h('span', null, uiText('速度 (tok/s)', 'Speed (tok/s)'))),
            h('span', { className: 'agy-spark-legend-item' },
              h('span', { className: 'agy-spark-legend-swatch', style: { background: 'var(--success)' } }),
              hoveredPt && hoveredPt.cacheHit != null
                ? h(R.Fragment, null,
                    h('span', null, uiText('缓存命中', 'Cache hit')),
                    h('span', { className: 'agy-spark-cache-val', 'data-testid': 'agy-spark-cache-readout' }, `${hoveredPt.cacheHit}%`))
                : h('span', null, uiText('缓存命中率 (%)', 'Cache hit rate (%)'))))),
        row('缓存命中', stats.cacheHitPercent == null ? tokens(null) : `${stats.cacheHitPercent}%`, 'cache'),
        h(k0,{trigger:uiText('更多统计','More statistics'),defaultExpanded:false},
          row('输入',tokens(stats.inputTokens),'input'),row('缓存读取',tokens(stats.cacheReadTokens),'cache-tokens'),row('输出',tokens(stats.outputTokens),'output'),
          h('div', {
            key: 'thinking',
            className: 'flex items-center justify-between gap-3 pl-4 pr-2 py-1 text-compact tabular-nums',
            'data-testid': 'agy-stats-thinking-row',
            'data-pt-tip': uiText('思考 Token 已计入上方「输出」总量中，不会重复累加到累计 Token。', 'Thinking tokens are already included in Output above and are not double-counted in Total tokens.')
          },
            h('span', { className: 'text-muted-foreground' }, t('思考 Token')),
            h('span', { className: 'text-foreground whitespace-nowrap' },
              stats.outputTokens > 0 && stats.thinkingTokens > 0
                ? `${tokens(stats.thinkingTokens)} (${Math.min(100, Math.round(stats.thinkingTokens / stats.outputTokens * 100))}%)`
                : tokens(stats.thinkingTokens))),
          row('请求次数',String(stats.requestCount),'requests'),row('错误次数',String(stats.errorCount),'errors'),row('工具调用',String(stats.toolCount),'tool-count')),
        separator('time-separator'),
        row('模型用时', duration(stats.modelTimeMs), 'model'), row('工具用时', duration(stats.toolTimeMs), 'tools'),
        row('首 Token 延迟', formatLatency(stats.avgTtftMs), 'ttft'),
        subItems.length > 0 && h(R.Fragment, null,
          separator('subagent-stats-separator'),
          h('div', { className: 'px-2 pt-1 pb-0.5' }, h(SubagentSectionHeader, { label: uiText('子智能体汇总', 'Subagents'), count: subItems.length, testId: 'agy-subagent-stats-summary' })),
          row(uiText('子智能体 Token', 'Subagent tokens'), tokens(subTokens), 'sub-total-tokens'),
          row(uiText('含子智能体总计', 'Combined total'), tokens((stats.totalTokens || 0) + subTokens), 'combined-tokens'),
          row(uiText('请求 / 工具调用', 'Requests / tools'), `${subReqs} / ${subTools}`, 'sub-reqs-tools'),
          subCachePct != null && row(uiText('子智能体缓存命中', 'Subagent cache'), `${subCachePct}%`, 'sub-cache-pct'),
          subPriced > 0 && row(uiText('子智能体参考费用', 'Subagent est. cost'), moneyText(subCost), 'sub-cost-total'),
          subPriced > 0 && liveData.costUsd != null && row(uiText('含子智能体总费用', 'Combined est. cost'), moneyText(liveData.costUsd + subCost), 'combined-cost')));
    }

    function SpeedIcon({ tps }) {
      // Circular dashboard dial inspired by Remix Icon dashboard-2-line, matched 1:1 to Ring (16x16 circle).
      // Logarithmic scale keeps ~47 tok/s near center (0 deg) while still differentiating 100-240+ tok/s models.
      const deg = tps == null
        ? -80
        : Math.round(Math.max(-105, Math.min(105, -105 + (Math.log1p(Math.max(0, Number(tps)) / 15) / Math.log1p(240 / 15)) * 210)));
      return h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', className: 'shrink-0', 'aria-hidden': true },
        h('circle', { cx: 12, cy: 12, r: 9.1, strokeWidth: 2.15 }),
        h('path', { d: 'M7.7 16.3a6.1 6.1 0 1 1 8.6 0', strokeWidth: 1.55, strokeOpacity: 0.35 }),
        h('line', { x1: 12, y1: 12.2, x2: 12, y2: 6.4, strokeWidth: 2, style: { transformOrigin: '12px 12.2px', transform: `rotate(${deg}deg)`, transition: 'transform 220ms ease-out' } }),
        h('circle', { cx: 12, cy: 12.2, r: 1.5, fill: 'currentColor', stroke: 'none' }));
    }

    function QuotaRing({ percent, size = 16 }) {
      const clamped = Math.min(100, Math.max(0, percent ?? 0));
      return h('svg', { width: size, height: size, viewBox: '0 0 18 18', className: 'shrink-0', 'aria-hidden': true },
        h('circle', { cx: 9, cy: 9, r: 6.5, fill: 'none', stroke: 'currentColor', strokeOpacity: 0.2, strokeWidth: 1.9 }),
        h('circle', {
          cx: 9, cy: 9, r: 6.5, fill: 'none', stroke: 'currentColor', strokeWidth: 1.9,
          strokeLinecap: 'round',
          strokeDasharray: 40.84,
          strokeDashoffset: 40.84 * (1 - clamped / 100),
          transform: 'rotate(-90 9 9)'
        }),
        h('path', { d: 'M9.6 5.5L7.1 9.4H9.1L8.4 12.5L10.9 8.6H8.9Z', fill: 'currentColor' }));
    }

    function DualQuotaRing({ outerPercent, innerPercent, outerColor, innerColor, muted = false, size = 17 }) {
      const outerClamped = Math.min(100, Math.max(0, outerPercent ?? 0));
      const innerClamped = Math.min(100, Math.max(0, innerPercent ?? 0));
      const outerStroke = outerColor || 'currentColor';
      const innerStroke = innerColor || 'currentColor';
      const outerCirc = 46.5; // 2 * pi * 7.4
      const innerCirc = 25.76; // 2 * pi * 4.1
      return h('svg', { width: size, height: size, viewBox: '0 0 18 18', className: 'shrink-0', 'data-testid': 'agy-dual-quota-ring', 'aria-hidden': true },
        h('circle', { cx: 9, cy: 9, r: 7.4, fill: 'none', stroke: outerStroke, strokeOpacity: 0.2, strokeWidth: 2 }),
        outerClamped > 0 && h('circle', {
          cx: 9, cy: 9, r: 7.4, fill: 'none', stroke: outerStroke, strokeWidth: 2,
          strokeLinecap: 'round',
          strokeDasharray: outerCirc,
          strokeDashoffset: outerCirc * (1 - outerClamped / 100),
          transform: 'rotate(-90 9 9)',
          'data-ring': '5h'
        }),
        h('circle', { cx: 9, cy: 9, r: 4.1, fill: 'none', stroke: innerStroke, strokeOpacity: muted ? 0.16 : 0.22, strokeWidth: 2 }),
        innerClamped > 0 && h('circle', {
          cx: 9, cy: 9, r: 4.1, fill: 'none', stroke: innerStroke, strokeOpacity: muted ? 0.72 : 1, strokeWidth: 2,
          strokeLinecap: 'round',
          strokeDasharray: innerCirc,
          strokeDashoffset: innerCirc * (1 - innerClamped / 100),
          transform: 'rotate(-90 9 9)',
          'data-ring': 'weekly'
        }));
    }

    function readQuotaResetMs(b, frac) {
      if (frac != null && frac >= 1 && b?.description === '') return null;
      const D = globalThis.__agyDashboard;
      if (D?.timestampToMs) return D.timestampToMs(b?.resetTime ?? b?.resetTimeMs);
      if (Number.isFinite(b?.resetTimeMs)) return b.resetTimeMs;
      if (b?.resetTime?.seconds != null) return Number(b.resetTime.seconds) * 1000 + Math.floor((Number(b.resetTime.nanos) || 0) / 1e6);
      return null;
    }

    function QuotaProgressBar({ pct, color }) {
      const clamped = Math.min(100, Math.max(0, Number.isFinite(pct) ? pct : 0));
      return h('div', {
        style: {
          width: '100%',
          height: 6,
          borderRadius: 9999,
          background: 'color-mix(in srgb, var(--foreground) 11%, transparent)',
          overflow: 'hidden'
        },
        'aria-hidden': true,
        'data-testid': 'agy-quota-progress-bar',
        'data-percent': String(Math.round(clamped))
      }, clamped > 0 && h('div', {
        'data-testid': 'agy-quota-progress-fill',
        style: {
          width: `${clamped}%`,
          minWidth: 4,
          height: '100%',
          borderRadius: 9999,
          background: color,
          transition: 'width 200ms ease'
        }
      }));
    }

    function ComposerQuotaDetails({ modelLabel }) {
      useRevision();
      const [refreshing, setRefreshing] = R.useState ? R.useState(false) : [false, () => {}];
      const groups = Array.isArray(account?.groups) ? account.groups : [];
      const activeQuota = resolveComposerQuota(modelLabel, options.composerQuotaWindow);
      const H = globalThis.__agyAccounts || null;
      const lang = options.language || 'zh-CN';
      const now = Date.now();
      const shortLabel = g => {
        const m = H?.quotaGroupMeta?.(g);
        if (m?.compactName) return m.compactName;
        const name = g?.displayName || '';
        return /argon/i.test(name) ? 'Argon' : /claude|gpt/i.test(name) ? 'Claude/GPT' : /gemini/i.test(name) ? 'Gemini' : name || '-';
      };
      const fmtCompactReset = ms => {
        if (!Number.isFinite(ms)) return '';
        const diffMs = ms - now;
        if (diffMs <= 0) return '';
        const totalMin = Math.max(1, Math.ceil(diffMs / 60000));
        const days = Math.floor(totalMin / 1440);
        const hours = Math.floor((totalMin % 1440) / 60);
        const mins = totalMin % 60;
        if (lang.startsWith('zh-')) {
          const text = days > 0
            ? (hours > 0 ? `${days}天${hours}小时后` : `${days}天后`)
            : hours > 0
              ? (mins > 0 ? `${hours}小时${mins}分后` : `${hours}小时后`)
              : `${mins}分后`;
          return toTw(text);
        }
        if (lang === 'tr') {
          if (days > 0) return hours > 0 ? `${days}g ${hours}sa` : `${days}g`;
          if (hours > 0) return mins > 0 ? `${hours}sa ${mins}dk` : `${hours}sa`;
          return `${mins}dk`;
        }
        if (lang === 'th') {
          if (days > 0) return hours > 0 ? `${days} วัน ${hours} ชม.` : `${days} วัน`;
          if (hours > 0) return mins > 0 ? `${hours} ชม. ${mins} น.` : `${hours} ชม.`;
          return `${mins} น.`;
        }
        if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
        if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
        return `${mins}m`;
      };
      const fmtResetTip = ms => {
        if (!Number.isFinite(ms) || ms <= now) return '';
        if (H?.formatResetCountdown) return H.formatResetCountdown(ms, now, lang);
        return '';
      };
      const rows = groups.map((group, idx) => {
        const buckets = (Array.isArray(group?.buckets) ? group.buckets : [])
          .filter(b => b && b.disabled !== true)
          .map(b => {
            const raw = b?.remaining?.case === 'remainingFraction' ? b.remaining.value : b?.remainingFraction;
            const frac = typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : null;
            if (frac == null) return null;
            const win = b?.window === 'weekly' || /weekly/i.test(b?.bucketId || '') ? 'weekly' : '5h';
            const pct = Math.round(frac * 100);
            const resetMs = readQuotaResetMs(b, frac);
            return { id: b?.bucketId || `${idx}-${win}`, win, pct, resetMs };
          })
          .filter(Boolean);
        const ordered = [...buckets.filter(b => b.win === '5h'), ...buckets.filter(b => b.win === 'weekly')];
        if (!ordered.length) return null;
        const isCurrent = Boolean(activeQuota?.groupName && group?.displayName === activeQuota.groupName);
        return { group, idx, ordered, isCurrent };
      }).filter(Boolean);
      const hairlineStyle = { borderTop: '1px solid color-mix(in srgb, var(--border) 60%, transparent)' };
      const openBtn = h('button', {
        type: 'button',
        className: 'flex items-center justify-between w-full text-muted-foreground hover:text-foreground transition-colors cursor-pointer bg-transparent border-0 p-0',
        style: { fontSize: 12, fontWeight: 'var(--agy-fw-medium, 500)', lineHeight: 1.3 },
        'data-testid': 'agy-composer-quota-open-tab',
        onClick: () => { openManagementTab('quota'); }
      },
        h('span', null, uiText('查看账号与额度', 'View accounts & quota')),
        h('svg', { width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', className: 'shrink-0 opacity-70', 'aria-hidden': true },
          h('path', { d: 'M9 6l6 6-6 6' })));
      return h('div', { className: 'flex flex-col', 'data-testid': 'agy-composer-quota-details' },
        h('div', {
          className: 'px-3 pt-2.5 pb-2 flex items-center justify-between text-xs font-medium text-muted-foreground',
          style: { fontSize: 12, lineHeight: 1.3 }
        },
          h('span', null, uiText('账号额度', 'Account quota')),
          typeof dq === 'function' && h(Uy, {
            variant: 'ghost', size: 'icon', type: 'button',
            className: 'h-5 w-5 rounded text-muted-foreground hover:text-foreground',
            style: { width: 20, height: 20, padding: 0, border: 0 },
            disabled: refreshing,
            'aria-label': uiText('刷新当前账号额度', 'Refresh current account quota'),
            'data-testid': 'agy-composer-quota-refresh',
            onClick: () => {
              if (refreshing) return;
              setRefreshing(true);
              void Promise.resolve(refreshAccount(true)).catch(() => {}).finally(() => { if (!disposed) setRefreshing(false); });
            }
          }, h(dq, { name: 'refresh', size: 13, className: refreshing ? 'animate-spin' : '' }))),
        rows.length > 0
          ? rows.map(({ group, idx, ordered, isCurrent }) => h('div', {
              key: group.displayName || idx,
              className: 'border-t border-border/60 px-3 py-2.5 flex flex-col gap-2',
              style: hairlineStyle,
              'data-testid': `agy-composer-quota-group-${idx}`,
              'data-active': isCurrent ? 'true' : undefined
            },
              h('div', { className: 'flex items-center gap-1.5 min-w-0' },
                h('span', {
                  className: 'w-1.5 h-1.5 rounded-full shrink-0',
                  style: {
                    width: 6,
                    height: 6,
                    borderRadius: 9999,
                    flexShrink: 0,
                    background: isCurrent ? 'var(--primary)' : 'color-mix(in srgb, var(--muted-foreground) 45%, transparent)'
                  },
                  'aria-hidden': true
                }),
                h('span', {
                  className: 'truncate',
                  'data-testid': `agy-composer-quota-group-title-${idx}`,
                  style: {
                    fontSize: 13,
                    fontWeight: 'var(--agy-fw-semibold, 600)',
                    lineHeight: 1.3,
                    color: isCurrent ? 'var(--foreground)' : 'color-mix(in srgb, var(--foreground) 84%, transparent)'
                  }
                }, shortLabel(group))),
              ...ordered.map(b => {
                const winLabel = b.win === 'weekly' ? uiText('周', 'Weekly') : '5h';
                const resetText = fmtCompactReset(b.resetMs);
                const resetTip = fmtResetTip(b.resetMs);
                const pctColor = b.pct < 10
                  ? 'var(--error)'
                  : b.pct < 25
                    ? 'var(--warning)'
                    : isCurrent
                      ? 'var(--foreground)'
                      : 'color-mix(in srgb, var(--foreground) 84%, transparent)';
                const barColor = b.pct < 10
                  ? 'var(--error)'
                  : b.pct < 25
                    ? 'var(--warning)'
                    : isCurrent
                      ? 'var(--primary)'
                      : 'color-mix(in srgb, var(--primary) 52%, var(--muted-foreground))';
                return h('div', { key: b.id, className: 'flex flex-col gap-1 tabular-nums', 'data-testid': `agy-composer-quota-bucket-${idx}-${b.win}` },
                  h('div', { className: 'flex items-center justify-between gap-2' },
                    h('span', {
                      className: 'shrink-0',
                      style: {
                        fontSize: 11.5,
                        fontWeight: 'var(--agy-fw-medium, 500)',
                        lineHeight: 1.3,
                        color: 'var(--muted-foreground)'
                      }
                    }, winLabel),
                    h('span', { className: 'flex items-center gap-2 min-w-0' },
                      resetText && h('span', {
                        className: 'tabular-nums truncate',
                        style: {
                          fontSize: 11,
                          lineHeight: 1.3,
                          color: 'color-mix(in srgb, var(--muted-foreground) 86%, transparent)'
                        },
                        'data-pt-tip': resetTip || undefined
                      }, resetText),
                      h('span', {
                        className: 'tabular-nums shrink-0',
                        style: {
                          fontSize: 12,
                          fontWeight: 'var(--agy-fw-semibold, 600)',
                          lineHeight: 1.3,
                          color: pctColor,
                          minWidth: '2.6em',
                          textAlign: 'right'
                        }
                      }, `${b.pct}%`))),
                  h(QuotaProgressBar, { pct: b.pct, color: barColor }));
              })))
          : h('div', { className: 'border-t border-border/60 px-3 py-2.5 text-muted-foreground', style: { ...hairlineStyle, fontSize: 12 } }, uiText('暂无可用额度数据', 'No quota data available')),
        h('div', { className: 'border-t border-border/60 mt-0.5 px-3 py-2', style: hairlineStyle },
          typeof KC === 'function' ? h(KC, { asChild: true }, openBtn) : openBtn));
    }

    function SidebarEntry() {
      let toast = null;
      try { toast = typeof um === 'function' ? um() : null; } catch {}
      R.useEffect?.(() => { if (toast) { notify = toast; flushPendingSwitchMismatchToast(); } }, [toast]);
      return panels?.Sidebar ? h(panels.Sidebar) : null;
    }

    function NativeEntry({ data, modelLabel = '', quotaInfo = null, quotaItems = null }) {
      // Use the exact same providers, components, portals and motion as Antigravity.
      let toast = null;
      try { toast = typeof um === 'function' ? um() : null; } catch {}
      R.useEffect(() => { if (toast) { notify = toast; flushPendingSwitchMismatchToast(); } }, [toast]);
      const hasConversation = Boolean(data?.conversationId);
      const showContext = Boolean(hasConversation && options.contextRing);
      const showSpeed = Boolean(hasConversation && options.speedStats);
      const resolvedQuotaItems = Array.isArray(quotaItems) && quotaItems.length ? quotaItems : (quotaInfo ? [quotaInfo] : []);
      const showQuota = Boolean(options.composerQuota && resolvedQuotaItems.length);
      if (!showContext && !showSpeed && !showQuota) return null;
      const mutedIndicators = options.composerIndicatorTone === 'muted';
      const compactIndicators = Boolean(options.composerIndicatorCompact);
      const cw = data?.contextWindow || {}, stats = data?.telemetry || {};
      const compactPrefix = cw.compactedPending ? '≈' : '';
      const ringText = cw.usedPercent == null
        ? ((cw.usedTokens || 0) > 0 ? `${compactPrefix}${tokens(cw.usedTokens)}` : '')
        : (cw.usedPercent > 0 ? `${compactPrefix}${cw.usedPercent}%` : ((cw.usedTokens || 0) > 0 ? `${compactPrefix}<0.1%` : ''));
      const showRingLabel = Boolean(ringText && !compactIndicators);
      const isOverCapacity = cw.usedPercent == null && Number(cw.reportedMaxTokens) > 0 && (cw.usedTokens || 0) > Number(cw.reportedMaxTokens);
      const ringPercent = isOverCapacity ? 100 : cw.usedPercent;
      const ringColor = mutedIndicators ? undefined : ((isOverCapacity || cw.usedPercent >= 95) ? 'var(--error)' : cw.usedPercent >= 80 ? 'var(--warning)' : undefined);
      const liveSpeed = stats?.latestTps ?? stats?.tps ?? null;
      const showSpeedLabel = Boolean(liveSpeed != null && !compactIndicators);
      const speedColor = (mutedIndicators || liveSpeed == null) ? undefined : liveSpeed >= 60 ? 'var(--success)' : liveSpeed < 25 ? 'var(--warning)' : undefined;
      const isDualQuota = resolvedQuotaItems.length > 1;
      return h('span', { className: 'inline-flex items-center gap-0.5' },
        showContext && h(HC, { placement: 'top-end', disableMobileSheet: false },
          h(IC, { asChild: true }, h(Uy, {
            variant: 'ghost', size: showRingLabel ? 'sm' : 'icon', type: 'button',
            'aria-label': t('上下文窗口'), 'data-testid': 'agy-context-ring-trigger',
            'data-indicator-tone': mutedIndicators ? 'muted' : 'semantic',
            'data-indicator-compact': compactIndicators ? 'true' : undefined,
            className: `${showRingLabel ? 'gap-1.5 ' : ''}text-muted-foreground${mutedIndicators ? ' hover:text-foreground' : ''}`,
            style: { color: ringColor }
          }, h(Ring, { percent: ringPercent }), showRingLabel ? h('span', { className: 'text-sm tabular-nums agy-composer-label' }, ringText) : null)),
          h(JC, { className: '!w-80 max-h-[80vh] overflow-y-auto pt-popover-card', 'data-testid': 'agy-context-popup', 'aria-label': t('上下文窗口'), role: 'dialog' }, h(ContextDetails, { data }))),
        showSpeed && h(HC, { placement: 'top-end', disableMobileSheet: false },
          h(IC, { asChild: true }, h(Uy, {
            variant: 'ghost', size: showSpeedLabel ? 'sm' : 'icon', type: 'button',
            'aria-label': t('会话统计'), 'data-testid': 'agy-speed-stats-trigger',
            'data-indicator-tone': mutedIndicators ? 'muted' : 'semantic',
            'data-indicator-compact': compactIndicators ? 'true' : undefined,
            className: `${showSpeedLabel ? 'gap-1 ' : ''}text-muted-foreground${mutedIndicators ? ' hover:text-foreground' : ''}`,
            style: { color: speedColor }
          }, h(SpeedIcon, { tps: liveSpeed }), showSpeedLabel ? h('span', { className: 'text-sm tabular-nums agy-composer-label' }, `${liveSpeed} tok/s`) : null)),
          h(JC, { className: '!w-72 max-h-[80vh] overflow-y-auto pt-popover-card', 'data-testid': 'agy-stats-popup', 'aria-label': t('会话统计'), role: 'dialog' }, h(SessionStatsDetails, { data }))),
        showQuota && (() => {
          const quotaToneColor = pct => mutedIndicators ? undefined : (pct < 20 ? 'var(--error)' : pct < 50 ? 'var(--warning)' : 'var(--success)');
          const showItemLabel = !compactIndicators;
          if (isDualQuota) {
            const fiveHItem = resolvedQuotaItems.find(it => it.window === '5h') || resolvedQuotaItems[0];
            const weeklyItem = resolvedQuotaItems.find(it => it.window === 'weekly') || resolvedQuotaItems[1];
            const fiveHPct = Math.round(Math.max(0, Math.min(1, fiveHItem.fraction)) * 100);
            const weeklyPct = Math.round(Math.max(0, Math.min(1, weeklyItem.fraction)) * 100);
            const fiveHColor = quotaToneColor(fiveHPct);
            const weeklyColor = quotaToneColor(weeklyPct);
            return h(HC, { key: 'quota-both', placement: 'top-end', disableMobileSheet: false },
              h(IC, { asChild: true }, h(Uy, {
                variant: 'ghost', size: showItemLabel ? 'sm' : 'icon', type: 'button',
                'aria-label': `${uiText('5 小时限额', '5-hour limit')} ${fiveHPct}%, ${uiText('周限额', 'Weekly limit')} ${weeklyPct}%`,
                'data-testid': 'agy-composer-quota-trigger',
                'data-indicator-tone': mutedIndicators ? 'muted' : 'semantic',
                'data-indicator-compact': compactIndicators ? 'true' : undefined,
                'data-window': 'both',
                'data-percent': `${fiveHPct}/${weeklyPct}`,
                'data-percent-5h': String(fiveHPct),
                'data-percent-weekly': String(weeklyPct),
                className: `${showItemLabel ? 'gap-1.5 ' : ''}text-muted-foreground${mutedIndicators ? ' hover:text-foreground' : ''}`
              },
                h(DualQuotaRing, { outerPercent: fiveHPct, innerPercent: weeklyPct, outerColor: fiveHColor, innerColor: weeklyColor, muted: mutedIndicators }),
                showItemLabel ? h('span', { className: 'inline-flex items-center gap-1 text-sm tabular-nums agy-composer-label' },
                  h('span', { style: fiveHColor ? { color: fiveHColor } : undefined, 'data-testid': 'agy-composer-quota-5h-label' }, `${fiveHPct}%`),
                  h('span', { style: { color: 'color-mix(in srgb, var(--muted-foreground) 50%, transparent)', fontSize: '0.85em' }, 'aria-hidden': true }, '/'),
                  h('span', { style: weeklyColor ? { color: weeklyColor } : undefined, 'data-testid': 'agy-composer-quota-weekly-label' }, `${weeklyPct}%`)) : null)),
              h(JC, { className: '!w-[268px] max-h-[80vh] overflow-y-auto pt-popover-card', 'data-testid': 'agy-composer-quota-popover', 'aria-label': uiText('账号额度', 'Account quota'), role: 'dialog' }, h(ComposerQuotaDetails, { modelLabel })));
          }
          const item = resolvedQuotaItems[0];
          const itemPct = Math.round(Math.max(0, Math.min(1, item.fraction)) * 100);
          const itemColor = quotaToneColor(itemPct);
          return h(HC, { key: `quota-${item.window}`, placement: 'top-end', disableMobileSheet: false },
            h(IC, { asChild: true }, h(Uy, {
              variant: 'ghost', size: showItemLabel ? 'sm' : 'icon', type: 'button',
              'aria-label': `${uiText('剩余额度', 'Remaining quota')} ${itemPct}%`,
              'data-testid': 'agy-composer-quota-trigger',
              'data-indicator-tone': mutedIndicators ? 'muted' : 'semantic',
              'data-indicator-compact': compactIndicators ? 'true' : undefined,
              'data-window': item.window,
              'data-percent': String(itemPct),
              className: `${showItemLabel ? 'gap-1 ' : ''}text-muted-foreground${mutedIndicators ? ' hover:text-foreground' : ''}`,
              style: { color: itemColor }
            }, h(QuotaRing, { percent: itemPct }), showItemLabel ? h('span', { className: 'text-sm tabular-nums agy-composer-label' }, `${itemPct}%`) : null)),
            h(JC, { className: '!w-[268px] max-h-[80vh] overflow-y-auto pt-popover-card', 'data-testid': 'agy-composer-quota-popover', 'aria-label': uiText('账号额度', 'Account quota'), role: 'dialog' }, h(ComposerQuotaDetails, { modelLabel })));
        })());
    }

    function ToolDetails({ turn }) {
      return h('div', { className: 'flex flex-col pl-3', 'data-testid': 'agy-tool-details' }, ...turn.toolGroups.map(group =>
        h(k0, { key: group.groupKey, trigger: `${group.groupLabel} (${group.items.length})`, defaultExpanded: true },
          ...group.items.map(item => h(k0, { key: item.id, trigger: h('span', { className: 'truncate text-sm' }, item.itemLabel) },
            h('div', { className: 'px-2 py-1 text-sm text-muted-foreground' },
              h('pre', { className: 'whitespace-pre-wrap break-words rounded-md bg-secondary p-2 overflow-auto max-h-52' }, item.detailTitle),
              item.outputPreview && h('pre', { className: 'whitespace-pre-wrap break-words rounded-md bg-secondary p-2 overflow-auto max-h-52' }, item.outputPreview)))))));
    }

    function Completion({ turn, tooltipOnly, tooltipId }) {
      return h(R.Fragment, null,
        !tooltipOnly && (options.toolDetails && turn.toolCalls.length ? h(k0, {
          trigger: h('span', { className: 'text-sm text-muted-foreground', 'data-tooltip-id': tooltipId }, `${uiText('用时','Worked for')} ${duration(turn.durationMs)}`),
          defaultExpanded: false, dataTestId: 'agy-completion-tools-toggle'
        }, h(ToolDetails, { turn })) : h('span', { className: 'inline-flex items-center gap-1 text-sm text-muted-foreground tabular-nums px-2 py-1', tabIndex: 0, 'data-tooltip-id': tooltipId, 'data-testid': 'agy-completion-time' }, `${uiText('用时','Worked for')} ${duration(turn.durationMs)}`)),
        h(Sy, { id: tooltipId, place: 'right' }, completed(turn.completedAtIso)));
    }

    function ResponseActions({ turn, conversationId }) {
      return h(HC, { placement: 'top-end' },
        h(IC, { asChild: true }, h(Uy, { variant: 'ghost', size: 'icon', 'aria-label': t('回答操作'), 'data-testid': 'agy-response-actions' }, h(dq, { name: 'more_horiz', size: 16 }))),
        h(JC, { className: '!w-52', arrowNavigable: true },
          h(KC, { asChild: true }, h(GC, { icon: h(dq, { name: 'fork_left', size: 16 }), 'data-testid': 'agy-fork-response', onClick: () => { void branchAndNavigate(conversationId, turn.stepIndexEnd); } }, t('分支到新聊天')))));
    }

    const turnValueSig = t => t ? JSON.stringify([t.turnNumber, t.status, t.stepIndexStart, t.stepIndexEnd,
      t.durationMs, t.completedAtIso, t.toolCalls?.length, t.modelName, t.models, t.shortModel,
      t.newInputTokens, t.cacheReadTokens, t.totalInputTokens, t.outputTokens, t.thinkingTokens,
      t.cacheHitPercent, t.requestCount, t.tps, t.costUsd, t.isCompactionTurn, t.compactionCount, t.compactionDurationMs]) : '';
    function ResponseTurnMeta({ turn }) {
      const fmtCost = Number.isFinite(turn?.costUsd) && turn.costUsd >= 0 ? moneyText(turn.costUsd) : '';
      if (!turn || (!turn.isCompactionTurn && !fmtCost && !turn.shortModel && !turn.totalInputTokens && !turn.outputTokens && turn.cacheHitPercent == null)) return null;
      const compact = turn.isCompactionTurn === true;
      const tipLines = compact ? [uiText('上下文压缩', 'Context compaction')] : [];
      const modelFull = turn.models?.length ? turn.models.join(' → ') : turn.modelName;
      if (modelFull) tipLines.push(`${uiText('模型', 'Model')}: ${modelFull}`);
      if (turn.totalInputTokens > 0) {
        tipLines.push(`${uiText('总输入', 'Total input')}: ${tokens(turn.totalInputTokens)} (${uiText('新增', 'New')} ${tokens(turn.newInputTokens)} / ${uiText('缓存', 'Cached')} ${tokens(turn.cacheReadTokens)})`);
      }
      if (turn.cacheHitPercent != null) tipLines.push(`${uiText('缓存命中', 'Cache hit')}: ${turn.cacheHitPercent}%`);
      if (turn.outputTokens > 0) tipLines.push(`${uiText('输出', 'Output')}: ${tokens(turn.outputTokens)}`);
      if (turn.thinkingTokens > 0) tipLines.push(`${uiText('思考', 'Thinking')}: ${tokens(turn.thinkingTokens)}`);
      if (turn.tps != null) tipLines.push(`${uiText('速度', 'Speed')}: ${turn.tps} tok/s`);
      const count = compact ? turn.compactionCount : turn.requestCount;
      if (count > 0) tipLines.push(`${uiText('请求', 'Requests')}: ${count}${uiText(' 次', '')}`);
      if (compact && turn.durationMs != null) {
        const time = duration(turn.durationMs);
        tipLines.push(uiText(`压缩总耗时：${time}`, `Compaction duration: ${time}`));
      }
      if (fmtCost) tipLines.push(`${uiText('费用', 'Cost')}: ${fmtCost}`);
      const hasIo = turn.totalInputTokens > 0 || turn.outputTokens > 0;
      return h('span', {
        className: `inline-flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-muted-foreground tabular-nums select-text ${compact ? 'justify-end' : 'ml-2'}`,
        'data-testid': 'agy-turn-meta',
        'data-pt-tip': tipLines.join('\n') || undefined
      },
      compact && h('span', { className: 'font-medium' }, uiText('压缩', 'Compact')),
      (turn.shortModel || compact) && h('span', {
        className: 'px-1.5 py-0.5 rounded bg-secondary/70 text-secondary-foreground font-medium',
        style: { fontSize: '11px', lineHeight: 1.2 }
      }, turn.shortModel || uiText('未知模型', 'Unknown model')),
      turn.cacheHitPercent != null && h('span', null, `${uiText('缓存', 'Cache')} ${turn.cacheHitPercent}%`),
      hasIo && h('span', null, `${uiText('输入', 'In')} ${tokens(turn.totalInputTokens)} / ${uiText('输出', 'Out')} ${tokens(turn.outputTokens)}`),
      fmtCost && h('span', null, fmtCost));
    }

    function MessageEdit({ user }) {
      const message = adapter.userMessage(user);
      R.useEffect(() => () => { if (adapter.pendingEdit?.element === user) adapter.suspendEdit?.(); }, [user]);
      if (!message) return null;
      const viewOnly = adapter.providers(user).find(p => p.value?.stepHandler)?.value?.stepHandler?.isViewOnlyMode?.();
      if (viewOnly || message.status === I.CortexStepStatus.CLEARED) return null;
      return h(Uy, {
        variant: 'ghost', size: 'icon',
        tooltip: t('编辑消息'),
        'aria-label': t('编辑消息'),
        'data-testid': 'agy-edit-message',
        onClick: async event => {
          event.stopPropagation();
          try {
            await adapter.beginEdit(user, {
              label: uiText('正在编辑此条消息（发送后将从此处重新生成）', 'Editing message (sending will regenerate from this turn)'),
              cancelLabel: t('取消')
            });
          } catch (failure) { notify?.({ title: t('消息发送失败'), message: failure.message, tag: 'agy-edit-error' }); }
        }
      }, h(dq, { name: 'edit', size: 16 }));
    }

    function resolveComposerQuotaBuckets(modelLabel) {
      const groups = account?.groups;
      if (!Array.isArray(groups) || !groups.length) return null;
      const label = String(modelLabel || adapter.capabilities?.()?.model || '');
      const hasArgon = groups.some(g => /argon/i.test(g?.displayName || '') || (g?.buckets || []).some(b => /argon/i.test(b?.bucketId || '')));
      const wantKey = /claude|gpt/i.test(label) ? 'claude' : (hasArgon && /argon/i.test(label)) ? 'argon' : 'gemini';
      const matchGroup = groups.find(g => {
        const text = `${g?.displayName || ''} ${(g?.buckets || []).map(b => b?.bucketId || '').join(' ')}`;
        if (wantKey === 'claude') return /claude|gpt|\b3p\b/i.test(text);
        if (wantKey === 'argon') return /argon/i.test(text);
        return /gemini/i.test(text);
      }) || groups[0];
      if (!matchGroup) return null;
      const readFrac = b => {
        const raw = b?.remaining?.case === 'remainingFraction' ? b.remaining.value : b?.remainingFraction;
        return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : null;
      };
      const buckets = (Array.isArray(matchGroup.buckets) ? matchGroup.buckets : []).filter(b => b && b.disabled !== true).map(b => ({
        window: b?.window === 'weekly' || /weekly/i.test(b?.bucketId || '') ? 'weekly' : '5h',
        fraction: readFrac(b)
      })).filter(b => b.fraction != null);
      if (!buckets.length) return null;
      return {
        fiveH: buckets.find(b => b.window === '5h') || null,
        weekly: buckets.find(b => b.window === 'weekly') || null,
        groupName: matchGroup.displayName || ''
      };
    }

    function resolveComposerQuota(modelLabel, winMode) {
      const resolved = resolveComposerQuotaBuckets(modelLabel);
      if (!resolved) return null;
      const { fiveH, weekly, groupName } = resolved;
      const mode = winMode || options.composerQuotaHaloWindow || 'auto';
      const active = mode === 'weekly'
        ? (weekly || fiveH)
        : (mode === '5h' || mode === 'both')
          ? (fiveH || weekly)
          : (fiveH && weekly) ? (weekly.fraction < fiveH.fraction ? weekly : fiveH) : (fiveH || weekly);
      return active ? { fraction: active.fraction, window: active.window, groupName } : null;
    }

    function resolveComposerQuotaItems(modelLabel, winMode) {
      const mode = winMode || options.composerQuotaWindow || 'auto';
      if (mode === 'both') {
        const resolved = resolveComposerQuotaBuckets(modelLabel);
        if (!resolved) return [];
        return [resolved.fiveH, resolved.weekly]
          .filter(Boolean)
          .map(b => ({ fraction: b.fraction, window: b.window, groupName: resolved.groupName }));
      }
      const single = resolveComposerQuota(modelLabel, mode);
      return single ? [single] : [];
    }

    const BEAM_PALETTES = {
      gemini: [
        [0.26, 0.52, 0.96, 1],
        [0.61, 0.45, 0.80, 1],
        [0.92, 0.26, 0.21, 1],
        [0.98, 0.55, 0.20, 1],
        [0.98, 0.74, 0.02, 1],
        [0.20, 0.66, 0.33, 1]
      ],
      aurora: [
        [0.16, 0.88, 0.62, 1],
        [0.15, 0.74, 0.98, 1],
        [0.46, 0.38, 0.98, 1],
        [0.86, 0.44, 0.98, 1]
      ],
      colorful: [
        [0.20, 0.82, 0.44, 1],
        [0.18, 0.58, 0.95, 1],
        [0.68, 0.34, 0.95, 1],
        [0.98, 0.34, 0.64, 1],
        [0.98, 0.62, 0.22, 1]
      ],
      neon: [
        [0.00, 0.84, 0.98, 1],
        [0.28, 0.40, 1.00, 1],
        [0.82, 0.20, 0.98, 1],
        [0.98, 0.20, 0.58, 1]
      ]
    };
    const BEAM_QUOTA_PALETTES = {
      ok: [[0.05, 0.58, 0.53, 0.45], [0.06, 0.73, 0.51, 1], [0.20, 0.83, 0.60, 1], [0.06, 0.73, 0.51, 0.45]],
      warning: [[0.85, 0.47, 0.02, 0.45], [0.96, 0.62, 0.04, 1], [0.98, 0.75, 0.14, 1], [0.96, 0.62, 0.04, 0.45]],
      critical: [[0.86, 0.15, 0.15, 0.45], [0.94, 0.27, 0.27, 1], [0.97, 0.44, 0.44, 1], [0.94, 0.27, 0.27, 0.45]]
    };
    const BEAM_VERT_SRC = 'attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.0,1.0);}';
    const BEAM_FRAG_SRC = `
      precision highp float;
      const float PI = 3.14159265359;
      uniform vec2 u_res;
      uniform float u_dpr;
      uniform vec2 u_size;
      uniform float u_pad;
      uniform float u_radius;
      uniform float u_phase;
      uniform float u_arc;
      uniform float u_glow;
      uniform float u_intensity;
      uniform float u_fade;
      uniform float u_dark;
      uniform vec4 u_colors[8];
      uniform int u_count;
      float sdRoundedBox(vec2 p, vec2 hs, float r) {
        vec2 q = abs(p) - (hs - r);
        return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
      }
      float perimeterParam(vec2 p, vec2 hs, float r) {
        vec2 ih = max(hs - r, vec2(0.0));
        float q = PI * r * 0.5;
        float L = 4.0 * ih.x + 4.0 * ih.y + 4.0 * q;
        float baseBL = ih.y + q + 2.0 * ih.x;
        float baseL = baseBL + q;
        float baseTL = baseL + 2.0 * ih.y;
        float baseTR = baseTL + q + 2.0 * ih.x;
        vec2 ap = abs(p);
        float s;
        if (ap.x > ih.x && ap.y > ih.y) {
          vec2 v = ap - ih;
          float ang = atan(v.y, v.x);
          if (p.x >= 0.0 && p.y >= 0.0) s = ih.y + r * ang;
          else if (p.x < 0.0 && p.y >= 0.0) s = baseBL + r * (PI * 0.5 - ang);
          else if (p.x < 0.0) s = baseTL + r * ang;
          else s = baseTR + r * (PI * 0.5 - ang);
        } else if ((hs.x - ap.x) < (hs.y - ap.y)) {
          if (p.x >= 0.0) s = p.y >= 0.0 ? p.y : L + p.y;
          else s = baseL + (ih.y - p.y);
        } else {
          if (p.y >= 0.0) s = ih.y + q + (ih.x - p.x);
          else s = baseTL + q + (p.x + ih.x);
        }
        return fract(s / max(L, 0.001));
      }
      vec4 getColor(int idx) {
        if (idx <= 0) return u_colors[0];
        if (idx == 1) return u_colors[1];
        if (idx == 2) return u_colors[2];
        if (idx == 3) return u_colors[3];
        if (idx == 4) return u_colors[4];
        if (idx == 5) return u_colors[5];
        if (idx == 6) return u_colors[6];
        return u_colors[7];
      }
      vec4 samplePalette(float t) {
        if (u_count <= 1) return u_colors[0];
        float x = clamp(t, 0.0, 1.0) * float(u_count - 1);
        int i = int(floor(x));
        if (i > u_count - 2) i = u_count - 2;
        float f = x - float(i);
        return mix(getColor(i), getColor(i + 1), f);
      }
      vec2 boundaryPoint(float s, vec2 hs, float r) {
        vec2 ih = max(hs - r, vec2(0.0));
        float q = PI * r * 0.5;
        float L = 4.0 * ih.x + 4.0 * ih.y + 4.0 * q;
        float rr = max(r, 0.001);
        s = s - L * floor(s / max(L, 0.001));
        float l = ih.y;
        if (s < l) return vec2(hs.x, s); s -= l;
        l = q; if (s < l) { float a = s / rr; return vec2(ih.x, ih.y) + r * vec2(cos(a), sin(a)); } s -= l;
        l = 2.0 * ih.x; if (s < l) return vec2(ih.x - s, hs.y); s -= l;
        l = q; if (s < l) { float a = PI * 0.5 + s / rr; return vec2(-ih.x, ih.y) + r * vec2(cos(a), sin(a)); } s -= l;
        l = 2.0 * ih.y; if (s < l) return vec2(-hs.x, ih.y - s); s -= l;
        l = q; if (s < l) { float a = PI + s / rr; return vec2(-ih.x, -ih.y) + r * vec2(cos(a), sin(a)); } s -= l;
        l = 2.0 * ih.x; if (s < l) return vec2(-ih.x + s, -hs.y); s -= l;
        l = q; if (s < l) { float a = PI * 1.5 + s / rr; return vec2(ih.x, -ih.y) + r * vec2(cos(a), sin(a)); } s -= l;
        return vec2(hs.x, -ih.y + s);
      }
      vec4 orbitGlowBlobs(vec2 p, float distIn, vec2 hs, float r, float sigmaBase) {
        vec2 ih = max(hs - r, vec2(0.0));
        float q = PI * r * 0.5;
        float L = 4.0 * ih.x + 4.0 * ih.y + 4.0 * q;
        float delta = u_arc * L / 48.0;
        float sigma = max(sigmaBase, 0.72 * delta);
        if (distIn > 3.0 * sigma) return vec4(0.0);
        float inv2s2 = 0.5 / (sigma * sigma);
        float norm = delta / (sigma * 2.50663);
        float start = 1.0 - u_arc;
        vec4 acc = vec4(0.0);
        for (int k = 0; k < 48; k++) {
          float t = (float(k) + 0.5) / 48.0;
          float sp = fract(start + t * u_arc + u_phase);
          vec2 pt = boundaryPoint(sp * L, hs, r);
          vec2 dv = p - pt;
          float g = exp(-dot(dv, dv) * inv2s2);
          if (g < 0.003) continue;
          float bell = pow(sin(PI * t), 1.6);
          vec4 c4 = samplePalette(t);
          float v = g * norm * bell * clamp(c4.a, 0.0, 1.0);
          acc += vec4(c4.rgb * v, v);
        }
        return acc;
      }
      void main() {
        if (u_fade <= 0.001) { gl_FragColor = vec4(0.0); return; }
        vec2 pos = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_dpr;
        vec2 hs = u_size * 0.5;
        float r = min(u_radius, min(hs.x, hs.y));
        vec2 p = pos - (vec2(u_pad) + hs);
        float sd = sdRoundedBox(p, hs, r);
        if (sd > u_pad) { gl_FragColor = vec4(0.0); return; }
        float distIn = max(0.0, -sd);
        float outsideMask = 1.0 - smoothstep(0.0, 4.4, max(0.0, sd));
        float insideMask = smoothstep(2.4, -0.4, sd);
        vec4 acc = vec4(0.0);
        float aParam = perimeterParam(p, hs, r);
        float tt = (fract(aParam - u_phase) - (1.0 - u_arc)) / u_arc;
        if (tt >= 0.0) {
          float profile = pow(sin(PI * clamp(tt, 0.0, 1.0)), 1.2);
          float crispBoost = mix(1.12, 1.0, u_dark);
          float crisp = crispBoost * (1.0 - smoothstep(0.45, 2.05, abs(sd))) * smoothstep(2.1, -0.2, sd);
          float haloWt = mix(0.46, 0.62, u_dark);
          float halo = haloWt * exp(-distIn / max(u_glow * 0.14, 0.7)) * outsideMask;
          vec4 c4 = samplePalette(tt);
          float w = (crisp + halo) * profile * clamp(c4.a, 0.0, 1.0);
          acc += vec4(c4.rgb * w, w);
        }
        vec4 blobs = orbitGlowBlobs(p, distIn, hs, r, max(u_glow, 0.001) * 0.72);
        float blobGain = mix(0.32, 0.54, u_dark) * max(insideMask, 0.24 * outsideMask);
        acc += blobGain * blobs;
        float total = acc.a;
        if (total <= 0.0001) { gl_FragColor = vec4(0.0); return; }
        vec3 rgb = acc.rgb / total;
        float alpha = clamp(total * u_intensity * u_fade, 0.0, 1.0);
        gl_FragColor = vec4(rgb * alpha, alpha);
      }
    `;
    let cachedAccentProbe = null;
    let persistentAccentEl = null;
    function resolveAccentRgb() {
      try {
        const doc = document.documentElement;
        if (!doc || typeof document.createElement !== 'function') return [0.26, 0.52, 0.96];
        if (!cachedAccentProbe) {
          const canvas = document.createElement('canvas');
          canvas.width = 1; canvas.height = 1;
          cachedAccentProbe = canvas.getContext?.('2d', { willReadFrequently: true }) || null;
        }
        const readCanvasRgb = colorStr => {
          if (!cachedAccentProbe || !colorStr) return null;
          cachedAccentProbe.clearRect(0, 0, 1, 1);
          cachedAccentProbe.fillStyle = 'rgba(0,0,0,0)';
          cachedAccentProbe.fillStyle = colorStr;
          cachedAccentProbe.fillRect(0, 0, 1, 1);
          const d = cachedAccentProbe.getImageData(0, 0, 1, 1).data;
          return d[3] > 0 ? [d[0] / 255, d[1] / 255, d[2] / 255] : null;
        };
        const rawPrimary = typeof getComputedStyle === 'function'
          ? (getComputedStyle(doc).getPropertyValue?.('--primary') || '').trim()
          : '';
        if (rawPrimary) {
          const direct = readCanvasRgb(rawPrimary);
          if (direct) return direct;
        }
        if (!persistentAccentEl || persistentAccentEl.isConnected === false) {
          const probe = document.createElement('span');
          probe.setAttribute?.('data-agy-powertools-root', 'accent-probe');
          probe.setAttribute?.('aria-hidden', 'true');
          probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;color:var(--primary,#4285F4);pointer-events:none;visibility:hidden';
          (document.head || document.body)?.append?.(probe);
          persistentAccentEl = probe;
        }
        const cssColor = typeof getComputedStyle === 'function' ? getComputedStyle(persistentAccentEl).color : '';
        const computed = readCanvasRgb(cssColor);
        if (computed) return computed;
      } catch {}
      return [0.26, 0.52, 0.96];
    }
    function resolveBeamColors(paletteKey, quotaTone) {
      if (paletteKey === 'quota' && quotaTone && BEAM_QUOTA_PALETTES[quotaTone]) {
        return BEAM_QUOTA_PALETTES[quotaTone];
      }
      if (paletteKey === 'accent' || (paletteKey === 'quota' && !quotaTone)) {
        const [r, g, b] = resolveAccentRgb();
        const hi = [Math.min(1, r * 1.18 + 0.12), Math.min(1, g * 1.18 + 0.12), Math.min(1, b * 1.18 + 0.12)];
        return [[r, g, b, 0.32], [r, g, b, 1], [hi[0], hi[1], hi[2], 1], [r, g, b, 0.32]];
      }
      return BEAM_PALETTES[paletteKey] || BEAM_PALETTES.gemini;
    }
    function initBeamGl(canvas) {
      const gl = canvas.getContext?.('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, preserveDrawingBuffer: false })
        || canvas.getContext?.('experimental-webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false });
      if (!gl) return null;
      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, BEAM_VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, BEAM_FRAG_SRC);
      if (!vs || !fs) { if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); return null; }
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog); return null; }
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(prog);
      const u = name => gl.getUniformLocation(prog, name);
      return {
        gl, prog, buf,
        loc: {
          res: u('u_res'), dpr: u('u_dpr'), size: u('u_size'), pad: u('u_pad'), radius: u('u_radius'),
          phase: u('u_phase'), arc: u('u_arc'), glow: u('u_glow'), intensity: u('u_intensity'),
          fade: u('u_fade'), dark: u('u_dark'), colors: u('u_colors[0]'), count: u('u_count')
        }
      };
    }

    function ComposerWorkingBeam({ box, active, paletteKey, quotaTone, speedScale = 1 }) {
      const canvasRef = R.useRef(null);
      const [fallback, setFallback] = R.useState(false);
      const clampedSpeed = Math.max(0.25, Math.min(2, Number(speedScale) || 1));
      const animRef = R.useRef({
        phase: 0.62, fade: 0, lastTs: 0, raf: 0, timer: 0, glState: null, glFailed: false,
        active: false, box: { w: 0, h: 0, r: 20 }, paletteKey: 'gemini', quotaTone: '', speedScale: 1
      });
      animRef.current.active = Boolean(active);
      animRef.current.box = box;
      animRef.current.paletteKey = paletteKey || 'gemini';
      animRef.current.quotaTone = quotaTone || '';
      animRef.current.speedScale = clampedSpeed;

      R.useEffect(() => {
        const st = animRef.current;
        if (st.glFailed) return;
        const shouldRun = st.active || st.fade > 0.001;
        if (!shouldRun || st.box.w < 20 || st.box.h < 20) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        if (!st.glState) {
          st.glState = initBeamGl(canvas);
          if (!st.glState) { st.glFailed = true; setFallback(true); return; }
        }
        // Opt-in composer working beam always animates smoothly even when OS prefers-reduced-motion is enabled (Issue #174).
        // Pause completely when hidden to save GPU/CPU (PR #162); when unfocused but still visible (e.g. dual monitors or
        // clicking the built-in browser), throttle to ~20fps instead of freezing mid-flight (Issue #254).
        const BLUR_FRAME_MS = 50;
        const isVisible = () => !document.hidden;
        const isFocused = () => document.hasFocus?.() !== false;
        const clearScheduled = () => {
          if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
          if (st.timer) { clearTimeout(st.timer); st.timer = 0; }
        };
        const scheduleNext = () => {
          if (!isVisible() || !(st.active || st.fade > 0.001)) return;
          if (isFocused()) {
            if (st.timer) { clearTimeout(st.timer); st.timer = 0; }
            if (!st.raf) st.raf = requestAnimationFrame(drawFrame);
          } else {
            if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
            if (!st.timer) {
              st.timer = setTimeout(() => {
                st.timer = 0;
                if (!isVisible() || !(st.active || st.fade > 0.001)) return;
                if (!st.raf) st.raf = requestAnimationFrame(drawFrame);
              }, BLUR_FRAME_MS);
            }
          }
        };
        const pad = 6;
        const flat = new Float32Array(32);
        const followsAccent = st.paletteKey === 'accent' || (st.paletteKey === 'quota' && !st.quotaTone);
        let count = 0, paletteAt = -Infinity, lastDark;
        const drawFrame = now => {
          st.raf = 0;
          if (!isVisible()) { st.lastTs = 0; return; }
          const dt = st.lastTs ? Math.min(0.1, Math.max(0, (now - st.lastTs) / 1000)) : 0.016;
          st.lastTs = now;
          if (st.active) st.fade = Math.min(1, st.fade + dt / 0.32);
          else st.fade = Math.max(0, st.fade - dt / 0.55);
          st.phase = (st.phase + (dt * (st.speedScale || 1)) / 2.8) % 1;
          const glState = st.glState;
          if (!glState) return;
          const { gl, loc } = glState;
          if (gl.isContextLost?.()) {
            st.glState = null;
            st.glFailed = true;
            st.lastTs = 0;
            setFallback(true);
            return;
          }
          const dpr = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1));
          const cssW = st.box.w + pad * 2, cssH = st.box.h + pad * 2;
          const pxW = Math.max(1, Math.round(cssW * dpr)), pxH = Math.max(1, Math.round(cssH * dpr));
          if (canvas.width !== pxW || canvas.height !== pxH) {
            canvas.width = pxW;
            canvas.height = pxH;
            gl.viewport(0, 0, pxW, pxH);
          }
          if (st.fade <= 0.001) {
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            st.lastTs = 0;
            return;
          }
          const isDark = Boolean(document.documentElement?.classList?.contains('dark'));
          if (!count || lastDark !== isDark || (followsAccent && now - paletteAt >= 500)) {
            const colors = resolveBeamColors(st.paletteKey, st.quotaTone);
            count = Math.min(8, colors.length);
            for (let i = 0; i < count; i++) {
              flat.set(colors[i], i * 4);
              flat[i * 4 + 3] = colors[i][3] ?? 1;
            }
            lastDark = isDark;
            paletteAt = now;
          }
          const easedFade = st.fade * st.fade * (3 - 2 * st.fade);
          gl.useProgram(glState.prog);
          gl.uniform2f(loc.res, pxW, pxH);
          gl.uniform1f(loc.dpr, dpr);
          gl.uniform2f(loc.size, st.box.w, st.box.h);
          gl.uniform1f(loc.pad, pad);
          gl.uniform1f(loc.radius, Math.max(4, Math.min(st.box.r, st.box.w / 2, st.box.h / 2)));
          gl.uniform1f(loc.phase, st.phase);
          gl.uniform1f(loc.arc, 0.34);
          gl.uniform1f(loc.glow, isDark ? 12.5 : 9.0);
          gl.uniform1f(loc.intensity, isDark ? 0.96 : 0.90);
          gl.uniform1f(loc.fade, easedFade);
          gl.uniform1f(loc.dark, isDark ? 1.0 : 0.0);
          gl.uniform4fv(loc.colors, flat);
          gl.uniform1i(loc.count, count);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          const keepGoing = st.active || st.fade > 0.001;
          if (keepGoing) scheduleNext();
          else st.lastTs = 0;
        };
        const pause = () => {
          clearScheduled();
          st.lastTs = 0;
        };
        const wake = () => {
          if (!isVisible()) { pause(); return; }
          if (st.active || st.fade > 0.001) scheduleNext();
        };
        const onContextLost = e => {
          e?.preventDefault?.();
          pause();
          st.glState = null;
          st.glFailed = true;
          setFallback(true);
        };
        wake();
        const win = globalThis.window || globalThis;
        canvas.addEventListener?.('webglcontextlost', onContextLost, false);
        document.addEventListener?.('visibilitychange', wake);
        win?.addEventListener?.('focus', wake);
        win?.addEventListener?.('blur', wake);
        return () => {
          pause();
          canvas.removeEventListener?.('webglcontextlost', onContextLost, false);
          document.removeEventListener?.('visibilitychange', wake);
          win?.removeEventListener?.('focus', wake);
          win?.removeEventListener?.('blur', wake);
        };
      }, [active, box.w, box.h, box.r, paletteKey, quotaTone]);

      R.useEffect(() => () => {
        const st = animRef.current;
        if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
        if (st.timer) { clearTimeout(st.timer); st.timer = 0; }
        if (st.glState) {
          try {
            const { gl, prog, buf } = st.glState;
            gl.deleteBuffer(buf);
            gl.deleteProgram(prog);
            gl.getExtension?.('WEBGL_lose_context')?.loseContext?.();
          } catch {}
          st.glState = null;
        }
      }, []);

      if (box.w < 20 || box.h < 20) return null;
      if (fallback) {
        const pad = 5, inset = 0.5;
        const r = Math.max(4, Math.min(box.r, (box.w - inset * 2) / 2, (box.h - inset * 2) / 2));
        const left = pad + inset, top = pad + inset, right = pad + box.w - inset, bottom = pad + box.h - inset;
        const d = `M ${left + r} ${top} H ${right - r} A ${r} ${r} 0 0 1 ${right} ${top + r} V ${bottom - r} A ${r} ${r} 0 0 1 ${right - r} ${bottom} H ${left + r} A ${r} ${r} 0 0 1 ${left} ${bottom - r} V ${top + r} A ${r} ${r} 0 0 1 ${left + r} ${top} Z`;
        const cols = resolveBeamColors(paletteKey, quotaTone);
        const toHex = c => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
        const gradId = `agy-beam-fb-${paletteKey || 'gemini'}`;
        return h('svg', {
          className: 'agy-beam-fallback-svg',
          'data-testid': 'agy-composer-working-beam',
          'data-active': active ? 'true' : 'false',
          'data-palette': paletteKey || 'gemini',
          'data-speed': String(Math.round(clampedSpeed * 100)),
          style: { '--agy-beam-speed': String(clampedSpeed) },
          viewBox: `0 0 ${(box.w + pad * 2).toFixed(1)} ${(box.h + pad * 2).toFixed(1)}`,
          fill: 'none',
          'aria-hidden': true
        },
          h('defs', null,
            h('linearGradient', { id: gradId, x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
              h('stop', { offset: '0%', stopColor: toHex(cols[0]) }),
              h('stop', { offset: '50%', stopColor: toHex(cols[Math.floor(cols.length / 2)]) }),
              h('stop', { offset: '100%', stopColor: toHex(cols[cols.length - 1]) }))),
          h('path', {
            className: 'agy-beam-fallback-arc',
            d, pathLength: 100, stroke: `url(#${gradId})`, strokeWidth: 2, strokeLinecap: 'round', strokeDasharray: '32 68'
          }));
      }
      return h('canvas', {
        ref: canvasRef,
        className: 'agy-beam-canvas',
        'data-testid': 'agy-composer-working-beam',
        'data-active': active ? 'true' : 'false',
        'data-palette': paletteKey || 'gemini',
        'data-speed': String(Math.round(clampedSpeed * 100)),
        'aria-hidden': true
      });
    }

    function ComposerHalo({ frame, modelLabel, conversationId, running }) {
      useRevision();
      const gradId = R.useId ? `agy-halo-${R.useId().replace(/[^a-zA-Z0-9_-]/g, '')}` : 'agy-halo-grad';
      const [box, setBox] = R.useState(() => ({ w: 0, h: 0, r: 20 }));
      R.useEffect(() => {
        if (!frame) return;
        const measure = () => {
          const rect = frame.getBoundingClientRect?.();
          if (!rect || rect.width < 20 || rect.height < 20) return;
          const radius = parseFloat(getComputedStyle(frame).borderRadius) || 20;
          setBox(prev => (Math.abs(prev.w - rect.width) < 0.5 && Math.abs(prev.h - rect.height) < 0.5 && Math.abs(prev.r - radius) < 0.5)
            ? prev
            : { w: rect.width, h: rect.height, r: radius });
        };
        measure();
        if (typeof ResizeObserver === 'function') {
          const ro = new ResizeObserver(measure);
          ro.observe(frame);
          return () => ro.disconnect();
        }
      }, [frame]);
      const showQuota = Boolean(options.composerQuotaHalo);
      const showBeam = Boolean(options.composerWorkingBeam);
      if ((!showQuota && !showBeam) || box.w < 20 || box.h < 20) return null;
      const quotaInfo = (showQuota || options.composerWorkingBeamPalette === 'quota') ? resolveComposerQuota(modelLabel, options.composerQuotaHaloWindow) : null;
      const pct = quotaInfo ? Math.max(0, Math.min(100, quotaInfo.fraction * 100)) : null;
      const tone = pct == null ? '' : pct < 20 ? 'critical' : pct < 50 ? 'warning' : 'ok';
      const exec = conversationId ? adapter.executionState?.(conversationId) : null;
      const beamActive = Boolean(showBeam && (
        beamPreview
        || (conversationId && exec?.conversationId === conversationId && isExecActive(exec))
        || (!exec && running)
      ));
      let quotaSvg = null;
      if (showQuota && quotaInfo) {
        const pad = 5;
        const w = box.w, hPx = box.h;
        const inset = 0.5;
        const r = Math.max(4, Math.min(box.r, (w - inset * 2) / 2, (hPx - inset * 2) / 2));
        const left = pad + inset, top = pad + inset, right = pad + w - inset, bottom = pad + hPx - inset;
        const openPath = `M ${left + r} ${top} H ${right - r} A ${r} ${r} 0 0 1 ${right} ${top + r} V ${bottom - r} A ${r} ${r} 0 0 1 ${right - r} ${bottom} H ${left + r} A ${r} ${r} 0 0 1 ${left} ${bottom - r} V ${top + r} A ${r} ${r} 0 0 1 ${left + r} ${top}`;
        const closedPath = `${openPath} Z`;
        const full = pct >= 99.8, empty = pct <= 0.4;
        const d = full || empty ? closedPath : openPath;
        const isMono = options.composerQuotaHaloTone === 'monochrome';
        const stops = tone === 'critical'
          ? ['#DC2626', '#EF4444', '#F87171']
          : tone === 'warning'
            ? ['#D97706', '#F59E0B', '#FBBF24']
            : ['#0D9488', '#10B981', '#34D399'];
        const glowStroke = isMono ? 'color-mix(in srgb, var(--foreground) 20%, transparent)' : `url(#${gradId})`;
        const arcStroke = isMono ? 'color-mix(in srgb, var(--foreground) 38%, transparent)' : `url(#${gradId})`;
        const dash = full ? undefined : empty ? '0.01 100' : `${pct.toFixed(2)} 100`;
        const dashOffset = full || empty ? undefined : -(100 - pct);
        quotaSvg = h('svg', {
          className: 'agy-quota-halo-svg',
          'data-testid': 'agy-composer-quota-halo',
          'data-tone': tone,
          'data-halo-tone': isMono ? 'monochrome' : 'semantic',
          'data-window': quotaInfo.window,
          'data-percent': String(Math.round(pct)),
          'data-dimmed': beamActive ? 'true' : undefined,
          viewBox: `0 0 ${(w + pad * 2).toFixed(1)} ${(hPx + pad * 2).toFixed(1)}`,
          fill: 'none',
          'aria-hidden': true
        },
          !isMono && h('defs', null,
            h('linearGradient', { id: gradId, x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
              h('stop', { offset: '0%', stopColor: stops[0] }),
              h('stop', { offset: '55%', stopColor: stops[1] }),
              h('stop', { offset: '100%', stopColor: stops[2] }))),
          !full && h('path', {
            className: 'agy-quota-halo-track',
            d: closedPath, fill: 'none', strokeWidth: 1.65
          }),
          !empty && h('path', {
            className: 'agy-quota-halo-glow',
            d, pathLength: 100, stroke: glowStroke, strokeWidth: 4.2, strokeLinecap: 'round', strokeDasharray: dash, strokeDashoffset: dashOffset
          }),
          h('path', {
            className: 'agy-quota-halo-stroke',
            d, pathLength: 100, stroke: arcStroke, strokeWidth: 1.65, strokeLinecap: 'round',
            strokeDasharray: empty ? '4 4' : dash,
            strokeDashoffset: dashOffset
          }));
      }
      const beamSpeed = Math.max(0.25, Math.min(2, (Number(options.composerWorkingBeamSpeed) || 100) / 100));
      return h(R.Fragment, null,
        quotaSvg,
        showBeam && h(ComposerWorkingBeam, { box, active: beamActive, paletteKey: options.composerWorkingBeamPalette || 'gemini', quotaTone: tone, speedScale: beamSpeed }));
    }

    function OverviewPinButton() {
      useRevision();
      if (!options.enabled) return null;
      const pinned = Boolean(options.pinOverview);
      const label = pinned
        ? uiText('取消固定概览面板', 'Unpin Overview panel')
        : uiText('固定概览面板（窄窗口不自动隐藏）', 'Pin Overview in narrow windows');
      return h('button', {
        type: 'button',
        className: 'agy-overview-pin-btn',
        'data-testid': 'agy-overview-pin-btn',
        'aria-pressed': pinned,
        'aria-label': label,
        'data-pt-tip': label,
        'data-pt-tip-place': 'left',
        style: pinned
          ? { color: 'var(--foreground)', background: 'transparent', opacity: 0.85 }
          : { color: 'var(--muted-foreground)', background: 'transparent', opacity: 0.55 },
        onClick: e => {
          e?.stopPropagation?.();
          void changeSettings({ pinOverview: !options.pinOverview });
        }
      }, h('svg', {
        viewBox: '0 0 24 24',
        fill: pinned ? 'currentColor' : 'none',
        stroke: 'currentColor',
        strokeWidth: pinned ? 1.2 : 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        style: { transform: pinned ? 'rotate(0deg)' : 'rotate(35deg)' },
        'aria-hidden': true
      },
      h('path', { d: 'M12 17v5' }),
      h('path', { d: 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z' })));
    }

    function renderRoot(key, parent, before, source, element, kind, sig) {
      let entry = roots.get(key);
      let created = false;
      if (!entry || !entry.mount.isConnected) {
        if (entry) { entry.root.unmount(); entry.mount.remove(); }
        const mount = document.createElement(kind === 'ext-aux-pane' ? 'div' : 'span');
        mount.dataset.agyPowertoolsRoot = kind;
        if (kind === 'ext-aux-pane') mount.setAttribute?.('data-testid', 'agy-ext-aux-pane');
        mount.className = kind === 'outline' ? 'contents' : kind === 'ext-aux-pane' ? 'pt-ext-aux-root' : kind === 'ext-aux-tab' ? 'pt-ext-aux-tab-root' : kind === 'quota-halo' ? 'agy-quota-halo-root' : kind === 'completion' ? 'block' : kind === 'subagent-badge' ? 'inline-flex items-center shrink-0 ml-auto' : kind === 'subagent-expand' ? 'inline-flex items-center shrink-0' : ['progress','overview-quota','overview-external-workers','native-search'].includes(kind) ? 'block w-full shrink-0' : ['management','account-switcher','sidebar-running-group'].includes(kind) ? 'block w-full' : 'inline-flex items-center shrink-0';
        parent.insertBefore(mount, before || null);
        entry = { root: ReactDOM.createRoot(mount), mount, parent, source, kind, sig: undefined };
        roots.set(key, entry);
        created = true;
      } else if (entry.parent !== parent || (before ? (before !== entry.mount && entry.mount.nextSibling !== before) : entry.mount.nextSibling !== null)) {
        parent.insertBefore(entry.mount, before || null);
        entry.parent = parent;
        entry.source = source;
      }
      if (!created && sig !== undefined && entry.sig === sig) return;
      entry.sig = sig;
      const tree=adapter.wrap(element, source);
      entry.root.render(Boundary?h(Boundary,null,tree):tree);
    }

    function updateOverviewLimit() {
      const top = floatingOverview?.getBoundingClientRect?.().top;
      if (Number.isFinite(top)) {
        const value = `${Math.max(0, top)}px`;
        if (floatingOverview.style?.getPropertyValue?.('--pt-ov-top') !== value) {
          floatingOverview.style?.setProperty?.('--pt-ov-top', value);
        }
      }
    }

    function resolveOverviewHost(panel) {
      const marks = [];
      const mark = (node, attr) => marks.push([node, `data-agy-ov-${attr}`]);
      const customize = '[data-testid="overview-panel-customize-trigger"]';
      const row = '[data-testid^="overview-panel-row-"], [data-testid="subagent-group-collapsible"]';
      const handle = '[role="separator"], [data-testid*="sash"], [data-testid*="resize-handle"], [data-testid*="drag-handle"]';
      const trigger = panel?.querySelector?.(customize);
      const rows = [...(panel?.querySelectorAll?.(row) || [])];
      const computed = el => typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
      let contentHost = panel;
      let floating = null;
      if (panel) {
        // Use native overflow intent, not current scrollHeight, so a short list uses the same host.
        const isNativeScroll = node => !(trigger && node.contains?.(trigger)) && !node.querySelector?.(handle)
          && (/^(auto|scroll|overlay)$/.test(computed(node)?.overflowY || '')
            || /(?:^|\s)overflow(?:-y)?-(?:auto|scroll)(?:\s|$)/.test(node.className || ''));
        let toolbar = null;
        if (rows.length) {
          for (let node = rows[0].parentElement; node && node !== panel; node = node.parentElement) {
            if (rows.every(item => node.contains?.(item)) && isNativeScroll(node)) contentHost = node;
          }
        } else {
          const findBody = node => {
            if (node.matches?.(handle) || node.dataset?.agyPowertoolsRoot || node === trigger) return null;
            if (isNativeScroll(node)) return node;
            for (const child of node.children || []) {
              const body = findBody(child);
              if (body) return body;
            }
            return null;
          };
          for (const child of panel.children || []) {
            const body = findBody(child);
            if (body) { contentHost = body; break; }
          }
        }
        if (contentHost === panel) {
          mark(panel, 'scroll');
          for (let node = trigger?.parentElement; node && node !== panel; node = node.parentElement) {
            if (rows.some(item => node.contains?.(item)) || node.querySelector?.(`${row}, ${handle}`)) break;
            toolbar = node;
          }
          if (toolbar) mark(toolbar, 'toolbar');
        } else mark(contentHost, 'native-scroll');
        const overlayHost = panel.closest?.('[data-testid="overview-panel-host-overlay"]');
        const dockHost = panel.closest?.('[data-testid="overview-panel-host"]');
        const presentation = adapter.overview?.();
        if (overlayHost || presentation?.presentation === 'dropdown' || (!dockHost && presentation?.overlayOpen)) {
          mark(panel, 'floating');
          floating = panel;
        }
        for (let node = contentHost.parentElement; node && (panel.contains?.(node) ||
          (overlayHost || dockHost)?.contains?.(node)); node = node.parentElement) {
          const css = computed(node);
          if ((css?.display?.includes('flex') && css.flexDirection?.startsWith('column')) ||
              /(?:^|\s)flex-col(?:\s|$)/.test(node.className || '')) mark(node, 'flex');
        }
      }
      for (const [node, attr] of overviewLayoutMarks) {
        if (!marks.some(([next, name]) => next === node && name === attr)) node.removeAttribute?.(attr);
      }
      for (const [node, attr] of marks) if (!node.hasAttribute?.(attr)) node.setAttribute?.(attr, '');
      overviewLayoutMarks = marks;
      if (floatingOverview !== floating) floatingOverview?.style?.removeProperty?.('--pt-ov-top');
      floatingOverview = floating;
      updateOverviewLimit();
      return { panel, contentHost };
    }

    function turnFor(response) {
      for (let f = adapter.fiber(response); f; f = f.return) {
        const steps = f.memoizedProps?.container?.steps;
        if (Array.isArray(steps)) {
          const input = steps.find(s => s.step?.case === 'userInput');
          if (input) return state?.turns.find(t => t.stepIndexStart === HU(input.metadata));
          const index = HU(steps.at(-1)?.metadata);
          const turn = state?.turns.find(t => t.stepIndexStart <= index && t.stepIndexEnd >= index);
          if (turn) return turn;
        }
      }
      return null;
    }

    const ACTION_EXCLUDED = '[data-testid="user-input-step"],[data-markdown-root],[data-agy-powertools-root],[data-agy-ext-root],.surface-composer-card';
    const ACTION_BOUNDARY = '[data-markdown-root],[data-testid="agent-response"],[data-testid="user-input-step"],[data-testid="worked-for-collapsible"]';
    function findResponseActionRow(response, scope, adapterRef = adapter) {
      const allowed = el => {
        if (!el || el.closest?.(ACTION_EXCLUDED)) return false;
        const owner = el.closest?.('[data-testid="agent-response"]');
        return !owner || owner === response;
      };
      const rank = (v, icons) => {
        const s = String(v || '').trim();
        if (!s) return 0;
        if (/^(?:Bad response|Good response|无帮助|有帮助|無幫助|有幫助)$/i.test(s) || (icons && /^(?:thumb_down|thumb_up)$/i.test(s))) return 2;
        return (/^(?:Copy|复制|複製)$/i.test(s) || (icons && /^content_copy$/i.test(s))) ? 1 : 0;
      };
      const attrRank = b => Math.max(...['aria-label', 'data-agy-original-aria-label', 'title', 'data-agy-original-title'].map(a => rank(b.getAttribute?.(a))));
      const fallbackRank = b => {
        const p = b.parentElement;
        const tipId = b.getAttribute?.('data-tooltip-id') || (p?.getAttribute?.('data-tooltip-id') && p.querySelectorAll?.('button,[role="button"]').length === 1 ? p.getAttribute('data-tooltip-id') : '');
        let best = Math.max(rank(tipId && document.getElementById?.(tipId)?.textContent), rank(b.getAttribute?.('data-tooltip-content')), rank(b.textContent, 1), ...[...(b.querySelectorAll?.('span,i') || [])].map(n => rank(n.textContent, 1)));
        if (best === 2) return 2;
        const root = adapterRef?.fiber?.(b) || b?.[Object.keys(b).find(k => k.startsWith('__reactFiber$'))];
        for (let f = root, i = 0; f && i < 4 && best < 2; f = f.return, i++) {
          const m = f.memoizedProps;
          best = Math.max(best, rank(m?.tooltip), rank(m?.['aria-label']), rank(m?.title), rank(m?.name, 1));
        }
        for (let stack = root?.child ? [[root.child, 0]] : [], n = 0; stack.length && n < 16 && best < 2; n++) {
          const [f, d] = stack.pop();
          best = Math.max(best, rank(f.memoizedProps?.name, 1), rank(f.memoizedProps?.tooltip));
          if (d < 3 && f.child) stack.push([f.child, d + 1]);
          if (f.sibling) stack.push([f.sibling, d]);
        }
        return best;
      };
      const unwrapRow = btn => {
        const count = el => [...(el?.querySelectorAll?.('button,[role="button"]') || [])].filter(b => !b.closest?.('[data-agy-powertools-root],[data-agy-ext-root]')).length;
        for (let cur = btn.parentElement || null, i = 0; i < 3 && cur?.parentElement && count(cur) === 1; i++) {
          const outer = cur.parentElement;
          if (outer === document.body || outer === document.documentElement || outer.matches?.(ACTION_BOUNDARY) || outer.querySelector?.(ACTION_BOUNDARY)) break;
          const n = count(outer);
          if (n >= 2) return outer;
          if (n === 1) cur = outer; else break;
        }
        return btn.parentElement || null;
      };
      const isTurnBox = el => Boolean(el && el !== document.body && el !== document.documentElement
        && !el.matches?.('[data-testid="conversation-view"],.surface-composer-card')
        && !el.querySelector?.('[data-testid="agent-input-box"],.surface-composer-card,[data-testid="model-selector-trigger"]'));
      const validScope = isTurnBox(scope) && (scope.querySelectorAll?.('[data-testid="agent-response"]').length ?? 1) <= 1 ? scope : null;
      const containers = validScope ? [validScope] : [];
      for (let el = response?.parentElement; isTurnBox(el) && el.querySelectorAll?.('[data-testid="agent-response"]').length === 1; el = el.parentElement) {
        if (el !== validScope) containers.push(el);
      }
      if (!containers.length && response) containers.push(response);
      let attrCopy = null, fbCopy = null;
      for (const box of containers) {
        for (const s of ['[aria-label="Bad response"]', '[aria-label="Good response"]']) { const hit = box.querySelector?.(s); if (allowed(hit)) return unwrapRow(hit); }
        const btns = [...(box.querySelectorAll?.('button,[role="button"]') || [])].filter(allowed);
        for (const b of btns) { const r = attrRank(b); if (r === 2) return unwrapRow(b); if (r === 1 && !attrCopy) attrCopy = b; }
        for (const b of btns) { const r = fallbackRank(b); if (r === 2) return unwrapRow(b); if (r === 1 && !fbCopy) fbCopy = b; }
      }
      return (attrCopy || fbCopy) ? unwrapRow(attrCopy || fbCopy) : null;
    }

    function mount() {
      if (disposed) return;
      syncLocalHtmlPreview();
      motion?.sync(options.enabled, options.animationFps);
      void syncCustomFont();
      if(adapter.pendingEdit?.element&&adapter.pendingEdit.element.isConnected===false)adapter.suspendEdit?.();
      const activeId = currentId();
      if(mountedConversationId!==activeId){
        const switchingFromChat = Boolean(mountedConversationId && activeId);
        if (mountedConversationId) conversationCollapseController?.reset?.();
        clearResumeEditTimer();
        clearOutlineGraceTimer();
        if(adapter.pendingEdit&&adapter.pendingEdit.cascadeId!==activeId)adapter.suspendEdit?.();
        mountedConversationId=activeId;
        if(switchingFromChat){
          outlineReadyAt = Date.now() + 220;
          const prevView = document.querySelector('[data-testid="conversation-view"]');
          if(prevView){
            const prevOutline = roots.get(prevView);
            if(prevOutline?.kind==='outline'){ prevOutline.root.unmount(); prevOutline.mount.remove(); roots.delete(prevView); }
          }
          outlineGraceTimer = setTimeout(() => {
            outlineGraceTimer = null;
            if (!disposed) scheduleMount(0);
          }, 230);
        } else {
          outlineReadyAt = 0;
        }
        if(activeId&&stateCache.has(activeId)){state=stateCache.get(activeId);lastId=activeId;}
        emit();
        if(activeId&&state?.conversationId!==activeId)void refresh();
      }
      tryFlushPendingTurnJump();
      if(options.enabled&&options.messageEdit&&activeId&&!adapter.pendingEdit&&adapter.getSuspendedEdit?.(activeId)&&resumeEditTargetId!==activeId){
        const suspended=adapter.getSuspendedEdit(activeId);
        const matchEl=[...document.querySelectorAll('[data-testid="user-input-step"]')].find(el=>{
          const msg=adapter.userMessage?.(el);
          return msg&&msg.cascadeId===activeId&&typeof HU==='function'&&HU(msg.metadata)===suspended.stepIndex;
        });
        if(matchEl&&matchEl.closest?.('[data-testid="conversation-view"]')?.querySelector?.('[data-testid="agent-input-box"]')){
          resumeEditTargetId=activeId;
          resumeEditTimer=setTimeout(()=>{
            resumeEditTimer=null;
            resumeEditTargetId='';
            if(disposed||!options.enabled||!options.messageEdit||currentId()!==activeId||adapter.pendingEdit||!matchEl.isConnected)return;
            adapter.resumeEdit?.(matchEl);
          },40);
        }
      }
      const switcherActive = Boolean(options.enabled && options.multiAccount && options.accountSwitcher);
      const quickPanelActive = Boolean(options.enabled && options.titlebarQuickPanel);
      if (!options.enabled || !options.composerWorkingBeam) beamPreview = false;
      if (!options.enabled || (!options.sidebarRunningBeam && !options.sidebarRunningGroup)) sidebarBeamPreview = false;
      const bubbleActive = Boolean(options.enabled && options.userBubbleTint);
      const bubbleTint = bubbleActive
        ? (options.userBubblePreset === 'custom'
          ? (/^#[0-9a-fA-F]{6}$/.test(options.userBubbleColor || '') ? options.userBubbleColor : '#2F75C3')
          : (userBubblePresets[options.userBubblePreset] || 'var(--primary)'))
        : '';
      const bubbleStrength = bubbleActive && Number.isInteger(options.userBubbleStrength) && options.userBubbleStrength >= 10 && options.userBubbleStrength <= 100 ? options.userBubbleStrength : 20;
      const bubbleFg = bubbleActive ? bubbleFgFor(bubbleTint, bubbleStrength) : '';
      const sbBeamStyle = options.enabled && options.sidebarRunningBeam
        ? (['sweep', 'pulse-inner', 'pulse-outside'].includes(options.sidebarRunningBeamStyle) ? options.sidebarRunningBeamStyle : 'sweep')
        : '';
      const sbBeamSpeed = options.enabled && options.sidebarRunningBeam
        ? String(Math.max(0.25, Math.min(2, (Number(options.sidebarRunningBeamSpeed) || 100) / 100)))
        : '';
      const pinOverviewActive = Boolean(options.enabled && options.pinOverview);
      const docStyleKey = `${options.enabled && options.compact ? 1 : 0}|${options.enabled && options.keepTurnOutline ? 1 : 0}|${pinOverviewActive ? 1 : 0}|${switcherActive ? 1 : 0}|${bubbleActive ? 1 : 0}|${bubbleTint}|${bubbleStrength}|${bubbleFg}|${sbBeamStyle}|${sbBeamSpeed}`;
      if (docStyleKey !== lastDocStyleKey) {
        lastDocStyleKey = docStyleKey;
        document.documentElement.toggleAttribute('data-agy-compact', options.enabled&&options.compact);
        document.documentElement.toggleAttribute('data-agy-keep-outline', options.enabled&&options.keepTurnOutline);
        document.documentElement.toggleAttribute('data-agy-pin-overview', pinOverviewActive);
        document.documentElement.toggleAttribute('data-agy-account-switcher', switcherActive);
        document.documentElement.toggleAttribute('data-agy-user-bubble', bubbleActive);
        if (sbBeamStyle) document.documentElement.setAttribute?.('data-agy-sb-style', sbBeamStyle);
        else document.documentElement.removeAttribute?.('data-agy-sb-style');
        if (sbBeamSpeed) document.documentElement.style?.setProperty?.('--agy-sb-beam-speed', sbBeamSpeed);
        else document.documentElement.style?.removeProperty?.('--agy-sb-beam-speed');
        if (bubbleActive) {
          document.documentElement.style?.setProperty?.('--agy-bubble-tint', bubbleTint);
          document.documentElement.style?.setProperty?.('--agy-bubble-bg', `${bubbleStrength}%`);
          document.documentElement.style?.setProperty?.('--agy-bubble-border', `${Math.min(100, bubbleStrength + 16)}%`);
          document.documentElement.toggleAttribute('data-agy-bubble-fg', Boolean(bubbleFg));
          if (bubbleFg) document.documentElement.style?.setProperty?.('--agy-bubble-fg', bubbleFg);
          else document.documentElement.style?.removeProperty?.('--agy-bubble-fg');
        } else {
          document.documentElement.removeAttribute?.('data-agy-bubble-fg');
          document.documentElement.style?.removeProperty?.('--agy-bubble-tint');
          document.documentElement.style?.removeProperty?.('--agy-bubble-bg');
          document.documentElement.style?.removeProperty?.('--agy-bubble-border');
          document.documentElement.style?.removeProperty?.('--agy-bubble-fg');
        }
      }
      followOverview();
      syncOverviewPin();
      localizer?.apply(options.enabled?options.language:'en',options.enabled);
      if (!options.externalSubagents) {
        auxSubagentByConv.clear();
        externalWorkersByConv.clear();
        lastAuxConvId = '';
        auxConvSwitchSeq++;
        clearActiveAuxState({ unmount: true });
      } else {
        // Scope docked external subagent state per main conversation:
        // hide previous conversation's subagent immediately on switch, switch/restore target conversation's subagents cleanly.
        if (syncAuxSubagentForConversation(currentId())) {
          Promise.resolve().then(() => { if (!disposed) emit(); });
        }
      }
      for (const [key, entry] of roots) if (!entry.mount.isConnected || !entry.source.isConnected || (entry.kind === 'completion' && !options.timing) || (entry.kind === 'response-actions' && !options.responseBranch) || (entry.kind === 'turn-meta' && !options.turnMeta) || (entry.kind === 'message-edit' && !options.messageEdit) || (entry.kind === 'progress' && !options.progress) || (entry.kind === 'overview-quota' && !options.overviewQuota) || (entry.kind === 'overview-external-workers' && !options.externalSubagents) || ((entry.kind === 'ext-aux-pane' || entry.kind === 'ext-aux-tab') && (!options.externalSubagents || !activeAuxSubagentId || location.pathname === '/powertools')) || (entry.kind === 'quota-halo' && !options.composerQuotaHalo && !options.composerWorkingBeam) || (entry.kind === 'subagent-badge' && !options.subagentTelemetry) || (entry.kind === 'subagent-expand' && (!options.subagentTelemetry || !entry.source.querySelector?.('[data-testid="subagent-node-detail"] [data-testid="subagent-expand"]'))) || (entry.kind === 'subagent-composer' && (!options.subagentTelemetry || entry.source.querySelector?.('[data-testid="model-selector-trigger"]') || (entry.subId && adapter.composerCascadeId?.(entry.source) !== entry.subId))) || (entry.kind === 'outline' && !options.keepTurnOutline) || (entry.kind === 'account-switcher' && !switcherActive) || (entry.kind === 'native-search' && !options.sessionSearch) || (entry.kind === 'titlebar-quick' && !quickPanelActive) || (entry.kind === 'sidebar-running-group' && !options.sidebarRunningGroup)) {
        if (entry.kind === 'subagent-expand') {
          entry.source?.removeAttribute?.('data-agy-subagent-expand-proxied');
          proxiedSubagentNodes.delete(entry.source);
        }
        if (entry.kind === 'ext-aux-pane' || entry.kind === 'ext-aux-tab') clearAuxPaneHostLayout();
        entry.root.unmount(); entry.mount.remove(); roots.delete(key);
      }
      if (!options.timing) restoreLabels();
      if (!options.enabled || !options.subagentTelemetry) clearSubagentRowDecorations();
      if(!options.enabled){
        restoreLabels();
        clearAuxPaneHostLayout();
        resolveOverviewHost(null);
        for(const [key,entry]of roots)if(entry.kind!=='management'){entry.root.unmount();entry.mount.remove();roots.delete(key);}
      }
      sidebarMonitor?.sync?.();
      conversationCollapseController?.sync?.();
      syncBetaAi();
      const customizations = document.querySelector('a[href="/customizations"]');
      const navContainer = customizations ? null : document.querySelector('[data-testid="sidebar-navigation-items"]');
      if (!pageInstalled && panels) pageInstalled = adapter.installPage(Boundary?()=>h(Boundary,{page:true},h(panels.Page)):panels.Page);
      if (customizations && panels) renderRoot('management-nav', customizations.parentElement, customizations.nextSibling, customizations, h(SidebarEntry), 'management', location.pathname);
      else if (navContainer && panels) renderRoot('management-nav', navContainer, null, navContainer, h(SidebarEntry), 'management', location.pathname);
      if(!options.enabled)return;
      const mgmtMount = roots.get('management-nav')?.mount;
      const runningParent = mgmtMount?.parentElement || customizations?.parentElement || navContainer || null;
      const runningBefore = mgmtMount?.isConnected ? mgmtMount.nextSibling : (customizations?.nextSibling || null);
      const runningSource = customizations || navContainer || null;
      if (sidebarMonitor && options.sidebarRunningGroup && runningParent && runningSource) {
        renderRoot('sidebar-running-group', runningParent, runningBefore, runningSource, h(sidebarMonitor.RunningGroup), 'sidebar-running-group', 'mounted');
      } else {
        const staleRunning = roots.get('sidebar-running-group');
        if (staleRunning) { staleRunning.root.unmount(); staleRunning.mount.remove(); roots.delete('sidebar-running-group'); }
      }
      adapter.ensureRequestHook?.();
      const settingsBtn = document.querySelector('[data-testid="settings-button"]');
      if (settingsBtn?.parentElement && panels?.AccountSwitcher && switcherActive) {
        renderRoot(settingsBtn, settingsBtn.parentElement, settingsBtn, settingsBtn, h(panels.AccountSwitcher), 'account-switcher', 'mounted');
      }
      const nativeSearchInput = options.sessionSearch
        ? document.querySelector('input[placeholder="Search for conversations..."], input[data-agy-original-placeholder="Search for conversations..."]')
        : null;
      if (nativeSearchInput) {
        const viewport = nativeSearchInput.closest?.('[data-testid="fast-pick-viewport"]') || null;
        let searchCard = nativeSearchInput.parentElement;
        while (searchCard && searchCard.parentElement && searchCard !== viewport && !searchCard.querySelector?.('[role="listbox"], .overflow-y-auto')) {
          searchCard = searchCard.parentElement;
        }
        if (searchCard && searchCard !== viewport && searchCard !== document.body) {
          renderRoot('native-search', searchCard, null, nativeSearchInput, h(NativeSearchEnhancer, { input: nativeSearchInput }), 'native-search', nativeSearchInput);
        }
      } else {
        const staleSearch = roots.get('native-search');
        if (staleSearch) { staleSearch.root.unmount(); staleSearch.mount.remove(); roots.delete('native-search'); }
      }
      const titlebarAnchor = document.querySelector('[data-testid="titlebar-more-actions"]')
        || document.querySelector('[data-testid="toggle-overview-panel"]')
        || document.querySelector('[data-testid="toggle-aux-sidebar"]');
      if (titlebarAnchor?.parentElement && panels?.QuickPopover && quickPanelActive) {
        renderRoot('titlebar-quick', titlebarAnchor.parentElement, titlebarAnchor, titlebarAnchor, h(panels.QuickPopover), 'titlebar-quick', 'mounted');
      } else {
        const staleQuick = roots.get('titlebar-quick');
        if (staleQuick) { staleQuick.root.unmount(); staleQuick.mount.remove(); roots.delete('titlebar-quick'); }
      }
      const overviewHostPanel = document.querySelector('[data-testid="overview-panel"]');
      const overviewCustomizeTrigger = overviewHostPanel?.querySelector?.('[data-testid="overview-panel-customize-trigger"]') || null;
      if (overviewHostPanel && overviewCustomizeTrigger?.parentElement) {
        const pinSig = `${options.pinOverview ? 1 : 0}|${options.language || ''}`;
        renderRoot('overview-pin', overviewCustomizeTrigger.parentElement, overviewCustomizeTrigger, overviewCustomizeTrigger, h(OverviewPinButton), 'overview-pin', pinSig);
      } else {
        const stalePin = roots.get('overview-pin');
        if (stalePin) { stalePin.root.unmount(); stalePin.mount.remove(); roots.delete('overview-pin'); }
      }
      const shouldDockAux = Boolean(options.enabled && options.externalSubagents && activeAuxSubagentId && location.pathname !== '/powertools' && (panels?.DockedSubagentPane || panels?.SubagentWorkspaceView));
      if (shouldDockAux) {
        const auxSplit = document.querySelector('[data-testid="aux-pane-split"]');
        const chrome = auxSplit ? findNativeAuxPaneChrome(auxSplit) : { nativeAux: null, nativeAuxOpen: false, tabBar: null, tabStrip: null, auxBody: null };
        if (auxSawNativeOpen && auxSplit && chrome.nativeAux && !chrome.nativeAuxOpen) {
          // User closed Antigravity's native auxiliary pane -> cleanly close our external subagent state and remember manual close for this conversation
          const closingConv = auxSubagentConvId || currentId();
          if (closingConv) {
            rememberAuxSubagentForConv(closingConv, {
              sessionId: '',
              selected: false,
              role: '',
              status: 'completed',
              closedByUser: true
            });
          }
          clearActiveAuxState({ unmount: true });
        } else if (chrome.nativeAuxOpen && chrome.tabStrip && chrome.auxBody && panels?.AuxSubagentTab) {
          // Native Aux-Pane Tab Integration: mount our tab pill right inside Antigravity's native tab bar
          // and mount our subagent workspace cleanly inside the native aux-pane body (zero overflow!)
          auxSawNativeOpen = true;
          if (auxPaneHostEl) {
            auxPaneHostEl.removeAttribute?.('data-agy-ext-aux-open');
            auxPaneHostEl.style?.removeProperty?.('--pt-ext-aux-w');
            auxPaneHostEl = null;
          }
          attachAuxTabListeners(chrome.tabBar, chrome.tabStrip);
          const occlusionAction = auxSubagentSelected ? resolveAuxBrowserOcclusion(chrome, auxSplit) : (auxBrowserActivationMode = '', 'ok');
          if (occlusionAction !== 'fullscreen' && activeAuxSubagentId && location.pathname !== '/powertools') {
            const latestChrome = auxSplit ? findNativeAuxPaneChrome(auxSplit) : chrome;
            const activeTabBar = latestChrome?.tabBar || chrome.tabBar;
            const activeTabStrip = latestChrome?.tabStrip || chrome.tabStrip;
            const activeAuxBody = latestChrome?.auxBody || chrome.auxBody;
            const activeNativeAux = latestChrome?.nativeAux || chrome.nativeAux;
            if (activeTabBar !== chrome.tabBar || activeTabStrip !== chrome.tabStrip) {
              attachAuxTabListeners(activeTabBar, activeTabStrip);
            }
            const tabSig = `${activeAuxSubagentId}|${auxSubagentSelected ? 1 : 0}|${auxSubagentRole}|${auxSubagentStatus}|${auxSubagentConvId}|${options.language || ''}`;
            renderRoot('ext-aux-tab', activeTabStrip, null, activeTabStrip, h(panels.AuxSubagentTab, { sessionId: activeAuxSubagentId }), 'ext-aux-tab', tabSig);
            if (auxSubagentSelected) {
              if (auxBodyHostEl && auxBodyHostEl !== activeAuxBody) auxBodyHostEl.removeAttribute?.('data-agy-ext-aux-body');
              auxBodyHostEl = activeAuxBody;
              activeAuxBody.setAttribute?.('data-agy-ext-aux-body', '1');
              activeTabStrip.setAttribute?.('data-agy-ext-tab-active', '1');
              const PaneComp = panels.DockedSubagentPane || panels.SubagentWorkspaceView;
              const dockConvId = auxSubagentConvId || currentId();
              renderRoot('ext-aux-pane', activeAuxBody, null, activeAuxBody, h(PaneComp, { initialSessionId: activeAuxSubagentId, conversationId: dockConvId, mode: 'docked', embedded: true, nativeTab: true }), 'ext-aux-pane', `native-tab|${activeAuxSubagentId}|${dockConvId}`);
              const mountedAux = roots.get('ext-aux-pane');
              if (mountedAux?.mount) {
                if (mountedAux.mount.dataset) mountedAux.mount.dataset.auxMode = 'native-tab';
                mountedAux.mount.setAttribute?.('data-aux-mode', 'native-tab');
                if (mountedAux.mount.style) {
                  mountedAux.mount.style.flex = '';
                  mountedAux.mount.style.width = '';
                }
              }
            } else {
              unmountAuxSubagentBodyOnly();
            }
            if (typeof globalThis.ResizeObserver === 'function' && !auxPaneResizeObserver && activeNativeAux) {
              try {
                auxPaneResizeObserver = new globalThis.ResizeObserver(() => {
                  if (disposed || !activeAuxSubagentId) return;
                  const latest = findNativeAuxPaneChrome(auxSplit);
                  if (auxSawNativeOpen && latest.nativeAux && !latest.nativeAuxOpen) {
                    closeExternalSubagent({ skipNativeToggle: true });
                  }
                });
                auxPaneResizeObserver.observe(activeNativeAux);
              } catch {
                auxPaneResizeObserver = null;
              }
            }
          }
        } else if (auxOpenedNativePane && auxSplit && chrome.nativeAux && !chrome.nativeAuxOpen) {
          // Wait briefly for Antigravity's native aux pane open animation (~140ms) before falling back
          if (!auxOpenRetryTimer) {
            auxOpenRetryTimer = setTimeout(() => {
              auxOpenRetryTimer = null;
              if (disposed || !activeAuxSubagentId) return;
              const check = findNativeAuxPaneChrome(document.querySelector('[data-testid="aux-pane-split"]'));
              if (!check.nativeAuxOpen) auxOpenedNativePane = false;
              mount();
              emit();
            }, 140);
          }
        } else {
          // Fallback split/overlay host (used in minimal DOM environments or unit tests without native aux tab bar)
          auxBrowserActivationMode = '';
          const auxHost = auxSplit || document.querySelector('[data-testid="conversation-view"]')?.parentElement || document.querySelector('main') || document.body;
          if (auxHost) {
            const PaneComp = panels.DockedSubagentPane || panels.SubagentWorkspaceView;
            const dockConvId = auxSubagentConvId || currentId();
            renderRoot('ext-aux-pane', auxHost, null, auxHost, h(PaneComp, { initialSessionId: activeAuxSubagentId, conversationId: dockConvId, mode: 'docked', embedded: true }), 'ext-aux-pane', `${activeAuxSubagentId}|${dockConvId}`);
            const mountedAux = roots.get('ext-aux-pane');
            if (mountedAux?.mount) applyAuxPaneLayout(auxHost, mountedAux.mount, Boolean(auxSplit));
          }
        }
      } else {
        unmountAuxSubagentPane();
      }
      scanNativeOfficeFileView();
      const data = state?.conversationId === currentId() ? state : null;
      const composerRingSig = (d, quotaItems) => {
        const tone = options.composerIndicatorTone === 'muted' ? 'muted' : 'semantic';
        const compact = options.composerIndicatorCompact ? 1 : 0;
        const quotaWin = options.composerQuotaWindow || 'auto';
        const qList = Array.isArray(quotaItems) ? quotaItems : (quotaItems ? [quotaItems] : []);
        const quotaSig = options.composerQuota && qList.length
          ? `${quotaWin}:${qList.map(q => `${Math.round(q.fraction * 100)}:${q.window}:${q.groupName || ''}`).join(',')}`
          : quotaWin;
        if (!d?.conversationId) return `none|${options.contextRing ? 1 : 0}|${options.speedStats ? 1 : 0}|${options.composerQuota ? 1 : 0}|${tone}|${compact}|${quotaSig}|${options.language || ''}|${options.tokenUnit || 'compact'}|${activeCurrencyCode()}|${activeFxRateFor()}`;
        const cw = d.contextWindow || {}, tel = d.telemetry || {};
        return [
          d.conversationId,
          options.contextRing ? 1 : 0,
          options.speedStats ? 1 : 0,
          options.composerQuota ? 1 : 0,
          tone,
          compact,
          quotaSig,
          options.language || '',
          options.tokenUnit || 'compact',
          activeCurrencyCode(),
          activeFxRateFor(),
          options.contextRing ? (cw.usedPercent === 0 && (cw.usedTokens || 0) > 0 ? '<0.1' : (cw.usedPercent ?? '')) : '',
          options.contextRing && cw.usedPercent == null ? ((cw.usedTokens || 0) > 0 ? `${tokens(cw.usedTokens)}:${Number(cw.reportedMaxTokens) > 0 && (cw.usedTokens || 0) > Number(cw.reportedMaxTokens) ? 1 : 0}` : '') : '',
          options.contextRing && cw.compactedPending ? 1 : 0,
          options.speedStats ? (tel.latestTps ?? tel.tps ?? '') : ''
        ].join('|');
      };
      for (const model of document.querySelectorAll('[data-testid="model-selector-trigger"]')) {
        const card = model.closest('.surface-composer-card');
        if (!card) continue;
        const cid = composerConversationId(model, card);
        const composerData = stateForConversation(cid);
        if (cid && cid !== activeId && !composerData) prefetchConversation(cid);
        let anchor = modelFlexAnchors.get(model);
        if (!anchor || !anchor.isConnected || !anchor.parentElement) {
          anchor = model;
          while (anchor.parentElement && getComputedStyle(anchor.parentElement).display !== 'flex') anchor = anchor.parentElement;
          modelFlexAnchors.set(model, anchor);
        }
        const label = (model.textContent || '').trim();
        const composerQuotaItems = options.composerQuota ? resolveComposerQuotaItems(label, options.composerQuotaWindow) : [];
        renderRoot(model, anchor.parentElement, anchor.nextSibling, model, h(NativeEntry, { data: composerData, modelLabel: label, quotaInfo: composerQuotaItems[0] || null, quotaItems: composerQuotaItems, placement: 'composer' }), 'ring', composerRingSig(composerData, composerQuotaItems));
        if (options.composerQuotaHalo || options.composerWorkingBeam) {
          let haloKey = haloKeys.get(card);
          if (!haloKey) { haloKey = Symbol('halo'); haloKeys.set(card, haloKey); }
          const running = Boolean(composerData?.turns?.at(-1)?.status === 'running');
          const haloSig = `${cid}|${label}|${running ? 1 : 0}|${options.composerQuotaHalo ? 1 : 0}|${options.composerQuotaHaloWindow || 'auto'}|${options.composerQuotaHaloTone || 'semantic'}|${options.composerWorkingBeam ? 1 : 0}|${options.composerWorkingBeamPalette || ''}|${options.composerWorkingBeamSpeed || 100}|${beamPreview ? 1 : 0}`;
          renderRoot(haloKey, card, card.firstChild, card, h(ComposerHalo, { frame: card, modelLabel: label, conversationId: cid, running }), 'quota-halo', haloSig);
        }
      }
      if (options.subagentTelemetry) {
        for (const el of subagentTipTargets) if (!el || el.isConnected === false) subagentTipTargets.delete(el);
        for (const n of proxiedSubagentNodes) if (!n || n.isConnected === false) proxiedSubagentNodes.delete(n);
        for (const card of document.querySelectorAll('.surface-composer-card')) {
          if (card.querySelector('[data-testid="model-selector-trigger"]')) {
            const stale = roots.get(card);
            if (stale?.kind === 'subagent-composer') { stale.root.unmount(); stale.mount.remove(); roots.delete(card); }
            continue;
          }
          const subId = adapter.composerCascadeId?.(card);
          const leftRow = card.querySelector('.agy-composer-footer > div:first-child > div:last-child') || card.querySelector('.agy-composer-footer > div:first-child');
          if (subId && leftRow) {
            renderRoot(card, leftRow, null, card, h(SubagentComposerEntry, { subId }), 'subagent-composer', subId);
            const mounted = roots.get(card);
            if (mounted) mounted.subId = subId;
          }
        }
        for (const node of document.querySelectorAll('[data-testid="subagent-node"][data-cascade-id]')) {
          const subId = node.dataset?.cascadeId;
          if (!subId) continue;
          syncSubagentRowTitleTip(node, subId);
          const detailEl = node.querySelector?.('[data-testid="subagent-node-detail"]') || null;
          const nativeExpand = detailEl?.querySelector?.('[data-testid="subagent-expand"]') || null;
          if (detailEl && nativeExpand) {
            node.setAttribute?.('data-agy-subagent-expand-proxied', 'true');
            proxiedSubagentNodes.add(node);
            let expandKey = subagentExpandKeys.get(node);
            if (!expandKey) { expandKey = Symbol('subagent-expand'); subagentExpandKeys.set(node, expandKey); }
            const expandSig = `${subId}|${readSubagentExpanded(node) ? 1 : 0}|${readSubagentChildCount(node, subId)}|${options.language || ''}`;
            renderRoot(expandKey, node, detailEl.nextSibling || null, node, h(SubagentExpandProxy, { node, subId }), 'subagent-expand', expandSig);
          } else {
            node.removeAttribute?.('data-agy-subagent-expand-proxied');
            proxiedSubagentNodes.delete(node);
            const expandKey = subagentExpandKeys.get(node);
            const staleExpand = expandKey ? roots.get(expandKey) : null;
            if (staleExpand) { staleExpand.root.unmount(); staleExpand.mount.remove(); roots.delete(expandKey); }
          }
          renderRoot(node, node, null, node, h(SubagentNodeBadge, { subId }), 'subagent-badge', subId);
        }
        syncSubagents(activeId);
      }
      const compactMounts = new Set();
      if (options.turnMeta && data?.turns?.some(t => t.isCompactionTurn)) {
        const byStart = new Map(data.turns.filter(t => t.isCompactionTurn).map(t => [t.stepIndexStart, t]));
        for (const turn of byStart.values()) {
          const key = `turn-meta:${data.conversationId}:${turn.turnNumber}`;
          const entry = roots.get(key);
          if (entry) { entry.root.unmount(); entry.mount.remove(); roots.delete(key); }
        }
        for (const user of document.querySelectorAll('[data-testid="user-input-step"]')) {
          const message = adapter.userMessage?.(user);
          if (message?.cascadeId !== data.conversationId || !user.parentElement) continue;
          const turn = byStart.get(HU(message.metadata));
          if (!turn) continue;
          const key = `compact-turn-meta:${data.conversationId}:${turn.stepIndexStart}`;
          if (compactMounts.has(key)) continue;
          compactMounts.add(key);
          const entry = roots.get(key);
          if (entry && entry.source !== user) {
            entry.root.unmount(); entry.mount.remove(); roots.delete(key);
          }
          const sig = `${turnValueSig(turn)}|${options.language}|${options.tokenUnit}|${activeCurrencyCode()}|${activeFxRateFor()}`;
          // The user step survives even when native removes the entire response footer.
          renderRoot(key, user.parentElement, user.nextSibling, user, h(ResponseTurnMeta, { turn }), 'compact-turn-meta', sig);
        }
      }
      for (const [key, entry] of roots) if (entry.kind === 'compact-turn-meta' && !compactMounts.has(key)) {
        entry.root.unmount(); entry.mount.remove(); roots.delete(key);
      }
      if (!data) return;
      const { panel: overview, contentHost } = resolveOverviewHost(
        panels && (options.progress || options.externalSubagents || options.overviewQuota) ? overviewHostPanel : null);
      for (const kind of ['progress','overview-external-workers','overview-quota']) {
        const entry = roots.get(kind);
        if (entry && entry.source !== overview) {
          entry.root.unmount(); entry.mount.remove(); roots.delete(kind);
        }
      }
      if (contentHost && panels?.OverviewQuota && options.overviewQuota) renderRoot('overview-quota',contentHost,null,overview,h(panels.OverviewQuota),'overview-quota','mounted');
      const quotaEntry = options.overviewQuota ? roots.get('overview-quota') : null;
      const beforeQuota = quotaEntry?.parent === contentHost && quotaEntry.mount.isConnected ? quotaEntry.mount : null;
      if (contentHost && panels?.OverviewExternalWorkers && options.externalSubagents) {
        renderRoot('overview-external-workers',contentHost,beforeQuota,overview,h(panels.OverviewExternalWorkers),'overview-external-workers',activeId||'mounted');
      }
      if (contentHost && panels?.Progress && options.progress) {
        const extEntry = options.externalSubagents ? roots.get('overview-external-workers') : null;
        const progressBefore = (extEntry?.parent === contentHost && extEntry.mount.isConnected ? extEntry.mount : null) || beforeQuota;
        renderRoot('progress',contentHost,progressBefore,overview,h(panels.Progress),'progress','mounted');
      }
      const view = document.querySelector('[data-testid="conversation-view"]');
      const nativeOutline=view?.querySelector('[data-testid="conversation-navigator"]');
      if (nativeOutline) {
        clearOutlineGraceTimer();
        outlineReadyAt = 0;
      }
      const outlineGracePending = Boolean(outlineReadyAt && Date.now() < outlineReadyAt);
      if (overview && view && panels && options.keepTurnOutline && !nativeOutline && !outlineGracePending && data.turns.length>1) renderRoot(view,view,null,view,h(panels.Outline),'outline','mounted');
      else if(view){const entry=roots.get(view);if(entry?.kind==='outline'){entry.root.unmount();entry.mount.remove();roots.delete(view);}}
      if (options.messageEdit) for (const user of document.querySelectorAll('[data-testid="user-input-step"]')) {
        const actions = user.querySelector('[data-testid="user-message-actions"]');
        if (actions) renderRoot(actions, actions, null, user, h(MessageEdit, { user }), 'message-edit', user);
      }
      const WORKED_RE = /^(?:Worked for\b|用时(?:\s|$)|用時(?:\s|$)|Durée\s*:|作業時間(?:\s|$)|작업 시간(?:\s|$)|Bearbeitungszeit(?:\s|$)|Trabalhou por(?:\s|$)|Tempo de trabalho(?:\s|$)|Tiempo de trabajo(?:\s|$)|Время работы(?:\s|$)|Đã xử lý(?:\s|$)|Çalışma\s*:|ทำงานไป(?:\s|$))/;
      const UPDATES_RE = /(?:[\u00b7\u2022\-]\s*)?(\d+)\s+(?:updates?\b|条进度|條進度|étapes?\b|件の更新|개 업데이트|Aktualisierung(?:en)?\b|atualiza\u00e7(?:\u00e3o|\u00f5es)|actualizaci[oó]n(?:es)?\b|обновлени\S*|cập nhật\b|(?:adım|güncelleme)\b|อัปเดต)/i;
      const turnScope = response => {
        let scope = response.closest?.('[data-turn-content]') || null;
        if (!scope) {
          for (let parent = response.parentElement; parent && parent.querySelectorAll?.('[data-testid="agent-response"]').length === 1; parent = parent.parentElement) {
            if ([...(parent.querySelectorAll?.('button[aria-label="Copy"]') || [])].some(button => !button.closest?.('[data-testid="user-input-step"]')) ||
                parent.querySelector?.('[data-testid="worked-for-collapsible"]')) { scope = parent; break; }
          }
        }
        return scope;
      };
      const findWorkedCollapsible = (response, scope) => {
        const belongs = el => {
          if (!el || el.closest?.('[data-agy-powertools-root],[data-agy-ext-root],[data-markdown-root],[data-testid="user-input-step"],[data-testid="planner-response-text"]')) return false;
          const owner = el.closest?.('[data-testid="agent-response"]');
          return !owner || owner === response;
        };
        let trigger = response.querySelector?.('[data-testid="worked-for-collapsible"]') || null;
        if (trigger && !belongs(trigger)) trigger = null;
        if (!trigger && scope) trigger = [...(scope.querySelectorAll?.('[data-testid="worked-for-collapsible"]') || [])].find(belongs) || null;
        if (!trigger) {
          const rootsToSearch = scope && scope !== response ? [response, scope] : [response];
          for (const root of rootsToSearch) {
            trigger = [...(root.querySelectorAll?.('button,[role="button"]') || [])].find(btn => belongs(btn) && WORKED_RE.test(String(btn.textContent || '').trim())) || null;
            if (trigger) break;
          }
        }
        if (!trigger) return null;
        const spans = [...(trigger.querySelectorAll?.('span') || [])];
        const label = spans.find(el => WORKED_RE.test(String(el.textContent || '').trim())) || null;
        const extraUpdateSpans = label
          ? spans.filter(el => el !== label && !label.contains?.(el) && !el.contains?.(label) && UPDATES_RE.test(String(el.textContent || '').trim()))
          : [];
        return { trigger, label, extraUpdateSpans };
      };
      const formatWorkedLabel = (originalText, durationMs) => {
        const m = String(originalText || '').match(UPDATES_RE);
        const count = m ? m[1] : '';
        const base = `${uiText('用时', 'Worked for')} ${duration(durationMs)}`;
        if (!count) return base;
        if (options.language.startsWith('zh-')) return `${base} ${count} ${uiText('条进度', 'updates')}`;
        return `${base} ${count} ${count === '1' ? uiText('条进度', 'update') : uiText('条进度', 'updates')}`;
      };
      for (const response of document.querySelectorAll('[data-testid="agent-response"]')) {
        const cached = responseDoneCache.get(response);
        const fastKey = `${data.conversationId}|${options.language}|${options.tokenUnit || 'compact'}|${activeCurrencyCode()}|${activeFxRateFor()}|${options.timing ? 1 : 0}|${options.responseBranch ? 1 : 0}|${options.turnMeta ? 1 : 0}`;
        const cachedTurn = cached && cached.turnIndex >= 0 ? data.turns?.[cached.turnIndex] : null;
        if (cached && cached.fastKey === fastKey
          && cachedTurn && turnValueSig(cachedTurn) === cached.turnSig
          && (!options.responseBranch || (cached.actionRow && roots.get(cached.actionRow)?.mount?.isConnected))
          && (!options.turnMeta || !cached.metaKey || roots.get(cached.metaKey)?.mount?.isConnected)
          && (!options.timing || !cached.hasCompletion || roots.get(response)?.mount?.isConnected)) {
          continue;
        }
        const turn = turnFor(response);
        if (!turn) continue;
        const scope = turnScope(response);
        let actionRow = null;
        const footerKey = 'turn-meta:' + data.conversationId + ':' + turn.turnNumber;
        if (turn.status === 'running' && roots.has(footerKey)) {
          const entry = roots.get(footerKey);
          entry.root.unmount(); entry.mount.remove(); roots.delete(footerKey);
        }
        let metaKey = '';
        if (turn.status !== 'running' && (options.responseBranch || options.turnMeta)) {
          actionRow = findResponseActionRow(response, scope, adapter);
          if (options.responseBranch && actionRow) {
            renderRoot(actionRow, actionRow, null, response, h(ResponseActions, { turn, conversationId: data.conversationId }), 'response-actions', `${data.conversationId}|${turn.turnNumber}|${turn.status}|${turn.stepIndexEnd}`);
          }
          if (options.turnMeta && actionRow && !turn.isCompactionTurn) {
            const parentFlex = typeof getComputedStyle === 'function' && actionRow.parentElement && actionRow.nextElementSibling
              ? String(getComputedStyle(actionRow.parentElement)?.display || '').includes('flex')
              : false;
            const metaParent = parentFlex ? actionRow.parentElement : actionRow;
            metaKey = footerKey;
            const metaSig = `${turnValueSig(turn)}|${options.language}|${options.tokenUnit || 'compact'}|${activeCurrencyCode()}|${activeFxRateFor()}`;
            renderRoot(metaKey, metaParent, null, response, h(ResponseTurnMeta, { turn }), 'turn-meta', metaSig);
          }
        }
        const hasCompletion = Boolean(options.timing && turn.completedAtIso && turn.durationMs != null && turn.status !== 'running');
        if (hasCompletion) {
          const tooltipId = `agy-completed-${data.conversationId}-${turn.turnNumber}`;
          const worked = findWorkedCollapsible(response, scope);
          const compSig = `${data.conversationId}|${turn.turnNumber}|${turn.durationMs}|${turn.completedAtIso}|${worked ? 1 : 0}|${tooltipId}|${options.language}`;
          if (worked) {
            const { trigger: nativeWorked, label, extraUpdateSpans } = worked;
            if (label) {
              if (!changedLabels.has(label)) {
                const combined = [label.textContent, ...extraUpdateSpans.map(s => s.textContent)].filter(Boolean).join(' ');
                changedLabels.set(label, { text: label.textContent, combined, target: nativeWorked, tooltip: nativeWorked.getAttribute?.('data-tooltip-id') ?? null });
              }
              const origRecord = changedLabels.get(label);
              const text = formatWorkedLabel(origRecord.combined || origRecord.text, turn.durationMs);
              if (label.textContent !== text) label.textContent = text;
              for (const extra of extraUpdateSpans) {
                if (!changedLabels.has(extra)) changedLabels.set(extra, { text: extra.textContent, target: extra, tooltip: null, hideExtra: true });
                if (extra.textContent !== '') extra.textContent = '';
              }
            }
            if (nativeWorked.getAttribute?.('data-tooltip-id') !== tooltipId) nativeWorked.setAttribute?.('data-tooltip-id', tooltipId);
            renderRoot(response, response, response.firstChild, response, h(Completion, { turn, tooltipOnly: true, tooltipId }), 'completion', compSig);
          } else renderRoot(response, response, response.querySelector('[data-testid="planner-response-text"]')?.closest('[data-quotable]') === response ? response.children[1] : response.firstChild, response, h(Completion, { turn, tooltipId }), 'completion', compSig);
        }
        if (turn.status !== 'running' && ((!options.responseBranch && !options.turnMeta) || actionRow)) {
          const turnIndex = data.turns.indexOf(turn);
          responseDoneCache.set(response, { fastKey, turnIndex, turnSig: turnValueSig(turn), actionRow, metaKey, hasCompletion });
        } else {
          responseDoneCache.delete(response);
        }
      }
    }

    function restoreLabels() {
      for (const [label, original] of changedLabels) {
        if (label.isConnected) label.textContent = original.text;
        if (!original.hideExtra && original.target?.isConnected) original.tooltip == null ? original.target.removeAttribute?.('data-tooltip-id') : original.target.setAttribute?.('data-tooltip-id', original.tooltip);
      }
      changedLabels.clear();
    }

    async function navigateToConversation(newId, projectId = '') {
      const r = adapter.router?.();
      if (typeof r?.navigate === 'function') {
        try {
          await r.navigate({
            to: '/c/$cascadeId',
            params: { cascadeId: newId },
            ...(projectId ? { search: { project: projectId } } : {})
          });
          return;
        } catch {}
      }
      location.assign(`/c/${encodeURIComponent(newId)}`);
    }

    async function branchAndNavigate(id, stepIndex = -1) {
      try {
        const result = await adapter.fork(id, stepIndex, { autoRename: false });
        if (result?.warnings?.length) {
          notify?.({ title: t('分支提示'), message: result.warnings.map(w => t(w)).join('\n'), tag: 'agy-branch-warning' });
        }
        if (result?.conversationId) {
          void adapter.renameForkedConversation?.(id, result.conversationId, state?.conversationId === id ? state?.turns?.[0]?.promptTitle : '');
          await navigateToConversation(result.conversationId, result.projectId);
        }
        return result?.conversationId || null;
      } catch (error) {
        notify?.({ title: uiText('无法创建会话分支', 'Unable to branch conversation'), message: t(error.message), tag: 'agy-branch-error' });
      }
    }
    const menuName=globalThis.__agyNativeBindings?.names?.menu||'lHc';
    const originalMenu = globalThis[menuName];
    const extendedMenu = function (id, menuOptions) {
      const items = originalMenu(id, menuOptions);
      if (!options.enabled || !options.responseBranch || !id || menuOptions.isArchived || items.some(item => item.id === 'agy-native-fork')) return items;
      const entry = { id: 'agy-native-fork', label: t('分支会话'), icon: h(dq, { name: 'fork_left', size: 16, className: 'shrink-0 text-secondary-foreground' }), testId: 'agy-fork-session-menu-item', onClick: () => { void branchAndNavigate(id); } };
      const index = items.findIndex(item => item.id === 'split');
      return [...items.slice(0, index < 0 ? 3 : index), entry, ...items.slice(index < 0 ? 3 : index)];
    };
    if (typeof originalMenu === 'function') globalThis[menuName] = extendedMenu;
    let activeFileMenuCleanup = null;
    function closeFileContextMenu() {
      activeFileMenuCleanup?.();
      activeFileMenuCleanup = null;
    }
    function OpenWithAppIcon({ icon }) {
      const s = { width: 15, height: 15, flexShrink: 0, display: 'inline-block' };
      if (icon === 'vscode') return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: s, 'aria-hidden': true },
        h('path', { d: 'M17.5 2.5L9 10.6 4.4 7.1 2.5 8.1v7.8l1.9 1L9 13.4l8.5 8.1 4-1.9V4.4l-4-1.9zm0 4.5v10l-5.6-5 5.6-5z', fill: '#007ACC' }));
      if (icon === 'visualstudio') return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: s, 'aria-hidden': true },
        h('path', { d: 'M17 2.5L8.6 10.5 4.2 7.2 2.5 8.3v7.4l1.7 1.1 4.4-3.3L17 21.5l4.5-2.1V4.6L17 2.5zm0 4.8v9.4L11.8 12 17 7.3z', fill: '#8661C5' }));
      if (icon === 'cursor') return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: s, 'aria-hidden': true },
        h('path', { d: 'M12 2L20.5 7v10L12 22 3.5 17V7L12 2z', stroke: 'currentColor', strokeWidth: 1.8, fill: 'color-mix(in srgb,currentColor 12%,transparent)' }),
        h('path', { d: 'M9 8.5l7.5 3.5-4.2 1.2L11 17.5 9 8.5z', fill: 'currentColor' }));
      if (icon === 'antigravity') return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: s, 'aria-hidden': true },
        h('path', { d: 'M12 3.5L5 19.5c1.5 1.2 3.6-.8 7-3.4 3.4 2.6 5.5 4.6 7 3.4L12 3.5z', fill: '#4285F4' }));
      if (icon === 'windsurf') return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: s, 'aria-hidden': true },
        h('path', { d: 'M4 17c3.5-8 8.5-11 16-12-2.5 4.5-4 8-4 12-4-.5-8 0-12 0z', fill: '#09B6A2' }));
      if (icon === 'zed') return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: s, 'aria-hidden': true },
        h('path', { d: 'M5 6h14L5 18h14', stroke: '#3B82F6', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }));
      if (icon === 'jetbrains') return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: s, 'aria-hidden': true },
        h('rect', { x: 3.5, y: 3.5, width: 17, height: 17, rx: 3.5, fill: '#27282C', stroke: 'currentColor', strokeWidth: 1.2 }),
        h('line', { x1: 7.5, y1: 16.5, x2: 14.5, y2: 16.5, stroke: '#fff', strokeWidth: 2, strokeLinecap: 'round' }));
      if (icon === 'sublime') return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: s, 'aria-hidden': true },
        h('path', { d: 'M18 5L6 9.2v3.6l12-4.2V5zm0 6.2L6 15.4V19l12-4.2v-3.6z', fill: '#FF9800' }));
      if (icon === 'terminal' || icon === 'gitbash' || icon === 'wsl') return h(dq, { name: 'terminal', size: 15, className: 'shrink-0 text-secondary-foreground' });
      if (icon === 'explorer') return h(dq, { name: 'folder_open', size: 15, className: 'shrink-0 text-secondary-foreground' });
      if (icon === 'default') return h(dq, { name: 'open_in_new', size: 15, className: 'shrink-0 text-secondary-foreground' });
      return h(dq, { name: 'code', size: 15, className: 'shrink-0 text-secondary-foreground' });
    }
    function ensureOfficeLoaded() {
      if (disposed || !options.enabled || options.officePreview !== true || isOfficeSshWindow()) {
        return Promise.resolve(false);
      }
      if (globalThis.__agyOfficePreview) return Promise.resolve(true);
      if (!officeLoadPromise) {
        const epoch = officeEpoch;
        const pendingLoad = request('office.ensureLoaded')
          .then(res => {
            if (officeLoadPromise === pendingLoad) officeLoadPromise = null;
            if (
              disposed ||
              epoch !== officeEpoch ||
              !options.enabled ||
              options.officePreview !== true ||
              isOfficeSshWindow() ||
              res?.ok === false
            ) {
              try { globalThis.__agyOfficePreview?.dispose?.(); } catch {}
              if (disposed) {
                delete globalThis.__agyOfficePreview;
                delete globalThis.__agyLoadOfficeVendor;
              }
              return false;
            }
            return Boolean(globalThis.__agyOfficePreview);
          })
          .catch(err => {
            if (officeLoadPromise === pendingLoad) officeLoadPromise = null;
            if (disposed || epoch !== officeEpoch || !options.enabled || options.officePreview !== true) {
              try { globalThis.__agyOfficePreview?.dispose?.(); } catch {}
              if (disposed) {
                delete globalThis.__agyOfficePreview;
                delete globalThis.__agyLoadOfficeVendor;
              }
            }
            throw err;
          });
        officeLoadPromise = pendingLoad;
      }
      return officeLoadPromise;
    }
    function syncNativeOfficePreview() {
      if (disposed || !options.enabled || options.officePreview !== true || isOfficeSshWindow()) {
        try { globalThis.__agyOfficePreview?.dispose?.(); } catch {}
        return false;
      }
      return Boolean(globalThis.__agyOfficePreview?.sync?.({
        options,
        request,
        text: uiText,
        adapter,
        notify
      }));
    }
    function scheduleOfficePreviewSync(delay = 60) {
      if (disposed || !options.enabled || options.officePreview !== true || isOfficeSshWindow()) return;
      if (officeSyncTimer) { clearTimeout(officeSyncTimer); officeSyncTimer = null; }
      if (officeSyncFollowupTimer) { clearTimeout(officeSyncFollowupTimer); officeSyncFollowupTimer = null; }
      const epoch = officeEpoch;
      const syncAndFollowup = () => {
        syncNativeOfficePreview();
        if (officeSyncFollowupTimer) clearTimeout(officeSyncFollowupTimer);
        officeSyncFollowupTimer = setTimeout(() => {
          officeSyncFollowupTimer = null;
          if (!disposed && epoch === officeEpoch && options.enabled && options.officePreview === true && !isOfficeSshWindow()) {
            syncNativeOfficePreview();
          }
        }, 200);
      };
      officeSyncTimer = setTimeout(() => {
        officeSyncTimer = null;
        if (disposed || epoch !== officeEpoch || !options.enabled || options.officePreview !== true || isOfficeSshWindow()) return;
        if (globalThis.__agyOfficePreview) {
          syncAndFollowup();
          return;
        }
        void ensureOfficeLoaded().then(ok => {
          if (ok && !disposed && epoch === officeEpoch && options.enabled && options.officePreview === true && !isOfficeSshWindow()) {
            syncAndFollowup();
          }
        }).catch(() => {});
      }, delay);
    }
    async function openOfficePreview(uri, source) {
      if (disposed || !options.enabled || options.officePreview !== true || isOfficeSshWindow() || !isOfficeFileUri(uri)) return;
      const epoch = officeEpoch;
      try {
        const ok = await ensureOfficeLoaded();
        if (!ok || disposed || epoch !== officeEpoch || !options.enabled || options.officePreview !== true || isOfficeSshWindow()) return;
        await globalThis.__agyOfficePreview?.openNativeTabOrSync?.({
          uri,
          source,
          options,
          request,
          text: uiText,
          adapter,
          notify
        });
      } catch (error) {
        if (!disposed && epoch === officeEpoch) {
          notify?.({ title: uiText('加载文档失败', 'Failed to load document'), message: error?.message || '', tag: 'agy-office-error' });
        }
      }
    }
    function isOfficeTabId(raw) {
      const value = String(raw || '').trim();
      if (!value.startsWith('file__')) return false;
      const tail = value.slice(6);
      if (OFFICE_EXT_RE.test(tail)) return true;
      try {
        return OFFICE_EXT_RE.test(decodeURIComponent(tail));
      } catch {
        return false;
      }
    }
    function hasActiveOfficeTabCandidate() {
      try {
        const queryTab = new URLSearchParams(globalThis.location?.search || '').get('tab') || '';
        if (isOfficeTabId(queryTab)) return true;
      } catch {}
      for (const node of document.querySelectorAll?.('[data-active-tab-id^="file__"]') || []) {
        if (isOfficeTabId(node.getAttribute?.('data-active-tab-id'))) return true;
      }
      for (const tab of document.querySelectorAll?.('button[data-tab-id^="file__"]') || []) {
        const tabId = String(tab.getAttribute?.('data-tab-id') || '');
        if (!isOfficeTabId(tabId)) continue;
        const hostActive = String(tab.closest?.('[data-active-tab-id]')?.getAttribute?.('data-active-tab-id') || '');
        if (hostActive) {
          if (tabId === hostActive) return true;
          continue;
        }
        const isActive = tab.getAttribute?.('aria-selected') === 'true' ||
          tab.getAttribute?.('data-active') === 'true' ||
          (tab.classList ? tab.classList.contains('bg-secondary') : /(?:^|\s)bg-secondary(?:\s|$)/.test(String(tab.className || '')));
        if (isActive) return true;
      }
      for (const tab of document.querySelectorAll?.('[role="tab"][aria-selected="true"], [role="tab"][data-state="active"]') || []) {
        const tid = String(tab.getAttribute?.('data-testid') || '');
        if (tid.startsWith('tab-file__')) {
          const p = tid.slice('tab-file__'.length);
          if (OFFICE_EXT_RE.test(p)) return true;
        }
        const label = String(tab.textContent || '').trim();
        if (OFFICE_EXT_RE.test(label)) return true;
      }
      const fileView = document.querySelector?.('[data-testid="file-view"]');
      if (!fileView) return false;
      const probe = fileView.querySelector?.('[data-uri^="file://"], a[href^="file://"]');
      const u = probe?.getAttribute?.('data-uri') || probe?.getAttribute?.('href') || '';
      return isOfficeFileUri(u);
    }
    function scanNativeOfficeFileView() {
      if (disposed || !options.enabled || options.officePreview !== true || isOfficeSshWindow()) {
        if (globalThis.__agyOfficePreview?.isActive?.()) {
          try { globalThis.__agyOfficePreview.dispose(); } catch {}
        }
        return;
      }
      if (globalThis.__agyOfficePreview) {
        syncNativeOfficePreview();
        return;
      }
      if (!hasActiveOfficeTabCandidate()) return;
      const epoch = officeEpoch;
      void ensureOfficeLoaded().then(ok => {
        if (ok && !disposed && epoch === officeEpoch && options.enabled && options.officePreview === true && !isOfficeSshWindow()) {
          syncNativeOfficePreview();
        }
      }).catch(() => {});
    }
    function OfficeFileMenuIcon({ kind }) {
      const color = kind === 'word' ? '#2563EB' : '#16A34A';
      return h('svg', { viewBox: '0 0 24 24', fill: 'none', style: { width: 16, height: 16, flexShrink: 0, display: 'inline-block' }, 'aria-hidden': true },
        h('rect', { x: 3.5, y: 3, width: 17, height: 18, rx: 3, stroke: color, strokeWidth: 1.8, fill: `color-mix(in srgb,${color} 12%,transparent)` }),
        kind === 'word'
          ? [
              h('line', { key: 'l1', x1: 7.5, y1: 8.5, x2: 16.5, y2: 8.5, stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' }),
              h('line', { key: 'l2', x1: 7.5, y1: 12.5, x2: 16.5, y2: 12.5, stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' }),
              h('line', { key: 'l3', x1: 7.5, y1: 16.5, x2: 13, y2: 16.5, stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' })
            ]
          : [
              h('line', { key: 'h1', x1: 3.5, y1: 9.5, x2: 20.5, y2: 9.5, stroke: color, strokeWidth: 1.5 }),
              h('line', { key: 'h2', x1: 3.5, y1: 15, x2: 20.5, y2: 15, stroke: color, strokeWidth: 1.5 }),
              h('line', { key: 'v1', x1: 10.5, y1: 9.5, x2: 10.5, y2: 21, stroke: color, strokeWidth: 1.5 })
            ]);
    }
    const localHtmlBarSelector = '[data-testid="browser-url-bar"]';
    const localHtmlEnabled = () => !disposed && options.enabled && options.localHtmlPreview === true &&
      !isRemoteSshWindow() && !isOfficeSshWindow();

    function isLocalHtmlPath(value) {
      if (typeof value !== 'string') return false;
      if (/^file:\/\//i.test(value)) {
        try {
          const uri = new URL(value);
          return !uri.hostname && /\.html?$/i.test(decodeURIComponent(uri.pathname));
        } catch { return false; }
      }
      return /^(?:\/(?!\/)|[a-z]:[\\/])/i.test(value) && /\.html?$/i.test(value);
    }

    async function openLocalHtml(filePath) {
      const signal = localHtmlController?.signal;
      const active = () => signal && !signal.aborted && localHtmlEnabled();
      if (!active()) return false;
      try {
        const result = await request('htmlPreview.register', { filePath });
        if (!active()) return false;
        if (result?.ok && await adapter.openUrlInBrowserPane?.(result.url)) return true;
      } catch (error) {
        if (!active()) return false;
        if (error?.code === 'HTML_PREVIEW_LOCAL_ONLY') {
          notify?.({ title: uiText('本地 HTML 预览仅适用于本地窗口', 'Local HTML preview is only available in local windows'), tag: 'agy-local-html-error' });
          return false;
        }
      }
      if (active()) notify?.({
        title: uiText('无法打开本地 HTML', 'Could not open local HTML'),
        message: uiText('请检查文件路径和大小（最大 25 MB），然后重试。', 'Check the file path and size (up to 25 MB), then try again.'),
        tag: 'agy-local-html-error'
      });
      return false;
    }

    function mountLocalHtmlToolbar(bar) {
      const root = document.createElement('span');
      root.setAttribute('data-agy-powertools-root', 'local-html');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'HTML';
      button.setAttribute('data-testid', 'agy-open-local-html-btn');
      button.setAttribute('data-agy-powertools-root', 'local-html-button');
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = '.html,.htm,text/html';
      picker.hidden = true;
      const form = document.createElement('form');
      form.className = 'agy-local-html-path';
      form.hidden = true;
      form.setAttribute('popover', 'auto');
      const label = document.createElement('label');
      const caption = document.createElement('span');
      const pathInput = document.createElement('input');
      pathInput.type = 'text';
      pathInput.name = 'filePath';
      pathInput.autocomplete = 'off';
      pathInput.spellcheck = false;
      const submit = document.createElement('button');
      submit.type = 'submit';
      const hint = document.createElement('div');
      hint.id = 'agy-local-html-path-message-' + ++localHtmlToolbarId;
      hint.setAttribute('role', 'status');
      pathInput.setAttribute('aria-describedby', hint.id);
      label.append(caption, pathInput);
      form.append(label, submit, hint);
      root.append(button, picker, form);
      bar.after(root);

      const controller = new AbortController();
      const listener = { signal: controller.signal };
      const hidePath = () => {
        if (form.hidden) return;
        const restoreFocus = form.contains(document.activeElement);
        if (typeof form.hidePopover === 'function' && form.matches(':popover-open')) form.hidePopover();
        form.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        if (restoreFocus) button.focus();
      };
      const showPath = () => {
        hint.textContent = '';
        form.hidden = false;
        const { bottom, right } = button.getBoundingClientRect();
        form.style.setProperty('--agy-html-path-top', Math.round(bottom + 4) + 'px');
        form.style.setProperty('--agy-html-path-right', Math.max(4, window.innerWidth - right) + 'px');
        form.showPopover?.();
        button.setAttribute('aria-expanded', 'true');
        pathInput.focus();
      };
      button.addEventListener('click', () => {
        if (!form.hidden) { hidePath(); return; }
        if (typeof globalThis.electronNative?.getPathForFile !== 'function') { showPath(); return; }
        picker.value = '';
        picker.click();
      }, listener);
      picker.addEventListener('change', () => {
        const file = picker.files?.[0];
        if (!file) return;
        let filePath;
        try { filePath = globalThis.electronNative?.getPathForFile?.(file); } catch {}
        if (filePath) void openLocalHtml(filePath);
        else showPath();
      }, listener);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const filePath = pathInput.value.trim();
        if (!isLocalHtmlPath(filePath)) {
          hint.textContent = uiText('请输入 .html 或 .htm 文件的绝对路径。', 'Enter the full path to an .html or .htm file.');
          pathInput.setAttribute('aria-invalid', 'true');
          pathInput.focus();
          return;
        }
        hint.textContent = '';
        pathInput.removeAttribute('aria-invalid');
        submit.disabled = true;
        const opened = await openLocalHtml(filePath);
        submit.disabled = false;
        if (opened && root.isConnected) hidePath();
      }, listener);
      form.addEventListener('toggle', event => { if (event.newState === 'closed') hidePath(); }, listener);
      root.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !form.hidden) {
          event.preventDefault();
          event.stopPropagation();
          hidePath();
        }
      }, listener);
      return {
        root,
        dispose() { controller.abort(); root.remove(); },
        updateLabels() {
          const title = uiText('打开本地 HTML', 'Open local HTML');
          if (button.title === title) return;
          button.title = title;
          button.setAttribute('aria-label', title);
          button.setAttribute('aria-expanded', String(!form.hidden));
          caption.textContent = uiText('本地 HTML 路径', 'Local HTML path');
          submit.textContent = title;
        }
      };
    }

    function syncLocalHtmlPreview() {
      if (!localHtmlEnabled()) {
        if (localHtmlController) closeFileContextMenu();
        localHtmlController?.abort();
        localHtmlController = null;
        for (const toolbar of localHtmlToolbars.values()) toolbar.dispose();
        localHtmlToolbars.clear();
        return;
      }
      if (!localHtmlController) {
        localHtmlController = new AbortController();
        document.addEventListener('submit', event => {
          if (!event.target?.matches?.(localHtmlBarSelector) || !localHtmlEnabled()) return;
          const filePath = event.target.querySelector('[data-testid="browser-url-input"]')?.value?.trim();
          if (!isLocalHtmlPath(filePath) || !adapter.isBrowserPaneAvailable?.()) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          void openLocalHtml(filePath);
        }, { capture: true, signal: localHtmlController.signal });
      }
      for (const [bar, toolbar] of localHtmlToolbars) {
        if (bar.isConnected && toolbar.root.isConnected && toolbar.root.previousElementSibling === bar) continue;
        toolbar.dispose();
        localHtmlToolbars.delete(bar);
      }
      for (const bar of document.querySelectorAll(localHtmlBarSelector)) {
        if (!localHtmlToolbars.has(bar) && adapter.isBrowserPaneAvailable?.()) {
          localHtmlToolbars.set(bar, mountLocalHtmlToolbar(bar));
        }
        localHtmlToolbars.get(bar)?.updateLabels();
      }
    }

    let openWithAppsCache = null;
    function FileContextMenu({ x, y, uri, isDirectory = false, source, onClose }) {
      const [open, setOpen] = R.useState(false);
      const [subOpen, setSubOpen] = R.useState(false);
      const [subPos, setSubPos] = R.useState(null);
      const [apps, setApps] = R.useState(() => openWithAppsCache);
      const subTimerRef = R.useRef(null);
      const subHoverRef = R.useRef(false);
      const rowRef = R.useRef(null);
      R.useLayoutEffect(() => { setOpen(true); }, []);
      R.useEffect(() => {
        let alive = true;
        void request('file.openWithList').then(res => {
          if (!alive) return;
          const list = Array.isArray(res?.apps) ? res.apps : [];
          if (!res?.sshUnsupported) openWithAppsCache = list;
          setApps(list);
        }).catch(() => { if (alive && !apps) setApps([]); });
        return () => { alive = false; clearTimeout(subTimerRef.current); };
      }, []);
      const attachToChat = async () => {
        onClose();
        try {
          const res = await request('file.attach', { uri, isDirectory: Boolean(isDirectory) });
          await adapter.attachFileToComposer?.(res, source);
        } catch (error) {
          notify?.({ title: t('引用到输入框失败'), message: error.message, tag: 'agy-file-action-error' });
        }
      };
      const runAction = async (method, errorKey, successKey, extra = {}) => {
        onClose();
        try {
          const res = await request(method, { uri, ...extra });
          if (successKey) notify?.({ title: t(successKey), message: res?.path || '', tag: 'agy-file-action-ok' });
        } catch (error) {
          notify?.({ title: t(errorKey), message: error.message, tag: 'agy-file-action-error' });
        }
      };
      const copyPath = async () => {
        onClose();
        try {
          const res = await request('file.path', { uri });
          await navigator.clipboard.writeText(res.path);
          notify?.({ title: t('已复制文件路径'), message: res.path, tag: 'agy-file-action-ok' });
        } catch (error) {
          notify?.({ title: t('复制路径失败'), message: error.message, tag: 'agy-file-action-error' });
        }
      };
      const appLabel = app => app.id === 'default' ? uiText('默认应用', 'Default app')
        : app.id === 'explorer' ? (app.label === 'Finder' ? uiText('访达', 'Finder') : app.label === 'File Explorer' ? uiText('文件资源管理器', 'File Explorer') : uiText('文件管理器', 'File Manager'))
        : app.id === 'terminal' && app.label === 'Terminal' ? uiText('终端', 'Terminal')
        : app.label;
      const openSubmenu = () => {
        clearTimeout(subTimerRef.current);
        const rect = rowRef.current?.getBoundingClientRect?.();
        if (rect) {
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
          const subW = 204;
          const estH = Math.min(340, ((apps?.length || 4) * 32) + 18);
          const left = rect.right + 4 + subW <= vw ? rect.right + 4 : Math.max(8, rect.left - subW - 4);
          const top = Math.max(8, Math.min(rect.top - 4, vh - estH - 8));
          setSubPos({ left, top });
        }
        setSubOpen(true);
      };
      const scheduleCloseSubmenu = () => {
        subHoverRef.current = false;
        clearTimeout(subTimerRef.current);
        subTimerRef.current = setTimeout(() => setSubOpen(false), 160);
      };
      const keepSubmenu = () => { subHoverRef.current = true; clearTimeout(subTimerRef.current); };
      const list = Array.isArray(apps) ? apps : [];
      const editors = list.filter(a => a.kind === 'editor');
      const others = list.filter(a => a.kind !== 'editor');
      const canOfficePreview = Boolean(options.officePreview === true && !isDirectory && !isOfficeSshWindow() && isOfficeFileUri(uri));
      const canLocalHtmlPreview = !isDirectory && localHtmlEnabled() && isLocalHtmlPath(uri) && adapter.isBrowserPaneAvailable?.();
      const officeKind = canOfficePreview ? officeKindForUri(uri) : '';
      const renderAppBtn = app => h('button', {
        key: app.id,
        type: 'button',
        role: 'menuitem',
        'data-testid': `agy-file-open-with-${app.id}`,
        style: { display: 'flex', alignItems: 'center', gap: 9, width: '100%', padding: '6px 10px', border: 0, borderRadius: 6, background: 'transparent', color: 'var(--foreground)', font: 'inherit', fontSize: 13, lineHeight: '18px', textAlign: 'left', cursor: 'pointer', whiteSpace: 'nowrap' },
        onMouseEnter: e => { e.currentTarget.style.background = 'var(--secondary)'; },
        onMouseLeave: e => { e.currentTarget.style.background = 'transparent'; },
        onClick: () => { subHoverRef.current = false; void runAction('file.openWith', '打开文件失败', '', { appId: app.id }); }
      }, h(OpenWithAppIcon, { icon: app.icon }), h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, appLabel(app)));
      return h(R.Fragment, null,
        h(HC, {
          open,
          onOpenChange: next => { if (!next && !subHoverRef.current) onClose(); },
          placement: 'bottom-start',
          disableMobileSheet: true
        },
          h(IC, { asChild: true }, h('span', {
            'aria-hidden': true,
            style: { position: 'fixed', left: x, top: y, width: 1, height: 1, pointerEvents: 'none' }
          })),
          h(JC, { className: '!w-52', arrowNavigable: true, 'data-testid': 'agy-file-context-menu', role: 'menu' },
            canLocalHtmlPreview && h(KC, { asChild: true }, h(GC, {
              icon: h(dq, { name: 'language', size: 16, className: 'shrink-0 text-secondary-foreground' }),
              'data-testid': 'agy-file-local-html-preview',
              onClick: () => { onClose(); void openLocalHtml(uri); }
            }, uiText('在内置浏览器中打开', 'Open in built-in browser'))),
            canOfficePreview && h(KC, { asChild: true }, h(GC, {
              icon: h(OfficeFileMenuIcon, { kind: officeKind }),
              'data-testid': 'agy-file-office-preview',
              onClick: () => { onClose(); void openOfficePreview(uri, source); }
            }, officeKind === 'word' ? uiText('预览文档', 'Preview document') : uiText('预览表格', 'Preview spreadsheet'))),
            h(KC, { asChild: true }, h(GC, {
              icon: h(dq, { name: 'attach_file', size: 16, className: 'shrink-0 text-secondary-foreground' }),
              'data-testid': 'agy-file-attach-chat',
              onClick: () => { void attachToChat(); }
            }, t('引用到输入框'))),
            h('div', {
              ref: rowRef,
              onMouseEnter: openSubmenu,
              onMouseLeave: scheduleCloseSubmenu
            }, h(GC, {
              icon: h(dq, { name: 'open_in_new', size: 16, className: 'shrink-0 text-secondary-foreground' }),
              'data-testid': 'agy-file-open-with',
              onClick: e => { e?.preventDefault?.(); e?.stopPropagation?.(); openSubmenu(); }
            }, h('span', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 8 } },
              h('span', null, uiText('打开方式', 'Open with')),
              h(dq, { name: 'chevron_right', size: 15, className: 'shrink-0 text-muted-foreground' })))),
            h(KC, { asChild: true }, h(GC, {
              icon: h(dq, { name: 'folder_open', size: 16, className: 'shrink-0 text-secondary-foreground' }),
              'data-testid': 'agy-file-open-folder',
              onClick: () => { void runAction('file.reveal', '打开文件夹失败'); }
            }, t('打开所在文件夹'))),
            h(KC, { asChild: true }, h(GC, {
              icon: h(dq, { name: 'file_copy', size: 16, className: 'shrink-0 text-secondary-foreground' }),
              'data-testid': 'agy-file-copy-file',
              onClick: () => { void runAction('file.copy', '复制文件失败', '已复制文件'); }
            }, t('复制文件'))),
            h(KC, { asChild: true }, h(GC, {
              icon: h(dq, { name: 'link', size: 16, className: 'shrink-0 text-secondary-foreground' }),
              'data-testid': 'agy-file-copy-path',
              onClick: () => { void copyPath(); }
            }, t('复制路径'))))),
        subOpen && subPos && h('div', {
          role: 'menu',
          'data-testid': 'agy-file-open-with-submenu',
          'data-agy-powertools-root': 'file-menu-sub',
          onMouseEnter: keepSubmenu,
          onPointerEnter: keepSubmenu,
          onPointerDown: keepSubmenu,
          onMouseLeave: scheduleCloseSubmenu,
          onMouseDown: e => { keepSubmenu(); e.stopPropagation(); },
          style: {
            position: 'fixed', left: subPos.left, top: subPos.top, zIndex: 6200,
            minWidth: 188, maxWidth: 240, maxHeight: 340, overflowY: 'auto',
            padding: 4, borderRadius: 10, border: '1px solid var(--border)',
            background: 'var(--card)', color: 'var(--foreground)',
            boxShadow: '0 10px 28px rgba(0,0,0,.22)',
            display: 'flex', flexDirection: 'column', gap: 1
          }
        },
          apps === null
            ? h('div', { style: { padding: '6px 10px', fontSize: 12, color: 'var(--muted-foreground)' } }, uiText('正在探测本机应用…', 'Detecting installed apps…'))
            : !list.length
              ? h('div', { style: { padding: '6px 10px', fontSize: 12, color: 'var(--muted-foreground)' } }, uiText('当前窗口不支持本地打开', 'Local open unavailable'))
              : [
                  ...editors.map(renderAppBtn),
                  editors.length > 0 && others.length > 0 && h('div', { key: 'sep', style: { height: 1, margin: '4px 6px', background: 'var(--border)' } }),
                  ...others.map(renderAppBtn)
                ]));
    }
    function showFileContextMenu({ x, y, uri, isDirectory = false, source }) {
      closeFileContextMenu();
      const host = document.createElement('div');
      host.dataset.agyPowertoolsRoot = 'file-menu';
      document.body.appendChild(host);
      const root = ReactDOM.createRoot(host);
      const menuController = new AbortController();
      let closed = false;
      const cleanup = () => {
        if (closed) return;
        closed = true;
        menuController.abort();
        if (activeFileMenuCleanup === cleanup) activeFileMenuCleanup = null;
        setTimeout(() => { root.unmount(); host.remove(); }, 0);
      };
      activeFileMenuCleanup = cleanup;
      document.addEventListener('keydown', e => { if (e.key === 'Escape') cleanup(); }, { capture: true, signal: menuController.signal });
      document.addEventListener('scroll', e => { if (!e.target?.closest?.('[data-testid="agy-file-context-menu"],[data-testid="agy-file-open-with-submenu"]')) cleanup(); }, { capture: true, signal: menuController.signal });
      window.addEventListener('resize', cleanup, { signal: menuController.signal });
      window.addEventListener('blur', cleanup, { signal: menuController.signal });
      const menu = h(FileContextMenu, { x, y, uri, isDirectory, source, onClose: cleanup });
      const sourceEl = source || document.querySelector('[data-testid="conversation-view"],a[href="/customizations"]') || document.body.firstElementChild;
      const tree = sourceEl ? adapter.wrap(menu, sourceEl) : menu;
      root.render(Boundary ? h(Boundary, null, tree) : tree);
    }
    const detectImageMime = (bytes, fallback = 'image/png') => {
      if (bytes && bytes.length >= 12) {
        if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png';
        if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg';
        if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return 'image/gif';
        if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
      }
      return /^image\/[a-z0-9.+-]+$/i.test(String(fallback || '')) ? String(fallback).toLowerCase() : 'image/png';
    };
    const imageExtForMime = mime => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' })[mime] || 'png';
    const bytesToBase64 = bytes => {
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      return btoa(binary);
    };
    const imageFilename = (img, mime) => {
      const ext = imageExtForMime(mime);
      const src = String(img?.currentSrc || img?.getAttribute?.('src') || img?.src || '');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        try {
          const base = decodeURIComponent(new URL(src, location?.href || 'http://127.0.0.1').pathname.split('/').pop() || '').replace(/[\\/:*?"<>|]+/g, '').trim();
          if (base && /\.[a-z0-9]{2,5}$/i.test(base)) return base;
        } catch {}
      }
      const alt = String(img?.alt || '').trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').slice(0, 48);
      if (alt && !/^user-uploaded-media/i.test(alt)) return /\.[a-z0-9]{2,5}$/i.test(alt) ? alt : `${alt}.${ext}`;
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      return `image-${stamp}.${ext}`;
    };
    const renderImgToCanvasBlob = (img, mime = 'image/png') => new Promise((resolve, reject) => {
      try {
        const w = img?.naturalWidth || img?.width || 0;
        const h = img?.naturalHeight || img?.height || 0;
        if (!w || !h) { reject(new Error(uiText('图片尚未加载完成', 'Image not loaded'))); return; }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx2d = canvas.getContext('2d');
        if (!ctx2d) { reject(new Error(uiText('无法读取图像数据', 'Canvas unavailable'))); return; }
        ctx2d.drawImage(img, 0, 0, w, h);
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error(uiText('图像导出失败', 'Failed to export image'))), mime);
      } catch (err) { reject(err); }
    });
    const extractImagePayload = async img => {
      const src = String(img?.currentSrc || img?.getAttribute?.('src') || img?.src || '').trim();
      if (!src) throw new Error(uiText('未找到图片来源', 'Image source unavailable'));
      const dataMatch = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/i.exec(src);
      if (dataMatch) {
        const declared = dataMatch[1] || 'image/png';
        let bytes;
        if (dataMatch[2]) {
          const raw = atob(dataMatch[3].replace(/\s+/g, ''));
          bytes = new Uint8Array(raw.length);
          for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        } else {
          const decoded = decodeURIComponent(dataMatch[3]);
          bytes = new TextEncoder().encode(decoded);
        }
        const mimeType = detectImageMime(bytes, declared);
        const blob = typeof Blob === 'function' ? new Blob([bytes], { type: mimeType }) : null;
        return { bytes, blob, mimeType, base64: bytesToBase64(bytes), name: imageFilename(img, mimeType) };
      }
      try {
        const resp = await fetch(src);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const buf = await resp.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const mimeType = detectImageMime(bytes, resp.headers?.get?.('content-type')?.split(';')[0] || 'image/png');
        const blob = typeof Blob === 'function' ? new Blob([bytes], { type: mimeType }) : null;
        return { bytes, blob, mimeType, base64: bytesToBase64(bytes), name: imageFilename(img, mimeType) };
      } catch {
        const blob = await renderImgToCanvasBlob(img, 'image/png');
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return { bytes, blob, mimeType: 'image/png', base64: bytesToBase64(bytes), name: imageFilename(img, 'image/png') };
      }
    };
    const ensurePngBlob = async (payload, img) => {
      if (payload.mimeType === 'image/png' && payload.blob) return payload.blob;
      if (typeof createImageBitmap === 'function' && payload.blob) {
        try {
          const bmp = await createImageBitmap(payload.blob);
          const canvas = document.createElement('canvas');
          canvas.width = bmp.width;
          canvas.height = bmp.height;
          canvas.getContext('2d').drawImage(bmp, 0, 0);
          bmp.close?.();
          return await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG encode failed')), 'image/png'));
        } catch {}
      }
      return renderImgToCanvasBlob(img, 'image/png');
    };
    const findChatMediaImage = target => {
      if (!target || typeof target.closest !== 'function') return null;
      const step = target.closest('[data-testid="user-input-step"],[data-testid="agent-response"]');
      if (!step) return null;
      if (target.closest('[data-uri^="file://"],a[href^="file://"]')) return null;
      let img = target.closest('img');
      if (!img) {
        const mediaBtn = target.closest('[data-testid="user-message-media-scroll"] button');
        img = mediaBtn?.querySelector?.('img') || null;
      }
      if (!img) return null;
      if (img.closest?.('[data-uri^="file://"],a[href^="file://"]')) return null;
      const src = String(img.currentSrc || img.getAttribute?.('src') || img.src || '').trim();
      if (!src || src.includes('/symbols-icons/')) return null;
      return img;
    };
    function MediaContextMenu({ x, y, img, source, onClose }) {
      const [open, setOpen] = R.useState(false);
      R.useLayoutEffect(() => { setOpen(true); }, []);
      const attachToChat = async () => {
        onClose();
        try {
          const payload = await extractImagePayload(img);
          const file = typeof File === 'function' && payload.blob
            ? new File([payload.blob], payload.name, { type: payload.mimeType })
            : null;
          await adapter.attachFileToComposer?.({
            mode: 'media',
            file,
            base64: payload.base64,
            name: payload.name,
            mimeType: payload.mimeType
          }, source);
        } catch (error) {
          notify?.({ title: t('引用到输入框失败'), message: error?.message || '', tag: 'agy-file-action-error' });
        }
      };
      const copyImage = async () => {
        onClose();
        try {
          const payload = await extractImagePayload(img);
          const pngBlob = await ensurePngBlob(payload, img);
          if (typeof navigator?.clipboard?.write !== 'function' || typeof ClipboardItem !== 'function') {
            throw new Error(uiText('当前环境不支持写入剪贴板图片', 'Clipboard image write unavailable'));
          }
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
          notify?.({ title: t('已复制图片'), message: '', tag: 'agy-file-action-ok' });
        } catch (error) {
          notify?.({ title: t('复制图片失败'), message: error?.message || '', tag: 'agy-file-action-error' });
        }
      };
      const saveImage = async () => {
        onClose();
        try {
          const payload = await extractImagePayload(img);
          const url = payload.blob && typeof URL?.createObjectURL === 'function'
            ? URL.createObjectURL(payload.blob)
            : `data:${payload.mimeType};base64,${payload.base64}`;
          const link = document.createElement('a');
          link.href = url;
          link.download = payload.name;
          link.style.display = 'none';
          document.body.appendChild(link);
          link.click();
          link.remove();
          if (url.startsWith('blob:')) setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1500);
          notify?.({ title: t('已保存图片'), message: payload.name, tag: 'agy-file-action-ok' });
        } catch (error) {
          notify?.({ title: t('保存图片失败'), message: error?.message || '', tag: 'agy-file-action-error' });
        }
      };
      return h(HC, {
        open,
        onOpenChange: next => { if (!next) onClose(); },
        placement: 'bottom-start',
        disableMobileSheet: true
      },
        h(IC, { asChild: true }, h('span', {
          'aria-hidden': true,
          style: { position: 'fixed', left: x, top: y, width: 1, height: 1, pointerEvents: 'none' }
        })),
        h(JC, { className: '!w-52', arrowNavigable: true, 'data-testid': 'agy-media-context-menu', role: 'menu' },
          h(KC, { asChild: true }, h(GC, {
            icon: h(dq, { name: 'attach_file', size: 16, className: 'shrink-0 text-secondary-foreground' }),
            'data-testid': 'agy-media-attach-chat',
            onClick: () => { void attachToChat(); }
          }, t('引用到输入框'))),
          h(KC, { asChild: true }, h(GC, {
            icon: h(dq, { name: 'content_copy', size: 16, className: 'shrink-0 text-secondary-foreground' }),
            'data-testid': 'agy-media-copy-image',
            onClick: () => { void copyImage(); }
          }, t('复制图片'))),
          h(KC, { asChild: true }, h(GC, {
            icon: h(dq, { name: 'download', size: 16, className: 'shrink-0 text-secondary-foreground' }),
            'data-testid': 'agy-media-save-image',
            onClick: () => { void saveImage(); }
          }, t('保存图片')))));
    }
    function showMediaContextMenu({ x, y, img, source }) {
      closeFileContextMenu();
      const host = document.createElement('div');
      host.dataset.agyPowertoolsRoot = 'file-menu';
      document.body.appendChild(host);
      const root = ReactDOM.createRoot(host);
      const menuController = new AbortController();
      let closed = false;
      const cleanup = () => {
        if (closed) return;
        closed = true;
        menuController.abort();
        if (activeFileMenuCleanup === cleanup) activeFileMenuCleanup = null;
        setTimeout(() => { root.unmount(); host.remove(); }, 0);
      };
      activeFileMenuCleanup = cleanup;
      document.addEventListener('keydown', e => { if (e.key === 'Escape') cleanup(); }, { capture: true, signal: menuController.signal });
      document.addEventListener('scroll', e => { if (!e.target?.closest?.('[data-testid="agy-media-context-menu"]')) cleanup(); }, { capture: true, signal: menuController.signal });
      window.addEventListener('resize', cleanup, { signal: menuController.signal });
      window.addEventListener('blur', cleanup, { signal: menuController.signal });
      const menu = h(MediaContextMenu, { x, y, img, source, onClose: cleanup });
      const sourceEl = source || document.querySelector('[data-testid="conversation-view"],a[href="/customizations"]') || document.body.firstElementChild;
      const tree = sourceEl ? adapter.wrap(menu, sourceEl) : menu;
      root.render(Boundary ? h(Boundary, null, tree) : tree);
    }
    function NativeSearchEnhancer({ input }) {
      const [query, setQuery] = R.useState(() => String(input?.value || ''));
      const [scope, setScope] = R.useState('all');
      const [results, setResults] = R.useState([]);
      const [scanned, setScanned] = R.useState(0);
      const [searching, setSearching] = R.useState(false);
      const [err, setErr] = R.useState('');
      const [copiedKey, setCopiedKey] = R.useState('');
      const seqRef = R.useRef(0);
      R.useEffect(() => {
        if (!input) return;
        const sync = () => { const v = String(input.value || ''); setQuery(prev => prev === v ? prev : v); };
        sync();
        input.addEventListener?.('input', sync);
        const poll = setInterval(sync, 120);
        return () => { input.removeEventListener?.('input', sync); clearInterval(poll); };
      }, [input]);
      const qTrim = query.trim();
      const ready = Boolean(qTrim && (/[^\x00-\x7f]/.test(qTrim) || qTrim.length >= 2));
      R.useEffect(() => {
        if (!ready) {
          seqRef.current++;
          setResults([]); setScanned(0); setSearching(false); setErr('');
          return;
        }
        const seq = ++seqRef.current;
        setSearching(true);
        const timer = setTimeout(async () => {
          try {
            const dir = adapter.conversationDirectory?.() || { byId: {}, subagentIds: [] };
            const excludeIds = (dir.subagentIds || []).slice(0, 500);
            const res = await request('sessions.search', { query: qTrim, scope, excludeIds, maxResults: 24 });
            if (seq !== seqRef.current) return;
            setResults(Array.isArray(res?.results) ? res.results : []);
            setScanned(Number(res?.scannedConversations || 0));
            setErr('');
          } catch (e) {
            if (seq === seqRef.current) setErr(e?.message || uiText('检索失败', 'Search failed'));
          } finally {
            if (seq === seqRef.current) setSearching(false);
          }
        }, 160);
        return () => clearTimeout(timer);
      }, [qTrim, scope, ready]);
      if (!ready) return null;
      const dir = adapter.conversationDirectory?.() || { byId: {} };
      const kindLabel = k => k === 'prompt' ? uiText('提问', 'Prompt')
        : k === 'response' ? uiText('回复', 'Reply')
        : k === 'code' ? uiText('代码', 'Code')
        : k === 'command' ? uiText('命令', 'Cmd')
        : uiText('输出', 'Output');
      const renderSnippet = hit => {
        const s = String(hit.snippet || '');
        const idx = Number(hit.matchIndex), len = Number(hit.matchLength);
        if (!Number.isInteger(idx) || idx < 0 || !Number.isInteger(len) || len <= 0 || idx + len > s.length) return s;
        return h(R.Fragment, null, s.slice(0, idx), h('mark', { style: { background: 'color-mix(in srgb,var(--warning) 34%,transparent)', color: 'var(--foreground)', borderRadius: 3, padding: '0 2px', fontWeight: 'var(--agy-fw-semibold,600)' } }, s.slice(idx, idx + len)), s.slice(idx + len));
      };
      const closeModal = () => {
        try {
          const closer = adapter.providers?.(input)?.find(p => typeof p.value?.events?.selectOrClose === 'function')?.value?.events?.selectOrClose;
          if (typeof closer === 'function') { closer(); return; }
        } catch {}
        try { input?.dispatchEvent?.(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); } catch {}
      };
      const scopeItems = [['all', uiText('全部', 'All')], ['text', uiText('正文', 'Text')], ['code', uiText('代码与命令', 'Code')]];
      return h('div', {
        'data-testid': 'agy-native-search-panel',
        onMouseDown: e => { e.stopPropagation(); },
        style: { borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', background: 'transparent', borderBottomLeftRadius: 11, borderBottomRightRadius: 11, overflow: 'hidden' }
      },
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 12px 5px', fontSize: 12, color: 'var(--muted-foreground)' } },
          h('div', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 } },
            h('span', { style: { fontWeight: 'var(--agy-fw-medium,500)' } }, uiText('对话内容匹配', 'Message & code matches')),
            searching
              ? h(dq, { name: 'progress_activity', size: 13, className: 'animate-spin shrink-0 text-muted-foreground', 'data-testid': 'agy-native-search-spinner' })
              : h('span', {
                  'data-testid': 'agy-native-search-count',
                  style: {
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    minWidth: 18, height: 17, padding: '0 5px', borderRadius: 9999,
                    background: 'color-mix(in srgb,var(--foreground) 7%,transparent)',
                    color: 'var(--muted-foreground)', fontSize: 10.5, fontWeight: 'var(--agy-fw-medium,500)',
                    fontVariantNumeric: 'tabular-nums', lineHeight: 1
                  }
                }, String(results.length))),
          h('div', { style: { display: 'inline-flex', alignItems: 'center', gap: 3 } },
            ...scopeItems.map(([key, label]) => h('button', {
              key, type: 'button',
              'data-testid': `agy-native-search-scope-${key}`,
              onClick: e => { e.preventDefault(); e.stopPropagation(); setScope(key); },
              style: {
                height: 21, padding: '0 8px', borderRadius: 6, border: '1px solid ' + (scope === key ? 'color-mix(in srgb,var(--primary) 40%,var(--border))' : 'transparent'),
                background: scope === key ? 'color-mix(in srgb,var(--primary) 12%,transparent)' : 'transparent',
                color: scope === key ? 'var(--foreground)' : 'var(--muted-foreground)',
                font: 'inherit', fontSize: 11, fontWeight: scope === key ? 'var(--agy-fw-medium,500)' : 'var(--agy-fw-normal,400)', cursor: 'pointer'
              }
            }, label)))),
        err
          ? h('div', { style: { padding: '6px 12px 10px', fontSize: 12, color: 'var(--error)' } }, err)
          : !searching && !results.length
            ? h('div', { 'data-testid': 'agy-native-search-empty', style: { padding: '8px 12px 11px', fontSize: 12, color: 'var(--muted-foreground)' } }, uiText(`已扫描 ${scanned} 个会话，正文与代码中无匹配`, `No body/code matches across ${scanned} chats`))
            : h('div', { 'data-testid': 'agy-native-search-results', style: { maxHeight: 220, overflowY: 'auto', padding: '2px 6px 7px', display: 'flex', flexDirection: 'column', gap: 2 } },
                ...results.map((hit, idx) => {
                  const meta = dir.byId?.[hit.conversationId];
                  const title = meta?.title || hit.fallbackTitle || hit.conversationId;
                  const proj = meta?.projectName || '';
                  const key = `${hit.conversationId}:${hit.stepIndex}:${idx}`;
                  const mono = hit.kind === 'code' || hit.kind === 'command' || hit.kind === 'output';
                  return h('div', {
                    key, role: 'button', tabIndex: 0,
                    'data-testid': 'agy-native-search-hit',
                    'data-conversation-id': hit.conversationId,
                    style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, padding: '6px 8px', borderRadius: 8, cursor: 'pointer', transition: 'background 100ms ease' },
                    onMouseEnter: e => { e.currentTarget.style.background = 'var(--secondary)'; },
                    onMouseLeave: e => { e.currentTarget.style.background = 'transparent'; },
                    onClick: e => {
                      e.preventDefault(); e.stopPropagation();
                      closeModal();
                      jumpToSearchHit({ ...hit, projectId: meta?.projectId || '' });
                    }
                  },
                    h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 } },
                      h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, fontSize: 12 } },
                        proj && h('span', { style: { padding: '0 5px', height: 17, lineHeight: '17px', borderRadius: 4, fontSize: 10.5, background: 'var(--secondary)', color: 'var(--secondary-foreground)', flexShrink: 0 } }, proj),
                        h('span', { style: { fontWeight: 'var(--agy-fw-medium,500)', color: 'var(--foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, 'data-pt-tip': title }, title),
                        h('span', { style: { padding: '0 5px', height: 17, lineHeight: '17px', borderRadius: 4, fontSize: 10.5, flexShrink: 0, background: mono ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'var(--secondary)', color: mono ? 'var(--primary)' : 'var(--muted-foreground)' } }, `#${hit.turnNumber} ${kindLabel(hit.kind)}`)),
                      h('div', {
                        style: mono
                          ? { fontFamily: 'var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace)', fontSize: 11.5, lineHeight: 1.4, padding: '4px 7px', borderRadius: 6, background: 'color-mix(in srgb,var(--secondary) 65%,transparent)', color: 'var(--foreground)', wordBreak: 'break-word', overflowWrap: 'anywhere' }
                          : { fontSize: 12, lineHeight: 1.45, color: 'var(--muted-foreground)', wordBreak: 'break-word', overflowWrap: 'anywhere' }
                      }, renderSnippet(hit))),
                    hit.copyText && h('button', {
                      type: 'button',
                      'data-testid': 'agy-native-search-copy',
                      style: { flexShrink: 0, height: 22, padding: '0 7px', borderRadius: 5, border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--secondary-foreground)', font: 'inherit', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap' },
                      onClick: async e => {
                        e.preventDefault(); e.stopPropagation();
                        try {
                          await navigator.clipboard.writeText(hit.copyText);
                          setCopiedKey(key);
                          setTimeout(() => setCopiedKey(cur => cur === key ? '' : cur), 1500);
                        } catch {}
                      }
                    }, copiedKey === key ? t('已复制') : (hit.kind === 'command' ? uiText('复制命令', 'Copy') : uiText('复制代码', 'Copy'))));
                })));
    }
    document.addEventListener('contextmenu', event => {
      if(!options.enabled)return;
      const row = event.target.closest?.('.agy-sidebar-row');
      const link = row?.querySelector('a[href^="/c/"]');
      const button = row?.querySelector('button[aria-label="More options"]');
      if (link && button) {
        event.preventDefault(); event.stopPropagation();
        if (button.getAttribute('aria-expanded') !== 'true') button.click();
        return;
      }
      if (!options.fileContextMenu) return;
      const fileTarget = event.target.closest?.('[data-testid="agent-response"] [data-uri^="file://"], [data-testid="agent-response"] a[href^="file://"], [data-testid="user-input-step"] [data-uri^="file://"], [data-testid="user-input-step"] a[href^="file://"]');
      const fileUri = fileTarget?.getAttribute('data-uri') || fileTarget?.getAttribute('href') || '';
      if (fileUri.startsWith('file://')) {
        event.preventDefault(); event.stopPropagation();
        showFileContextMenu({ x: event.clientX, y: event.clientY, uri: fileUri, source: fileTarget });
        return;
      }
      const mediaImg = findChatMediaImage(event.target);
      if (mediaImg) {
        event.preventDefault(); event.stopPropagation();
        showMediaContextMenu({ x: event.clientX, y: event.clientY, img: mediaImg, source: mediaImg });
        return;
      }
      const treeEntry = adapter.fileTreeEntry?.(event.target);
      if (treeEntry?.uri) {
        event.preventDefault(); event.stopPropagation();
        showFileContextMenu({ x: event.clientX, y: event.clientY, uri: treeEntry.uri, isDirectory: treeEntry.isDirectory, source: event.target });
      }
    }, { capture: true, signal: signalController.signal });

    // Issue #50: intercept response toolbar Copy button to copy only the final answer (filtering stage updates & tool summaries)
    let pendingFinalCopy = null;
    const clipObj = typeof globalThis.navigator === 'object' ? globalThis.navigator?.clipboard : null;
    const hadOwnWriteText = Boolean(clipObj && Object.prototype.hasOwnProperty.call(clipObj, 'writeText'));
    const origClipboardWriteText = typeof clipObj?.writeText === 'function' ? clipObj.writeText : null;
    let wrappedClipboardWriteText = null;
    if (origClipboardWriteText && clipObj) {
      wrappedClipboardWriteText = function writeText(value) {
        if (pendingFinalCopy && Date.now() <= pendingFinalCopy.until) {
          const override = pendingFinalCopy.text;
          pendingFinalCopy = null;
          return origClipboardWriteText.call(this, override);
        }
        pendingFinalCopy = null;
        return origClipboardWriteText.call(this, value);
      };
      try { clipObj.writeText = wrappedClipboardWriteText; } catch {}
    }
    document.addEventListener('click', event => {
      if (!options.enabled) return;
      if (options.officePreview === true && !isOfficeSshWindow() && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        if (!event.target?.closest?.('[data-testid="agy-file-context-menu"],[data-testid="agy-file-open-with-submenu"],[data-agy-office-preview],[data-agy-powertools-root],[data-agy-ext-root]')) {
          const fileLink = event.target?.closest?.('[data-testid="agent-response"] [data-uri^="file://"], [data-testid="agent-response"] a[href^="file://"], [data-testid="user-input-step"] [data-uri^="file://"], [data-testid="user-input-step"] a[href^="file://"]');
          const linkUri = fileLink?.getAttribute?.('data-uri') || fileLink?.getAttribute?.('href') || '';
          if (isOfficeFileUri(linkUri)) {
            scheduleOfficePreviewSync(60);
            return;
          }
          const treeEntry = adapter.fileTreeEntry?.(event.target);
          if (treeEntry?.uri && !treeEntry.isDirectory && isOfficeFileUri(treeEntry.uri)) {
            scheduleOfficePreviewSync(60);
          } else {
            const tabBtn = event.target?.closest?.('button[data-tab-id], [role="tab"]');
            if (tabBtn && (globalThis.__agyOfficePreview || isOfficeTabId(tabBtn.getAttribute?.('data-tab-id')) || OFFICE_EXT_RE.test(String(tabBtn.textContent || '').trim()))) {
              scheduleOfficePreviewSync(40);
            }
          }
        }
      }
      const copyBtn = event.target?.closest?.('[data-testid="cascade-system-message-toolbar"] button[aria-label="Copy"], [data-testid="cascade-system-message-toolbar"] button[aria-label="复制"]');
      if (!copyBtn) return;
      const extracted = adapter.finalResponseText?.(copyBtn);
      if (extracted?.finalText) {
        pendingFinalCopy = { text: extracted.finalText, until: Date.now() + 250 };
      }
    }, { capture: true, signal: signalController.signal });

    let activeRunningId = '', titleSyncing = false;
    const stripTitleBadge = value => String(value || '').replace(/^\(\d+\)\s+/, '');
    function syncTaskbarBadge(execution = null) {
      if (disposed) return;
      const id = currentId();
      const focused = isWindowFocused();
      const prevUnfocusedSize = unfocusedFinishedIds.size;
      if (focused && id) unfocusedFinishedIds.delete(id);
      const exec = execution || (id ? adapter.executionState?.(id) : null);
      if (exec?.conversationId === id) {
        if (isExecActive(exec)) activeRunningId = id;
        else if (exec.status === 1 && activeRunningId === id) {
          activeRunningId = '';
          if (!focused) unfocusedFinishedIds.add(id);
        }
      }
      if (unfocusedFinishedIds.size !== prevUnfocusedSize) sidebarMonitor?.sync?.();
      const badgeActive = options.enabled && options.taskbarBadge;
      const count = badgeActive
        ? (typeof adapter.unreadCount === 'function'
            ? (adapter.unreadCount(id, focused, unfocusedFinishedIds) || 0)
            : unfocusedFinishedIds.size)
        : 0;
      if (typeof document.title === 'string' && document.title) {
        const clean = stripTitleBadge(document.title);
        const nextTitle = count > 0 ? `(${count}) ${clean}` : clean;
        if (document.title !== nextTitle) {
          titleSyncing = true;
          try { document.title = nextTitle; } finally { titleSyncing = false; }
        }
      }
    }
    const titleElement = document.querySelector?.('title');
    const titleObserver = titleElement ? new MutationObserver(() => { if (!titleSyncing) syncTaskbarBadge(); }) : null;
    if (titleObserver && titleElement) titleObserver.observe(titleElement, { childList: true, characterData: true, subtree: true });
    const focusTarget = typeof window !== 'undefined' ? window : globalThis;
    if (typeof focusTarget?.addEventListener === 'function') {
      focusTarget.addEventListener('focus', () => { const id = currentId(); if (id) unfocusedFinishedIds.delete(id); syncTaskbarBadge(); sidebarMonitor?.sync?.(); }, { signal: signalController.signal });
      focusTarget.addEventListener('blur', () => { syncTaskbarBadge(); sidebarMonitor?.sync?.(); }, { signal: signalController.signal });
    }
    document.addEventListener('visibilitychange', () => { syncTaskbarBadge(); sidebarMonitor?.sync?.(); }, { signal: signalController.signal });

    let refreshQueued = false, lastRunningConvId = '', lastStateFetchedAt = 0;
    const stateValueSig = r => {
      if (!r || typeof r !== 'object') return '';
      const cw = r.contextWindow || {}, tel = r.telemetry || {}, prog = r.progress || {};
      const turns = Array.isArray(r.turns) ? r.turns : [];
      const lastReq = Array.isArray(r.requests) ? r.requests.at(-1) : null;
      const tasks = Array.isArray(prog.tasks) ? prog.tasks : [];
      const tasksSig = tasks.map(t => `${t?.status || ''}:${t?.title || t?.text || ''}`).join(',');
      return [
        r.conversationId || '', r.modelName || '', r.costUsd ?? '',
        cw.usedTokens ?? '', cw.maxTokens ?? '', cw.usedPercent ?? '',
        cw.compactedPending ? 1 : 0, cw.compactions || 0,
        cw.inputTokens ?? '', cw.cacheReadTokens ?? '',
        tel.turnCount ?? '', tel.stepCount ?? '', tel.totalTokens ?? '',
        tel.requestCount ?? '', tel.errorCount ?? '', tel.toolCount ?? '',
        tel.tps ?? '', tel.peakTps ?? '', tel.latestTps ?? '', tel.cacheHitPercent ?? '',
        tel.avgTtftMs ?? '', tel.p50TtftMs ?? '', tel.p90TtftMs ?? '', tel.lastTtftMs ?? '',
        prog.status || '', prog.phase || '', prog.phaseDetail || '', prog.phaseElapsedMs ?? '',
        prog.retryCount ?? '', prog.activeSubagentCount ?? '', prog.toolCount ?? '',
        Array.isArray(prog.recentActivity) ? prog.recentActivity.length : 0,
        tasks.length, tasksSig,
        turns.length,
        turns.map(turnValueSig).join('|'),
        lastReq?.id || '', lastReq?.timestampMs || '',
        lastReq?.cacheHitPercent ?? '', lastReq?.inputTokens ?? '', lastReq?.cacheReadTokens ?? '',
        Array.isArray(r.requests) ? r.requests.length : 0,
        Array.isArray(r.errors) ? r.errors.length : 0
      ].join('|');
    };
    async function refresh(fromInterval = false) {
      if (disposed) return;
      if (busy) { if (!fromInterval) refreshQueued = true; return; }
      busy = true;
      const id = currentId();
      try {
        if (!settingsLoaded) { await acceptSettings(await request('settings.get')); applyOptions(); settingsLoaded = true; mount(); syncTaskbarBadge(); emit(); }
        if(!options.enabled){ syncTaskbarBadge(); return; }
        const switchedId = id !== lastId;
        if (switchedId) {
          state = id ? (stateCache.get(id) || null) : null;
          lastId = id;
          lastStateFetchedAt = 0;
          if (id && isWindowFocused()) unfocusedFinishedIds.delete(id);
          mount();
          emit();
        }
        if (options.multiAccount && !accountsState && !loadingAccounts) void loadAccounts().catch(() => {});
        if (Date.now() - lastDraftRestoreAt >= 2500) {
          lastDraftRestoreAt = Date.now();
          restorePendingComposerDrafts();
        }
        if (!proxyStatus && !loadingProxyStatus) void loadProxyStatus().catch(() => {});
        const execution = id ? adapter.executionState?.(id) : null;
        const isNowRunning = Boolean(id && execution?.conversationId === id && isExecActive(execution));
        const wasRunning = Boolean(lastRunningConvId && lastRunningConvId === id);
        const turnJustFinished = Boolean(wasRunning && execution?.conversationId === id && !isNowRunning);
        if (isNowRunning) lastRunningConvId = id;
        else if (wasRunning) lastRunningConvId = '';
        // Issue #70 safety net: if the conversation enters running state while an unsubmitted inline edit is still mounted
        // (for example, started from another window), move the composer home and restore the pre-edit draft and attachments.
        if (isNowRunning && !wasRunning && adapter.pendingEdit && adapter.pendingEdit.cascadeId === id && !adapter.pendingEdit.submitting) {
          adapter.cancelEdit?.({ restoreDraft: true });
        }
        if (isNowRunning !== wasRunning) emit();
        const nowMs = Date.now();
        const canRetryFail = !lastAccountFailAt || nowMs - lastAccountFailAt > ACCOUNT_FAIL_BACKOFF_MS;
        const autoSwitchReady = options.multiAccount && options.autoSwitchAccount &&
          !switchingInProgress && !accountsState?.switchPending && (!isRemoteSshWindow() || accountsState?.sshManaged === true) &&
          (turnJustFinished || deferredAutoSwitchGroup) && !isTurnRunning();
        const deferredAllowed = isDeferredAutoSwitchAllowed(deferredAutoSwitchGroup);
        const deferredReady = Boolean(deferredAutoSwitchGroup && deferredAllowed && autoSwitchReady && nowMs >= deferredAutoSwitchRetryAt);
        const shouldVerifyAutoSwitch = canRetryFail && autoSwitchReady && (turnJustFinished || deferredReady) &&
          nowMs - lastAutoSwitchForceAt >= AUTO_SWITCH_FORCE_COOLDOWN_MS &&
          (deferredReady || filterAutoSwitchGroups(serializeQuotaGroups(account?.groups)).some(g => g.buckets.some(b => b.remainingFraction != null && b.remainingFraction <= 0.05)));
        if (accountsState?.switchPending) {
          void checkPendingAccountSwitch();
        } else if (shouldVerifyAutoSwitch) {
          const preferredAutoSwitchGroup = deferredReady && deferredAutoSwitchGroup !== 'pending' ? deferredAutoSwitchGroup : '';
          void refreshAccount(true, { forceSource: 'auto-switch', preferredAutoSwitchGroup }).catch(() => {});
        } else if (needsBackgroundQuotaSync() && canRetryFail &&
          nowMs - lastAccountAt >= (turnJustFinished ? TURN_FINISH_PASSIVE_MIN_GAP_MS : ACCOUNT_POLL_MS)) {
          void refreshAccount(false).catch(() => {});
        }
        if (deferredReady) {
          const pendingGroup = deferredAutoSwitchGroup === 'pending' ? '' : deferredAutoSwitchGroup;
          const pendingSnooze = deferredAutoSwitchSnoozeKey;
          deferredAutoSwitchGroup = '';
          deferredAutoSwitchSnoozeKey = '';
          deferredAutoSwitchRetryAt = 0;
          if (!shouldVerifyAutoSwitch) void maybeAutoSwitch(pendingGroup, pendingSnooze);
        } else if (deferredAutoSwitchGroup && !deferredAllowed && autoSwitchReady) {
          deferredAutoSwitchGroup = '';
          deferredAutoSwitchSnoozeKey = '';
          deferredAutoSwitchRetryAt = 0;
        }
        if (options.enabled && options.autoInstallUpdates && hasPendingUpdate() && !isTurnRunning()) {
          void maybeAutoInstallUpdate();
        }
        syncUpdateBanner();
        syncTaskbarBadge(execution);
        sidebarMonitor?.sync?.();
        syncBetaAi();
        if (fromInterval && !switchedId && !isNowRunning && !wasRunning && !turnJustFinished && id && state?.conversationId === id && lastStateFetchedAt > 0 && nowMs - lastStateFetchedAt < 6000) {
          return;
        }
        syncSubagents(id);
        const extraIds = [...new Set(
          [...document.querySelectorAll('[data-testid="model-selector-trigger"]')]
            .map(el => {
              const card = el.closest('.surface-composer-card');
              return card ? composerConversationId(el, card) : '';
            })
            .filter(cid => cid && cid !== id)
        )].slice(0, 4);
        if (!id && !extraIds.length) return;
        const mainKnownRev = (state?.conversationId === id ? state?.stateRev : stateCache.get(id)?.stateRev) || 0;
        const settingsRevBeforeFetch = settingsRevision;
        const cssActiveSeqBeforeFetch = hostCustomCssActiveSeq;
        const cssThemeSeqBeforeFetch = hostCustomCssThemeSeq;
        const sshWindowAccount = isRemoteSshWindow() ? String(adapter.capabilities?.()?.email || '').trim().toLowerCase() : '';
        let extStateMeta = null;
        if (options.externalSubagents && !isRemoteSshWindow()) {
          let runningIds = [];
          try {
            const rawRunning = adapter.runningConversationIds?.();
            if (Array.isArray(rawRunning)) runningIds = rawRunning.filter(v => typeof v === 'string' && v.trim()).slice(0, 32);
          } catch {}
          const subParents = {};
          try {
            const subs = Array.isArray(subagentList) && subagentList.length ? subagentList : (id ? adapter.subagents?.(id) : []);
            if (Array.isArray(subs)) {
              for (const s of subs) {
                const sid = typeof s?.id === 'string' ? s.id.trim() : '';
                if (sid && id && sid !== id) subParents[sid] = id;
              }
            }
          } catch {}
          extStateMeta = {
            windowFocused: isWindowFocused(),
            runningConversationIds: runningIds,
            ...(Object.keys(subParents).length ? { subagentParents: subParents } : {})
          };
        }
        const [mainReply, ...extraReplies] = await Promise.all([
          id ? request('state', { conversationId: id, execution, ...(mainKnownRev ? { knownRev: mainKnownRev } : {}), ...(sshWindowAccount ? { accountKey: sshWindowAccount } : {}), ...(extStateMeta || {}) }) : Promise.resolve(null),
          ...extraIds.map(extraId => {
            const extraKnownRev = stateCache.get(extraId)?.stateRev || 0;
            return request('state', { conversationId: extraId, ...(extraKnownRev ? { knownRev: extraKnownRev } : {}), ...(sshWindowAccount ? { accountKey: sshWindowAccount } : {}) }).then(reply => ({ extraId, reply })).catch(() => null);
          })
        ]);
        let updatedAny = false;
        if (mainReply && adoptFxRate(mainReply.fxRate, { rates: mainReply.fxRates }) && activeCurrencyCode() !== 'USD') updatedAny = true;
        for (const item of extraReplies) {
          if (item?.reply && adoptFxRate(item.reply.fxRate, { rates: item.reply.fxRates }) && activeCurrencyCode() !== 'USD') updatedAny = true;
          if (item?.reply && !item.reply.unchanged) {
            const prevExtra = stateCache.get(item.extraId);
            const changed = !prevExtra || stateValueSig(prevExtra) !== stateValueSig(item.reply);
            rememberState(item.extraId, item.reply);
            if (changed) updatedAny = true;
          }
        }
        if (id && mainReply && !mainReply.unchanged) {
          const prevMain = (state?.conversationId === id ? state : null) || stateCache.get(id);
          const mainChanged = !prevMain || stateValueSig(prevMain) !== stateValueSig(mainReply);
          let settingsChanged = false;
          if (mainReply.settings && typeof mainReply.settings === 'object' && settingsRevision === settingsRevBeforeFetch) {
            const merged = { ...defaults, ...mainReply.settings };
            for (const k of Object.keys(merged)) {
              if (options[k] !== merged[k]) { settingsChanged = true; break; }
            }
            const needsPack = !['en', 'zh-CN', 'zh-TW'].includes(merged.language) && globalThis.__agyLocalePack?.lang !== merged.language;
            if (settingsChanged || needsPack) {
              const revBeforeAccept = settingsRevision;
              try {
                await acceptSettings(merged, { cssActiveSeqBefore: cssActiveSeqBeforeFetch, cssThemeSeqBefore: cssThemeSeqBeforeFetch });
              } catch {
                if (settingsRevision === revBeforeAccept + 1) {
                  options = merged;
                  if (hostCustomCssActiveSeq === cssActiveSeqBeforeFetch) hostCustomCssActive = undefined;
                  if (hostCustomCssThemeSeq === cssThemeSeqBeforeFetch) hostCustomCssTheme = undefined;
                }
              }
              applyOptions();
              if (needsPack) settingsChanged = true;
            }
          }
          rememberState(id, mainReply);
          if (id === currentId()) {
            const switchedToMain = state?.conversationId !== mainReply.conversationId;
            const hadState = Boolean(state);
            // Always adopt the latest server snapshot and stateRev so subsequent polls send the updated knownRev;
            // only trigger a UI remount/emit when visible values or settings actually changed.
            state = mainReply;
            lastConversation = mainReply;
            if (switchedToMain || mainChanged || !hadState || settingsChanged) {
              updatedAny = true;
            }
          }
        }
        lastStateFetchedAt = Date.now();
        if (updatedAny) { if (isUserInteracting()) pendingDeferredMount = true; else mount(); syncTaskbarBadge(execution); emit(); }
      } catch { /* Keep the last confirmed data during a transient host reconnect. */ }
      finally {
        busy = false;
        if (refreshQueued && !disposed) { refreshQueued = false; void refresh(); }
      }
    }
    let mountTimer, touchReleaseTimer, scrollReleaseTimer, pendingDeferredMount = false, touchDragging = false, scrollActive = false, imeComposing = false;
    const isUserInteracting = () => touchDragging || scrollActive || imeComposing;
    const scheduleMount = (delay = 80) => {
      if (disposed) return;
      if (isUserInteracting()) { pendingDeferredMount = true; return; }
      if (mountTimer) return;
      mountTimer = setTimeout(() => {
        mountTimer = null;
        if (disposed) return;
        if (isUserInteracting()) { pendingDeferredMount = true; return; }
        pendingDeferredMount = false;
        mount();
      }, delay);
    };
    const flushDeferredMount = () => {
      if (pendingDeferredMount && !isUserInteracting() && !disposed) {
        pendingDeferredMount = false;
        scheduleMount(40);
      }
    };
    if (typeof document.addEventListener === 'function') {
      const passiveOpts = { capture: true, passive: true, signal: signalController.signal };
      const onTouchActive = () => {
        touchDragging = true;
        clearTimeout(touchReleaseTimer);
        touchReleaseTimer = setTimeout(() => { touchDragging = false; flushDeferredMount(); }, 600);
      };
      const onTouchEnd = () => {
        clearTimeout(touchReleaseTimer);
        touchReleaseTimer = setTimeout(() => { touchDragging = false; flushDeferredMount(); }, 180);
      };
      const onScrollActive = () => {
        scrollActive = true;
        clearTimeout(scrollReleaseTimer);
        scrollReleaseTimer = setTimeout(() => { scrollActive = false; flushDeferredMount(); }, 220);
      };
      document.addEventListener('touchstart', onTouchActive, passiveOpts);
      document.addEventListener('touchmove', onTouchActive, passiveOpts);
      document.addEventListener('touchend', onTouchEnd, passiveOpts);
      document.addEventListener('touchcancel', onTouchEnd, passiveOpts);
      document.addEventListener('wheel', onScrollActive, passiveOpts);
      document.addEventListener('scroll', onScrollActive, passiveOpts);
      document.addEventListener('compositionstart', () => { imeComposing = true; }, passiveOpts);
      document.addEventListener('compositionend', () => { imeComposing = false; flushDeferredMount(); }, passiveOpts);
    }
    const OBSERVER_IGNORE_SELECTOR = '[data-agy-powertools-root],[data-agy-ext-root],[data-agy-beta-root],[data-agy-office-preview],[data-agy-editor-slot],[contenteditable],[data-markdown-root],[data-testid="planner-response-text"],[data-testid="agy-edit-banner"],[data-testid="agy-context-popup"],[data-testid="agy-stats-popup"],[data-testid="agy-composer-quota-popover"],[data-testid="agy-subagent-popover"],[data-testid="agy-external-target-picker"],[data-testid="agy-external-permission-popover"],[data-testid="agy-ext-subagent-switcher-popover"],[data-testid="agy-ext-subagent-ctx-popover"],[data-testid="agy-ext-subagent-speed-popover"],[data-testid="agy-file-context-menu"],[data-testid="agy-media-context-menu"],[data-testid="agy-account-popover"],[data-testid="agy-account-switch-dialog"],[data-testid="agy-add-account-dialog"],[data-testid="agy-multi-account-risk-dialog"],[data-testid="agy-autoswitch-banner"],[data-testid="agy-proxy-prompt-banner"],[data-testid="agy-update-prompt-banner"],[data-testid="agy-sidebar-drop-overlay"],.react-tooltip,.pt-tip-pop';
    const isIgnoredObserverRecord = record => {
      if (record.target?.closest?.(OBSERVER_IGNORE_SELECTOR)) return true;
      if (record.type === 'childList') {
        const nodes = [...(record.addedNodes || []), ...(record.removedNodes || [])];
        if (nodes.length > 0 && nodes.every(n => n?.nodeType === 1 && n.matches?.('[data-agy-ext-root]'))) return true;
      }
      return false;
    };
    const observer = new MutationObserver(records => {
      if (records.every(isIgnoredObserverRecord)) return;
      scheduleMount(80);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const periodicRefresh = () => {
      if (disposed || busy) return;
      if (typeof document?.visibilityState === 'string' && document.visibilityState === 'hidden') return;
      if (isUserInteracting()) return;
      void refresh(true);
    };
    const timer = setInterval(periodicRefresh, 2000);
    updateCheckStartupTimer = setTimeout(() => {
      updateCheckStartupTimer = null;
      if (!disposed && options.enabled && options.autoCheckUpdates) void checkForUpdateNotice({ force: false }).catch(() => {});
    }, 15000);
    updateCheckPeriodicTimer = setInterval(() => {
      if (!disposed && options.enabled && options.autoCheckUpdates) void checkForUpdateNotice({ force: false }).catch(() => {});
    }, 6 * 3600_000);
    globalThis.__agyPowertools = {
      version,
      bundleHash,
      get status() {
        const expectedRings = (options.enabled && options.contextRing)
          ? [...document.querySelectorAll('[data-testid="model-selector-trigger"]')].filter(el => {
              const card = el.closest('.surface-composer-card');
              if (!card) return false;
              const cid = composerConversationId(el, card);
              return Boolean(stateForConversation(cid)?.conversationId);
            }).length
          : 0;
        const actualRings = document.querySelectorAll('[data-testid="agy-context-ring-trigger"]').length;
        const managementExpected=document.querySelector('a[href="/customizations"],[data-testid="sidebar-navigation-items"]');
        const healthy=!disposed&&!renderError&&(!expectedRings||actualRings===expectedRings)&&(!managementExpected||!!document.querySelector('[data-testid="agy-management-trigger"]'));
        return {conversationId:state?.conversationId||'',mounted:[...roots.values()].filter(r=>r.kind==='ring'&&r.mount.isConnected).length,healthy,nativeComponents:true,error:renderError||undefined};
      },
      fork: adapter.fork,
      get settings() { return { ...options }; },
      setAnimationFps(fps) {
        if (options.animationFps === fps) return;
        settingsRevision += 1;
        options = { ...options, animationFps: fps };
        motion?.sync(options.enabled, fps);
        emit();
      },
      get autoAllowLog() { return autoAllowLog.slice(); },
      get fxRate() { return currentFxRate(); },
      get fxRates() { return currentFxRates(); },
      get account() {return account;},
      get accounts() {return accountsState;},
      get proxyStatus() {return proxyStatus;},
      get updateNotice() {return updateNotice;},
      get subagents() { return subagentList.map(meta => ({ ...meta, stats: subagentStats.get(meta.id) || null })); },
      get dashboard(){return dashboard;},
      dispose() {
        disposed = true;
        syncLocalHtmlPreview();
        auxSubagentByConv.clear(); externalWorkersByConv.clear(); lastAuxConvId = ''; auxConvSwitchSeq++; clearActiveAuxState({ unmount: true }); auxPaneWidth = 0; setSwitching(false); pendingSwitchMismatchToast = null; macDirectLauncher = null; loadingMacDirectLauncher = null; windowsDirectLauncher = null; loadingWindowsDirectLauncher = null; beamPreview = false; sidebarBeamPreview = false; lastDocStyleKey = ''; lastOverviewPinKey = ''; lastOverviewPinAt = 0; lastOverviewPinResizeAt = 0; touchDragging = false; scrollActive = false; imeComposing = false; pendingDeferredMount = false; pendingFinalCopy = null; if (wrappedClipboardWriteText && clipObj?.writeText === wrappedClipboardWriteText) { try { if (hadOwnWriteText) clipObj.writeText = origClipboardWriteText; else delete clipObj.writeText; } catch {} } clearResumeEditTimer(); clearOutlineGraceTimer(); clearOverviewPinResizeTimer(); hideProxyBanner(); hideUpdateBanner(); stopUpdateInstallPoll(); clearTimeout(updateCheckStartupTimer); clearInterval(updateCheckPeriodicTimer); cancelAutoSwitch(); titleObserver?.disconnect(); if (typeof document.title === 'string') document.title = stripTitleBadge(document.title); closeFileContextMenu(); autoAllowController?.dispose?.(); conversationCollapseController?.dispose?.(); signalController.abort(); stopOverviewNavigation?.(); stopResolvedNavigation?.(); observer.disconnect(); clearInterval(timer); clearTimeout(mountTimer); clearTimeout(touchReleaseTimer); clearTimeout(scrollReleaseTimer); clearTimeout(subagentBatchTimer); subagentBatchTimer = null; unfocusedFinishedIds.clear(); previewInflight.clear(); stateCache.clear(); subagentStats.clear(); subagentFetchedSig.clear(); subagentList = [];
        if (globalThis[menuName] === extendedMenu) globalThis[menuName] = originalMenu;
        resolveOverviewHost(null);
        for (const entry of roots.values()) { entry.root.unmount(); entry.mount.remove(); } roots.clear();
        motion?.dispose();
        disposeBetaAi(); delete globalThis.__agyBetaAi; disposeOfficePreviewRuntime({ unloadGlobals: true }); sidebarMonitor?.dispose?.(); clearSubagentRowDecorations(); restoreLabels(); localizer?.dispose(); panels?.dispose(); adapter.dispose?.(); densityStyle.remove(); persistentAccentEl?.remove?.(); persistentAccentEl = null; customCssStyle?.remove?.(); customCssStyle = null; if (typeof document.getElementById === 'function') document.getElementById(CUSTOM_CSS_STYLE_ID)?.remove?.(); globalThis.__agyCustomCssAppliedActive = false; globalThis.__agyCustomCssAppliedTheme = 'default'; document.documentElement.removeAttribute('data-agy-sb-style'); document.documentElement.style?.removeProperty?.('--agy-sb-beam-speed'); document.documentElement.removeAttribute('data-agy-custom-weight'); document.documentElement.style?.removeProperty?.('--agy-custom-weight'); document.documentElement.removeAttribute('data-agy-custom-font'); document.documentElement.style?.removeProperty?.('--agy-custom-font'); document.documentElement.removeAttribute('data-agy-compact'); document.documentElement.removeAttribute('data-agy-keep-outline'); document.documentElement.removeAttribute('data-agy-pin-overview'); document.documentElement.removeAttribute('data-agy-account-switcher'); document.documentElement.removeAttribute('data-agy-user-bubble'); document.documentElement.removeAttribute('data-agy-bubble-fg'); document.documentElement.style?.removeProperty?.('--agy-bubble-tint'); document.documentElement.style?.removeProperty?.('--agy-bubble-bg'); document.documentElement.style?.removeProperty?.('--agy-bubble-border'); document.documentElement.style?.removeProperty?.('--agy-bubble-fg'); listeners.clear();
        for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(new Error('已断开')); } pending.clear();
        delete globalThis.__agyPowertools; delete globalThis.__agyPowertoolsReceive; delete globalThis.__agyPowertoolsSetFxRate; delete globalThis.__agyApplyCustomCss;
      }
    };
    try { applyOptions(); } catch {}
    mount(); void refresh();
    setTimeout(restorePendingComposerDrafts, 600);
    setTimeout(restorePendingComposerDrafts, 2200);
  }
})();
