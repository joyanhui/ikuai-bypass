import { bridge, configureBridge, legacyPluginApiBase } from '../lib/bridge.ts';
import type { MountContext } from '../lib/bridge.ts';
import type { RuntimeStatus } from '../lib/bridge.ts';
import { defaultUiConfig, fromBackendMeta, toBackendPayload, yamlDump, yamlDumpValue, yamlParse } from '../lib/config_model.ts';
import type { ConfigFormat, UiConfig } from '../lib/config_model.ts';
import { loadJson, saveJson } from '../lib/storage.ts';
import { getLanguage, initLanguage, setLanguage, setLanguageRoot, t, toggleLanguage } from '../lib/i18n.ts';
import { BRAND } from '../lib/branding.ts';
import { removeYamlSeqItem, updateYamlPaths, upsertYamlSeqItem } from '../lib/yaml_ast.ts';


let rootEl: HTMLElement | null = null;
let hostMode = false;
let standaloneMode = true;
let currentCtx: Partial<MountContext> = {};
let statusTimer: ReturnType<typeof setInterval> | null = null;
let cleanups: Array<() => void> = [];

const byId = (id: string): HTMLElement | null =>
  rootEl?.querySelector<HTMLElement>(`[id="${id}"]`) ?? null;
const qs = <T extends Element = Element>(selector: string): T | null =>
  rootEl?.querySelector<T>(selector) ?? null;
const qsa = <T extends Element = Element>(selector: string): NodeListOf<T> =>
  rootEl?.querySelectorAll<T>(selector) ??
  document.createDocumentFragment().querySelectorAll<T>(selector);

// ============================================
// 全局状态
// ============================================
const state = {
  cfg: defaultUiConfig(),
  rawYaml: '',
  rawLua: '',
  initialRawYaml: '',
  confPath: '',
  configFormat: 'yaml' as ConfigFormat,
  rawFormat: 'yaml' as ConfigFormat,
  selectedModule: 'ispdomain',
  selectedRunMode: 'once' as 'cron' | 'cronAft' | 'once' | 'clean',
  selectedConfigTab: 'visual' as 'visual' | 'raw',
  isRunning: false,
  isCronRunning: false,
  lastRuntimeStatus: null as RuntimeStatus | null,
  unlistenLogs: null as (() => void) | null,
  streamReconnectTimer: null as ReturnType<typeof setTimeout> | null,
  ruleEditor: null as null | {
    listKey: RuleListKey;
    index: number;
  },
  rawEditorTextarea: null as HTMLTextAreaElement | null,
};

const RECONNECT_DELAY = 3000;
const MODAL_IDS = ['remoteConfigModal', 'ruleEditorModal', 'stopCronModal', 'aboutModal', 'proxyModal', 'confirmModal'] as const;

let configMissingDetected = false;
let configMissingPrompted = false;
let remoteInitialUrl = '';

const getErrorMessage = (err: unknown): string => {
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message || err.toString();
  if (err && typeof err === 'object' && 'message' in err) {
    const value = (err as { message?: unknown }).message;
    if (typeof value === 'string') return value;
  }
  return tt('error.unknown');
};

const getRawEditorTextarea = () => {
  if (state.rawEditorTextarea) return state.rawEditorTextarea;
  state.rawEditorTextarea = byId('rawEditorTextarea') as HTMLTextAreaElement | null;
  return state.rawEditorTextarea;
};

const getRawEditorValue = () => {
  const textarea = getRawEditorTextarea();
  if (textarea) return textarea.value;
  return '';
};

const setRawEditorValue = (value: string) => {
  const textarea = getRawEditorTextarea();
  if (textarea) textarea.value = value;
};

const refreshEditorFromRawYaml = () => {
  if (state.selectedConfigTab !== 'raw' || state.rawFormat !== 'yaml') return;
  const current = getRawEditorValue();
  if (current !== state.rawYaml) {
    setRawEditorValue(state.rawYaml);
  }
};

const applyStateFromRawYaml = () => {
  const doc = yamlParse(state.rawYaml);
  const parsed = fromBackendMeta(doc);
  state.cfg = parsed.cfg;
};

let confirmResolver: ((value: boolean) => void) | null = null;

const askConfirm = (title: string, body: string, confirmText: string) =>
  new Promise<boolean>((resolve) => {
    confirmResolver = resolve;
    const titleEl = byId('confirmTitle');
    const bodyEl = byId('confirmBody');
    const okEl = byId('btnConfirmOk');
    if (titleEl) titleEl.textContent = title;
    if (bodyEl) bodyEl.textContent = body;
    if (okEl) okEl.textContent = confirmText;
    openModal('confirmModal');
  });

const settleConfirm = (value: boolean) => {
  closeModal('confirmModal');
  const resolve = confirmResolver;
  confirmResolver = null;
  resolve?.(value);
};

const initConfirmModal = () => {
  byId('btnConfirmOk')?.addEventListener('click', () => settleConfirm(true));
  byId('btnConfirmCancel')?.addEventListener('click', () => settleConfirm(false));
  byId('confirmBackdrop')?.addEventListener('click', () => settleConfirm(false));
};

const updateConfigFileInfo = () => {
  const el = byId('configFileInfo');
  if (el) {
    el.textContent = tt('config.file_format', {
      path: state.confPath || './config.yml',
      format: state.configFormat === 'lua' ? 'Lua' : 'YAML',
    });
  }
};

// ============================================
// Toast 提示系统
// ============================================
let toastTimer: ReturnType<typeof setTimeout> | null = null;
const showToast = (message: string, duration = 2000) => {
  const toast = byId('toast');
  const toastText = byId('toastText');
  if (!toast || !toastText) return;
  
  toastText.textContent = message;
  toast.classList.remove('opacity-0', 'translate-y-4');
  toast.classList.add('opacity-100', 'translate-y-0');
  
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-4');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, duration);
};

const tt = (key: string, vars?: Record<string, string | number>) => t(key, vars);

let savedRawYaml = '';
let configDirty = false;
let saveInFlight = false;
let runActionInFlight = false;
let statusConnected = false;

const renderSaveHint = (kind: 'dirty' | 'saved' | 'saving' | 'failed' | 'clean') => {
  const hint = byId('saveHint');
  if (!hint) return;
  const styles: Record<typeof kind, string> = {
    dirty: 'rounded-full border border-amber-600/50 bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 dark:border-amber-400/60 dark:bg-amber-500/20 dark:text-amber-200',
    saved: 'rounded-full border border-emerald-700/40 bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-900 dark:border-emerald-400/50 dark:bg-emerald-500/20 dark:text-emerald-200',
    saving: 'rounded-full border border-blue-700/40 bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-900 dark:border-blue-400/50 dark:bg-blue-500/20 dark:text-blue-200',
    failed: 'rounded-full border border-red-700/50 bg-red-100 px-3 py-1 text-sm font-semibold text-red-900 dark:border-red-400/60 dark:bg-red-500/20 dark:text-red-200',
    clean: 'text-sm text-gray-700 dark:text-gray-300',
  };
  hint.className = styles[kind];
  hint.textContent =
    kind === 'dirty' ? tt('config.unsaved')
    : kind === 'saved' ? tt('config.saved_hint')
    : kind === 'saving' ? tt('config.saving')
    : kind === 'failed' ? tt('config.save_failed_hint')
    : '';
};

const refreshDirty = () => {
  configDirty = state.rawYaml !== savedRawYaml;
  renderSaveHint(configDirty ? 'dirty' : 'clean');
  return configDirty;
};

const markConfigSaved = () => {
  savedRawYaml = state.rawYaml;
  configDirty = false;
};

const moduleLabel = (code: string) => {
  const key = `module.${code}`;
  const label = tt(key);
  return label === key ? code : label;
};

// ============================================
// GitHub Proxy (ghproxy) 快速选择
// ============================================
const DEFAULT_REMOTE_TEMPLATE_URL =
  'https://raw.githubusercontent.com/joyanhui/ikuai-bypass/refs/heads/main/config.yml';

const COMMON_GITHUB_PROXIES = [
  'https://gh-proxy.com/',
  'https://ghproxy.net/',
  'https://ghproxy.vip/',
  'https://github.akams.cn/',
  'https://gh.llkk.cc/',
  'https://ghproxy.wujiyan.cc/',
] as const;

const REMOTE_GHPROXY_PREFIXES = [
  'https://gh-proxy.com/',
  'https://ghproxy.net/',
  'https://gh.xmly.dev/',
] as const;

const ghProxyPickerRefresh = new Map<string, () => void>();

const normalizeGhProxy = (proxy: string): string => {
  const p = proxy.trim();
  if (!p) return '';
  return p.endsWith('/') ? p : p + '/';
};

const mountGhProxyQuickPick = (inputId: string, containerId: string) => {
  const input = byId(inputId) as HTMLInputElement | null;
  const container = byId(containerId);
  if (!input || !container) return;

  const proxies = [...COMMON_GITHUB_PROXIES];
  const normalize = (v: string) => normalizeGhProxy(v);

  container.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.className = 'flex flex-wrap items-center gap-2';

  const syncActive = () => {
    const current = normalize(input.value);
    wrap.querySelectorAll<HTMLButtonElement>('button[data-proxy]')?.forEach((btn) => {
      const val = normalize(btn.dataset.proxy || '');
      const active = !!val && val === current;
      btn.classList.toggle('bg-primary-100', active);
      btn.classList.toggle('text-primary-700', active);
      btn.classList.toggle('dark:bg-primary-900/30', active);
      btn.classList.toggle('dark:text-primary-300', active);
      btn.classList.toggle('bg-white/70', !active);
      btn.classList.toggle('text-gray-700', !active);
      btn.classList.toggle('dark:bg-gray-800/50', !active);
      btn.classList.toggle('dark:text-gray-300', !active);
    });
  };

  ghProxyPickerRefresh.set(inputId, syncActive);

  const mkTag = (proxy: string) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.proxy = proxy;
    btn.className =
      'rounded-full border border-gray-200 px-3 py-1 text-xs font-medium transition hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800';
    btn.textContent = proxy.replace(/^https?:\/\//, '').replace(/\/$/, '');
    btn.addEventListener('click', () => {
      input.value = proxy;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      syncActive();
    });
    return btn;
  };

  proxies.forEach((p) => {
    wrap.appendChild(mkTag(p));
  });

  const help = document.createElement('button');
  help.type = 'button';
  help.className =
    'ml-1 flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white/70 text-xs font-bold text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50 dark:text-gray-300 dark:hover:bg-gray-800';
  help.textContent = '?';
  help.title = tt('ghproxy.help_title');
  help.addEventListener('click', () => {
    showToast(tt('toast.ghproxy_help'), 3200);
  });
  wrap.appendChild(help);

  const testBtn = document.createElement('button');
  testBtn.type = 'button';
  testBtn.className =
    'flex h-8 items-center justify-center rounded-full border border-gray-200 bg-white/70 px-3 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800/50 dark:text-gray-300 dark:hover:bg-gray-800';
  testBtn.textContent = tt('ghproxy.test');
  testBtn.title = tt('ghproxy.test_title');
  testBtn.addEventListener('click', async () => {
    const proxy = input.value.trim();
    if (!proxy) {
      showToast(tt('toast.ghproxy_need_url'), 2600);
      return;
    }
    const old = testBtn.textContent;
    testBtn.disabled = true;
    testBtn.textContent = tt('common.testing');
    try {
      const r = await bridge.testGithubProxy(proxy);
      if (r.ok) {
        showToast(tt('toast.ghproxy_available'));
      } else {
        showToast(tt('toast.ghproxy_unavailable', { message: r.message || 'unknown error' }), 3600);
      }
    } catch (err) {
      showToast(tt('toast.test_failed', { message: getErrorMessage(err) }), 3600);
    } finally {
      testBtn.disabled = false;
      testBtn.textContent = old || tt('ghproxy.test');
    }
  });
  wrap.appendChild(testBtn);

  container.appendChild(wrap);
  input.addEventListener('input', () => syncActive());
  syncActive();
};

// ============================================
// Modal 系统
// ============================================
const openModal = (modalId: string) => {
  const modal = byId(modalId);
  if (!modal) return;
  modal.classList.remove('hidden');
  // 触发重排以启动动画
  void modal.offsetWidth;
  modal.classList.add('modal-open');
  if (standaloneMode) document.body.style.overflow = 'hidden';
};

const closeModal = (modalId: string) => {
  const modal = byId(modalId);
  if (!modal) return;
  modal.classList.remove('modal-open');
  setTimeout(() => {
    modal.classList.add('hidden');
    const hasOpenModal = MODAL_IDS.some((id) => {
      const el = byId(id);
      return el && !el.classList.contains('hidden');
    });
    if (standaloneMode) document.body.style.overflow = hasOpenModal ? 'hidden' : '';
  }, 300);
};

const initModalEscape = () => {
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    const visible = [...MODAL_IDS].reverse().find((id) => {
      const el = byId(id);
      return el && !el.classList.contains('hidden');
    });
    if (visible === 'confirmModal') {
      settleConfirm(false);
    } else if (visible) {
      closeModal(visible);
    }
  };
  document.addEventListener('keydown', onKeydown);
  cleanups.push(() => document.removeEventListener('keydown', onKeydown));
};

// ============================================
// About Modal + GitHub Release 查询
// ============================================

type GithubRelease = {
  tag_name: string;
  name?: string | null;
  prerelease: boolean;
  draft: boolean;
  html_url: string;
  published_at?: string | null;
  created_at?: string | null;
};

const setTextById = (id: string, text: string) => {
  const el = byId(id);
  if (!el) return;
  el.textContent = text;
};

const setHrefById = (id: string, href: string) => {
  const el = byId(id) as HTMLAnchorElement | null;
  if (!el) return;
  el.href = href;
};

const fmtIsoTime = (iso?: string | null): string => {
  const s = (iso || '').trim();
  if (!s) return '--';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '--';
  try {
    const locale = getLanguage() === 'en' ? 'en-US' : 'zh-CN';
    return d.toLocaleString(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toLocaleString();
  }
};

const renderAboutReleaseRow = (kind: 'stable' | 'pre', rel: GithubRelease | null) => {
  const tagId = kind === 'stable' ? 'aboutStableTag' : 'aboutPreTag';
  const timeId = kind === 'stable' ? 'aboutStableTime' : 'aboutPreTime';
  const linkId = kind === 'stable' ? 'aboutStableLink' : 'aboutPreLink';

  if (!rel) {
    setTextById(tagId, '--');
    setTextById(timeId, '--');
    setHrefById(linkId, 'https://github.com/joyanhui/ikuai-bypass/releases');
    return;
  }

  setTextById(tagId, (rel.tag_name || '').trim() || '--');
  setTextById(timeId, fmtIsoTime(rel.published_at || rel.created_at || null));
  setHrefById(linkId, rel.html_url || 'https://github.com/joyanhui/ikuai-bypass/releases');
};

const setAboutUpdateHint = (text: string) => {
  const el = byId('aboutUpdateHint');
  if (!el) return;
  el.textContent = text;
};

const setAboutDiagHint = (text: string) => {
  const el = byId('aboutDiagHint');
  if (!el) return;
  el.textContent = text;
};


const describeProxyForUpdateHint = (): string => {
  const mode = state.cfg.proxy.mode;
  if (mode === 'system') return tt('proxy.mode_desc.system');
  if (mode === 'custom') {
    const url = (state.cfg.proxy.url || '').trim();
    if (!url) return tt('proxy.mode_desc.manual');
    return tt('proxy.mode_desc.manual_with_url', { url });
  }
  // smart
  const url = (state.cfg.proxy.url || '').trim();
  if (!url) return tt('proxy.mode_desc.smart_system');
  return tt('proxy.mode_desc.smart_manual', { url });
};

const pickLatestRelease = (releases: GithubRelease[], prerelease: boolean): GithubRelease | null => {
  for (const r of releases) {
    if (!r) continue;
    if (r.draft) continue;
    if (!!r.prerelease !== prerelease) continue;
    return r;
  }
  return null;
};

const syncAboutModalInfo = async () => {
  const isTauri = await bridge.isTauriReady();
  setTextById('aboutRuntime', isTauri ? t('about.runtime.tauri') : t('about.runtime.web'));
  setTextById('aboutConfigPath', (state.confPath || './config.yml').trim() || './config.yml');
  setTextById('aboutHttpProxy', describeProxyForUpdateHint());
  const gh = state.cfg.proxy.mode === 'smart' ? state.cfg.githubProxy.trim() : '';
  setTextById('aboutGithubProxy', gh ? gh : '--');
};

const checkUpdatesFromAboutModal = async () => {
  const btn = byId('btnCheckUpdate') as HTMLButtonElement | null;
  if (btn) btn.disabled = true;
  setAboutUpdateHint(t('about.update.hint.fetching'));

  // 清空旧结果，避免用户误判
  // Clear old results to avoid confusion.
  renderAboutReleaseRow('stable', null);
  renderAboutReleaseRow('pre', null);

  try {
    const releases = (await bridge.fetchGithubReleases(state.cfg.proxy)) as unknown as GithubRelease[];
    const stable = pickLatestRelease(releases, false);
    const pre = pickLatestRelease(releases, true);
    renderAboutReleaseRow('stable', stable);
    renderAboutReleaseRow('pre', pre);
    setAboutUpdateHint(t('about.update.hint.ok', { via: describeProxyForUpdateHint() }));
  } catch (err) {
    console.warn('[IKB] GitHub release check failed:', err);
    const base = t('about.update.hint.failed');
    setAboutUpdateHint(`${base}${err ? `: ${getErrorMessage(err)}` : ''}`);
    showToast(base, 3600);
  } finally {
    if (btn) btn.disabled = false;
  }
};

const runDiagnosticsFromAboutModal = async () => {
  const btn = byId('btnRunDiagnostics') as HTMLButtonElement | null;
  const copyBtn = byId('btnCopyDiagnostics') as HTMLButtonElement | null;
  const ta = byId('aboutDiagText') as HTMLTextAreaElement | null;

  if (btn) btn.disabled = true;
  if (copyBtn) copyBtn.disabled = true;
  if (ta) ta.value = '';
  setAboutDiagHint(t('about.diag.hint.fetching'));

  try {
    const r = await bridge.diagnosticsReport();
    const text = (r?.text || '').trim();
    if (ta) ta.value = text || '';
    setAboutDiagHint(t('about.diag.hint.ok'));
    if (copyBtn) copyBtn.disabled = !text;
    if (text) showToast(tt('toast.diag_generated'));
  } catch (err) {
    const base = t('about.diag.hint.failed');
    setAboutDiagHint(`${base}${err ? `: ${getErrorMessage(err)}` : ''}`);
    showToast(base, 3600);
  } finally {
    if (btn) btn.disabled = false;
  }
};

const initAboutModal = () => {
  const open = async () => {
    try {
      await syncAboutModalInfo();
    } catch {
      // ignore
    }

    // 仅在未查询过时显示引导文案；避免覆盖已查询结果。
    // Show idle hint only if no results yet.
    const stableTag = (byId('aboutStableTag')?.textContent || '').trim();
    const preTag = (byId('aboutPreTag')?.textContent || '').trim();
    if ((!stableTag || stableTag === '--') && (!preTag || preTag === '--')) {
      setAboutUpdateHint(t('about.update.hint.idle'));
    }

    const diagText = ((byId('aboutDiagText') as HTMLTextAreaElement | null)?.value || '').trim();
    if (!diagText) {
      setAboutDiagHint(t('about.diag.hint.idle'));
      const copyBtn = byId('btnCopyDiagnostics') as HTMLButtonElement | null;
      if (copyBtn) copyBtn.disabled = true;
    }
    openModal('aboutModal');
  };

  const close = () => closeModal('aboutModal');

  byId('aboutBtn')?.addEventListener('click', () => void open());
  byId('btnCloseAbout')?.addEventListener('click', close);
  byId('btnCloseAboutBottom')?.addEventListener('click', close);
  byId('aboutBackdrop')?.addEventListener('click', close);
  byId('btnCheckUpdate')?.addEventListener('click', () => void checkUpdatesFromAboutModal());
  byId('btnRunDiagnostics')?.addEventListener('click', () => void runDiagnosticsFromAboutModal());
  byId('btnCopyDiagnostics')?.addEventListener('click', async () => {
    const ta = byId('aboutDiagText') as HTMLTextAreaElement | null;
    const text = (ta?.value || '').trim();
    if (!text) {
      showToast(tt('toast.diag_empty'));
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(tt('toast.diag_copied'));
    } catch (err) {
      console.warn('[IKB] Failed to copy diagnostics', err);
      showToast(tt('toast.copy_failed'));
    }
  });
};

const initProxyModal = () => {
  const open = () => {
    // 打开前同步一下显示/禁用状态，避免切换模式后 UI 未刷新。
    // Sync UI state before open.
    try {
      syncProxyModeUi();
    } catch {
      // ignore
    }
    openModal('proxyModal');
  };

  const close = () => closeModal('proxyModal');

  byId('proxyBtn')?.addEventListener('click', open);
  byId('proxyBackdrop')?.addEventListener('click', close);
  byId('btnCloseProxy')?.addEventListener('click', close);
  byId('btnCloseProxyBottom')?.addEventListener('click', close);

  byId('btnSaveProxy')?.addEventListener('click', () => void saveConfig());
};

// ============================================
// 停止定时任务 Modal
// ============================================
const syncStopCronModalFromStatus = (st: RuntimeStatus | null) => {
  const moduleEl = byId('stopCronModule');
  const exprEl = byId('stopCronExpr');
  const nextEl = byId('stopCronNext');
  const hintEl = byId('stopCronHint');

  const safeText = (v: string | null | undefined) => {
    const s = (v || '').trim();
    return s ? s : '--';
  };

  if (moduleEl) moduleEl.textContent = safeText(st?.module);
  if (exprEl) exprEl.textContent = safeText(st?.cron_expr);
  if (nextEl) nextEl.textContent = safeText(st?.next_run_at);

  if (hintEl) {
    if (st?.running) {
      hintEl.textContent =
        tt('cron_stop.hint.running');
    } else {
      hintEl.textContent =
        tt('cron_stop.hint.idle');
    }
  }
};

const openStopCronModal = async () => {
  try {
    const st = await bridge.runtimeStatus();
    state.lastRuntimeStatus = st;
    syncStopCronModalFromStatus(st);
    openModal('stopCronModal');
  } catch (err) {
    showToast(tt('toast.runtime_status_failed', { message: getErrorMessage(err) }), 3200);
  }
};

const initStopCronModal = () => {
  const close = () => closeModal('stopCronModal');

  byId('stopCronBackdrop')?.addEventListener('click', close);
  byId('btnStopCronCancelTop')?.addEventListener('click', close);
  byId('btnStopCronCancel')?.addEventListener('click', close);

  const confirmBtn = byId('btnStopCronConfirm') as HTMLButtonElement | null;
  confirmBtn?.addEventListener('click', async () => {
    if (!confirmBtn) return;
    const old = confirmBtn.textContent;
    confirmBtn.disabled = true;
    confirmBtn.textContent = tt('cron_stop.stopping');
    try {
      await bridge.runtimeCronStop();
      state.isCronRunning = false;
      showToast(t('toast.cron_stopped'));
      close();
      void updateStatus();
    } catch (err) {
      showToast(tt('toast.stop_failed', { message: getErrorMessage(err) }), 3200);
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.textContent = old || tt('cron_stop.confirm');
    }
  });
};

const setRemoteTemplateTip = (message: string | null) => {
  const el = byId('remoteTemplateTip');
  if (!el) return;
  if (!message) {
    el.textContent = '';
    el.classList.add('hidden');
    return;
  }
  el.textContent = message;
  el.classList.remove('hidden');
};

const getRemoteUrlInput = () => {
  return byId('remoteUrl') as HTMLInputElement | null;
};

const syncRemoteResetButton = () => {
  const input = getRemoteUrlInput();
  const btn = byId('btnResetRemote');
  if (!btn || !input) return;
  const changed = input.value.trim() !== remoteInitialUrl.trim();
  btn.classList.toggle('hidden', !changed);
};

const captureRemoteInitialUrl = () => {
  remoteInitialUrl = getRemoteUrlInput()?.value.trim() || '';
  syncRemoteResetButton();
};

const useEmbeddedDefaultConfig = async () => {
  if (!window.confirm(tt(configDirty ? 'confirm.overwrite_dirty' : 'confirm.use_default'))) return;
  const hint = byId('remoteHint');
  const btn = byId('btnUseDefaultConfig') as HTMLButtonElement | null;
  if (btn) { btn.disabled = true; btn.textContent = tt('remote.btn_loading'); }
  if (hint) hint.textContent = tt('remote.hint.loading');
  try {
    const text = await bridge.getEmbeddedDefaultConfig();
    state.rawYaml = text;
    state.rawFormat = 'yaml';
    state.initialRawYaml = text;
    applyStateFromRawYaml();
    bindConfigFields();
    renderCmd();
    refreshEditorFromRawYaml();
    setRemoteTemplateTip(null);
    if (hint) hint.textContent = tt('remote.hint.default_success');
    refreshDirty();
    closeModal('remoteConfigModal');
    showToast(tt('toast.default_config_loaded'), 4200);
  } catch (err) {
    if (hint) hint.textContent = tt('remote.hint.failed', { message: getErrorMessage(err) });
    showToast(tt('toast.load_failed'));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = tt('remote.btn_use_default'); }
  }
};

const applyRemoteGhProxyPrefix = (prefix: string) => {
  const input = byId('remoteUrl') as HTMLInputElement | null;
  if (!input) return;
  const raw = input.value.trim();
  const stripped = REMOTE_GHPROXY_PREFIXES.reduce((current, item) => {
    return current.startsWith(item) ? current.slice(item.length) : current;
  }, raw);
  const base = stripped || DEFAULT_REMOTE_TEMPLATE_URL;
  input.value = `${prefix}${base}`;
  syncRemoteResetButton();
  showToast(tt('toast.remote_prefix_applied'), 3600);
};

const openRemoteGhProxySearch = () => {
  showToast(tt('toast.ghproxy_help'), 4200);
};

// ============================================
// 主题管理
// ============================================
let hostTheme: 'dark' | 'light' | null = null;

const applyHostContext = (theme: unknown, locale: unknown) => {
  if (theme === 'dark' || theme === 'light') {
    hostTheme = theme;
    applyTheme(theme);
  }
  if (typeof locale === 'string' && locale) {
    const next = locale.toLowerCase().startsWith('zh') ? 'zh' : 'en';
    if (next !== getLanguage()) {
      setLanguage(next, false);
      void updateStatus();
      updateRunModeUI();
      updateCronButton();
      renderPresets();
      bindConfigFields();
    }
  }
};

const initHostContext = () => {
  if (!hostMode && !currentCtx.theme && !currentCtx.locale) return;
  if (hostMode) {
    if (rootEl) rootEl.dataset.fileuniPlugin = '1';
    byId('themeToggle')?.classList.add('hidden');
    byId('langToggle')?.classList.add('hidden');
  }
  if (currentCtx.apiBase || currentCtx.theme || currentCtx.locale) {
    applyHostContext(currentCtx.theme, currentCtx.locale);
    return;
  }
  const query = new URLSearchParams(globalThis.location.search);
  applyHostContext(query.get('fileuni_theme'), query.get('fileuni_locale'));
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== globalThis.location.origin) return;
    const data = event.data as { type?: unknown; theme?: unknown; locale?: unknown } | null;
    if (!data || data.type !== 'fileuni:host-context') return;
    applyHostContext(data.theme, data.locale);
  };
  globalThis.addEventListener('message', onMessage);
  cleanups.push(() => globalThis.removeEventListener('message', onMessage));
  globalThis.parent?.postMessage({ type: 'fileuni:host-context-request' }, globalThis.location.origin);
};

const initTheme = () => {
  const savedTheme = loadJson<'auto' | 'dark' | 'light'>('ikb_theme', 'auto');
  applyTheme(hostTheme ?? savedTheme);
  
  byId('themeToggle')?.addEventListener('click', () => {
    const current = (rootEl?.dataset.theme as 'auto' | 'dark' | 'light') || 'auto';
    const next = current === 'dark' ? 'light' : current === 'light' ? 'auto' : 'dark';
    applyTheme(next);
    showToast(next === 'auto' ? t('toast.switch_theme_auto') : next === 'dark' ? t('toast.switch_theme_dark') : t('toast.switch_theme_light'));
  });

  // 自动模式下跟随系统主题变化。
  // Follow system theme changes when mode=auto.
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const mode = (rootEl?.dataset.theme as 'auto' | 'dark' | 'light') || 'auto';
      if (mode === 'auto') applyTheme('auto');
    };
    // Safari < 14
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      cleanups.push(() => mq.removeEventListener('change', onChange));
    } else {
      // Avoid deprecated type warnings by using a narrowed, non-deprecated signature.
      // 通过自定义签名规避 TS 的 deprecated 警告。
      const legacy = mq as unknown as { addListener?: (listener: () => void) => void };
      legacy.addListener?.(onChange);
    }
  }
};

const applyTheme = (mode: 'auto' | 'dark' | 'light') => {
  if (!rootEl) return;
  rootEl.dataset.theme = mode;
  if (!hostMode && !hostTheme) saveJson('ikb_theme', mode);

  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const useDark = mode === 'dark' || (mode === 'auto' && prefersDark);

  rootEl.classList.toggle('dark', useDark);
  rootEl.classList.toggle('light', mode === 'light');
  if (standaloneMode) {
    document.documentElement.dataset.theme = mode;
    document.documentElement.classList.toggle('dark', useDark);
    document.documentElement.classList.toggle('light', mode === 'light');
  }
  const btn = byId('themeToggle') as HTMLButtonElement | null;
  if (btn) {
    const label =
      mode === 'auto'
        ? (useDark ? t('theme.auto_applied_dark') : t('theme.auto_applied_light'))
        : mode === 'dark'
          ? t('theme.dark')
          : t('theme.light');
    const hint = t('theme.toggle_hint');
    btn.setAttribute('aria-label', `${label} - ${hint}`);
    btn.title = `${label} - ${hint}`;
  }
};

// ============================================
// 日志系统
// ============================================
const appendLog = (line: string) => {
  const container = byId('logContainer');
  if (!container) return;
  
  // 解析日志级别并添加颜色
  let className = '';
  if (line.includes('[ERROR]') || line.includes('错误') || line.includes('失败')) {
    className = 'log-error';
  } else if (line.includes('[WARN]') || line.includes('警告')) {
    className = 'log-warn';
  } else if (line.includes('[SUCCESS]') || line.includes('成功') || line.includes('完成')) {
    className = 'log-success';
  } else if (line.includes('[INFO]')) {
    className = 'log-info';
  }
  
  const entry = document.createElement('div');
  entry.className = className;
  entry.textContent = line;
  
  // 移除占位提示 / Remove placeholder
  if (
    container.children.length === 1 &&
    (container.children[0] as HTMLElement | null)?.dataset?.i18n === 'logs.waiting'
  ) {
    container.innerHTML = '';
  }
  
  container.appendChild(entry);
  
  // 限制日志数量
  while (container.children.length > 200) {
    const first = container.firstChild;
    if (!first) break;
    container.removeChild(first);
  }
  
  // 自动滚动
  container.scrollTop = container.scrollHeight;
};

const clearLogs = () => {
  const container = byId('logContainer');
  if (!container) return;
  container.innerHTML = `<div class="text-gray-300 italic" data-i18n="logs.waiting">${t('logs.waiting')}</div>`;
};

const startLogStream = async () => {
  if (state.unlistenLogs) {
    try {
      state.unlistenLogs();
    } catch (err) {
      console.warn('[IKB] Failed to unlisten logs', err);
    }
  }
  
  try {
    state.unlistenLogs = await bridge.listenLogs(
      (rec) => {
        const line = `${rec.ts || ''} [${rec.module || ''}] [${rec.tag || ''}] ${rec.detail || ''}`;
        appendLog(line);
      },
      () => scheduleReconnect()
    );
  } catch (err) {
    console.warn('[IKB] Failed to start log stream', err);
    scheduleReconnect();
  }
};

const scheduleReconnect = () => {
  if (state.streamReconnectTimer) clearTimeout(state.streamReconnectTimer);
  state.streamReconnectTimer = setTimeout(() => {
    startLogStream().catch((err) => {
      console.warn('[IKB] Failed to reconnect log stream', err);
    });
  }, RECONNECT_DELAY);
};

const loadInitialLogs = async () => {
  try {
    const logs = await bridge.runtimeTailLogs(100);
    for (const rec of logs) {
      const line = `${rec.ts || ''} [${rec.module || ''}] [${rec.tag || ''}] ${rec.detail || ''}`;
      appendLog(line);
    }
  } catch (err) {
    console.warn('[IKB] Failed to load initial logs', err);
  }
};

// ============================================
// 状态管理
// ============================================
const updateStatus = async () => {
  try {
    const st = await bridge.runtimeStatus();
    statusConnected = true;
    byId('btnReconnect')?.classList.add('hidden');
    state.isRunning = st.running;
    state.isCronRunning = st.cron_running;
    state.lastRuntimeStatus = st;
    
    const badge = byId('statusBadge');
    const mainStatus = byId('mainStatus');
    const subStatus = byId('subStatus');
    
    if (!badge || !mainStatus || !subStatus) return;
    
    // 更新徽章
    if (st.running) {
      badge.className = 'px-3 py-1 rounded-full text-xs font-semibold status-running flex items-center gap-1.5';
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>${t('status.badge.running')}`;
      mainStatus.textContent = t('status.running');
    } else if (st.cron_running) {
      badge.className = 'px-3 py-1 rounded-full text-xs font-semibold status-running flex items-center gap-1.5';
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>${t('status.cron_running')}`;
      mainStatus.textContent = t('status.standby');
    } else {
      badge.className = 'px-3 py-1 rounded-full text-xs font-semibold status-stopped flex items-center gap-1.5';
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-500"></span>${t('status.stopped')}`;
      mainStatus.textContent = t('status.stopped');
    }
    
    // 更新副状态
    if (st.running) {
      subStatus.textContent = t('status.sub.running_module', { module: moduleLabel(st.module || state.selectedModule) });
    } else if (st.cron_running && st.next_run_at) {
      subStatus.textContent = t('status.sub.scheduled_next', {
        module: moduleLabel(st.module || state.selectedModule),
        next: st.next_run_at,
      });
    } else if (st.last_run_at) {
      subStatus.textContent = t('status.sub.last_run', { last: st.last_run_at });
    } else {
      subStatus.textContent = t('status.sub.waiting');
    }
    
    // 更新 Cron 按钮状态
    updateCronButton();
     
  } catch (e) {
    statusConnected = false;
    state.lastRuntimeStatus = null;
    byId('btnReconnect')?.classList.remove('hidden');
    const badge = byId('statusBadge');
    const mainStatus = byId('mainStatus');
    const subStatus = byId('subStatus');
    
    if (badge) {
      badge.className = 'px-3 py-1 rounded-full text-xs font-semibold status-pending flex items-center gap-1.5';
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>${t('status.badge.connecting')}`;
    }
    if (mainStatus) mainStatus.textContent = t('status.disconnected_title');
    if (subStatus) subStatus.textContent = t('status.sub.disconnected');
    updateCronButton();
  }
};

const updateCronButton = () => {
  const stopBtn = byId('btnStopAction') as HTMLButtonElement | null;
  const runBtn = byId('btnRunAction') as HTMLButtonElement | null;
  if (stopBtn) {
    stopBtn.remove();
  }
  if (!runBtn) return;
  if (runActionInFlight) return;
  runBtn.disabled = !statusConnected;
  runBtn.title = statusConnected ? '' : t('status.sub.disconnected');

  if (state.isRunning || state.isCronRunning) {
    runBtn.textContent = state.isCronRunning ? t('runtime.action.stop_cron') : t('runtime.action.stop');
    runBtn.dataset.action = 'stop';
    runBtn.classList.remove('bg-primary-600', 'hover:bg-primary-700', 'shadow-primary-600/30');
    runBtn.classList.add('bg-red-500', 'hover:bg-red-600', 'shadow-red-500/30');
    return;
  }

  runBtn.dataset.action = 'run';
  const danger = state.selectedRunMode === 'clean';
  runBtn.classList.toggle('bg-red-600', danger);
  runBtn.classList.toggle('hover:bg-red-700', danger);
  runBtn.classList.toggle('shadow-red-600/30', danger);
  runBtn.classList.toggle('bg-primary-600', !danger);
  runBtn.classList.toggle('hover:bg-primary-700', !danger);
  runBtn.classList.toggle('shadow-primary-600/30', !danger);
  runBtn.classList.remove('bg-red-500', 'hover:bg-red-600', 'shadow-red-500/30');

  const labels: Record<typeof state.selectedRunMode, string> = {
    once: t('runtime.action.run_once'),
    cron: t('runtime.action.start_cron'),
    cronAft: t('runtime.action.start_cronaft'),
    clean: t('runtime.action.clean'),
  };
  runBtn.textContent = labels[state.selectedRunMode];
};

const setRunningPreview = (text: string) => {
  const badge = byId('statusBadge');
  const mainStatus = byId('mainStatus');
  const subStatus = byId('subStatus');

  if (badge) {
    badge.className = 'px-3 py-1 rounded-full text-xs font-semibold status-running flex items-center gap-1.5';
    badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>${t('status.badge.running')}`;
  }
  if (mainStatus) mainStatus.textContent = t('status.running');
  if (subStatus) subStatus.textContent = text;
};

const updateRunModeUI = () => {
  qsa('.run-mode-chip').forEach((chip) => {
    const active = chip.getAttribute('data-run-mode') === state.selectedRunMode;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  const showCron = state.selectedRunMode === 'cron' || state.selectedRunMode === 'cronAft';
  const showClean = state.selectedRunMode === 'clean';
  byId('cronSection')?.classList.toggle('hidden', !showCron);
  byId('cleanSection')?.classList.toggle('hidden', !showClean);

  const runAction = byId('btnRunAction');
  if (runAction) updateCronButton();
};

const initMainTabs = () => {
  const tabs = qsa<HTMLElement>('.main-tab');
  const panels = qsa<HTMLElement>('.tab-panel');

  const apply = (tabName: string, activeTab?: HTMLElement) => {
    tabs.forEach((item) => {
      const isActive = activeTab ? item === activeTab : item.dataset.tab === tabName;
      item.classList.toggle('active', isActive);
    });
    panels.forEach((panel) => {
      const isHidden = panel.dataset.tabPanel !== tabName;
      panel.classList.toggle('hidden', isHidden);
      panel.toggleAttribute('hidden', isHidden);
      panel.setAttribute('aria-hidden', isHidden ? 'true' : 'false');
    });
  };

  const initialTab = (qs('.main-tab.active') as HTMLElement | null) || tabs[0] || undefined;
  const initialName = initialTab?.dataset.tab || 'runtime';
  apply(initialName, initialTab);

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab || 'runtime';
      const currentActive = qs('.main-tab.active') as HTMLElement | null;
      const currentName = currentActive?.dataset.tab;
      if (currentName === 'config' && state.selectedConfigTab === 'raw') {
        if (!applyRawEditorToState()) return;
      }
      apply(tabName, tab);
    });
  });
};

const applyRawEditorToState = async (): Promise<boolean> => {
  const hint = byId('rawEditorHint');
  if (!getRawEditorTextarea()) return true;

  if (state.rawFormat === 'lua') {
    try {
      const text = getRawEditorValue();
      const meta = await bridge.parseConfig(text, 'lua');
      const parsed = fromBackendMeta(meta);
      state.rawLua = text;
      state.cfg = parsed.cfg;
      state.rawYaml = yamlDumpValue(parsed.configValue ?? toBackendPayload(parsed.cfg));
      if (hint) hint.textContent = tt('raw.hint.synced.lua');
      bindConfigFields();
      renderCmd();
      return true;
    } catch (err) {
      if (hint) hint.textContent = tt('raw.hint.parse_failed.lua', { message: getErrorMessage(err) });
      showToast(tt('toast.yaml_fix_first'));
      return false;
    }
  }

  try {
    state.rawYaml = getRawEditorValue();
    applyStateFromRawYaml();
    if (hint) hint.textContent = tt('raw.hint.synced');
    refreshDirty();
    bindConfigFields();
    renderCmd();
    return true;
  } catch (err) {
    if (hint) hint.textContent = tt('raw.hint.parse_failed', { message: getErrorMessage(err) });
    showToast(tt('toast.yaml_fix_first'));
    return false;
  }
};

const updateConfigSubTabUI = () => {
  qsa<HTMLElement>('.config-sub-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.configTab === state.selectedConfigTab);
  });
  qsa<HTMLElement>('.config-sub-panel').forEach((panel) => {
    panel.classList.toggle('hidden', panel.dataset.configPanel !== state.selectedConfigTab);
  });
  if (state.selectedConfigTab === 'raw') {
    openRawEditor();
  }
};

const initConfigSubTabs = () => {
  qsa<HTMLElement>('.config-sub-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextTab = (tab.dataset.configTab as 'visual' | 'raw') || 'visual';
      if (nextTab === state.selectedConfigTab) return;
      if (state.selectedConfigTab === 'raw' && nextTab === 'visual' && !applyRawEditorToState()) {
        return;
      }
      state.selectedConfigTab = nextTab;
      updateConfigSubTabUI();
    });
  });
  updateConfigSubTabUI();
};

const initRunModeSelection = () => {
  qsa('.run-mode-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (state.isRunning || state.isCronRunning) {
        showToast(t('toast.need_stop_first'));
        return;
      }
      state.selectedRunMode = (chip.getAttribute('data-run-mode') as typeof state.selectedRunMode) || 'once';
      state.cfg.runMode = state.selectedRunMode;
      state.rawYaml = updateYamlPaths(state.rawYaml, [{ path: ['run-mode'], value: state.selectedRunMode }]);
      refreshDirty();
      updateRunModeUI();
      refreshEditorFromRawYaml();
    });
  });
  updateRunModeUI();
};

// ============================================
// 模块选择
// ============================================
const updateModuleUI = () => {
  const grid = byId('moduleGrid');
  if (!grid) return;
  grid.querySelectorAll('.module-chip').forEach((c) => {
    const active = c.getAttribute('data-module') === state.selectedModule;
    c.classList.toggle('active', active);
    c.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
};

const initModuleSelection = () => {
  const grid = byId('moduleGrid');
  if (!grid) return;
  
  grid.querySelectorAll('.module-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (state.isRunning || state.isCronRunning) {
        showToast(t('toast.need_stop_first'));
        return;
      }
      state.selectedModule = chip.getAttribute('data-module') || 'ispdomain';
      state.cfg.mode = state.selectedModule;
      state.rawYaml = updateYamlPaths(state.rawYaml, [{ path: ['mode'], value: state.selectedModule }]);
      refreshDirty();
      updateModuleUI();
      refreshEditorFromRawYaml();
    });
  });
  updateModuleUI();
};

// ============================================
// 快速操作
// ============================================
const initQuickActions = () => {
  byId('btnReconnect')?.addEventListener('click', async () => {
    const btn = byId('btnReconnect') as HTMLButtonElement | null;
    if (btn) { btn.disabled = true; btn.textContent = tt('remote.btn_loading'); }
    await updateStatus();
    if (btn) { btn.disabled = false; btn.textContent = tt('status.reconnect'); }
    if (!statusConnected) showToast(tt('status.sub.disconnected'), 3600);
  });

  byId('btnRunAction')?.addEventListener('click', async () => {
    if (runActionInFlight) return;
    const runBtn = byId('btnRunAction') as HTMLButtonElement | null;
    const action = runBtn?.dataset.action || 'run';
    if (action === 'stop' && !state.isCronRunning && !window.confirm(tt('confirm.stop_task'))) return;
    if (action === 'run' && state.selectedRunMode === 'clean') {
      const cleanTag = (byId('cleanTagInput') as HTMLInputElement | null)?.value.trim() || '';
      if (!cleanTag) {
        showToast(t('toast.clean_requires_tag'), 3600);
        byId('cleanTagInput')?.focus();
        return;
      }
      const msg = cleanTag === 'cleanAll' ? tt('confirm.clean_all') : tt('confirm.clean_one', { tag: cleanTag });
      if (!window.confirm(msg)) return;
    }
    runActionInFlight = true;
    if (runBtn) {
      runBtn.disabled = true;
      runBtn.textContent = action === 'stop' ? tt('runtime.action.stopping')
        : state.selectedRunMode === 'clean' ? tt('runtime.action.cleaning')
        : tt('runtime.action.starting');
    }
    try {
      if (action === 'stop') {
        if (state.isCronRunning) {
          await openStopCronModal();
          return;
        }
        await bridge.runtimeStop();
        state.isRunning = false;
        showToast(t('toast.task_stopped'));
        void updateStatus();
        return;
      }

      if (state.selectedRunMode === 'clean') {
        const cleanTag = (byId('cleanTagInput') as HTMLInputElement | null)?.value.trim() || '';
        showToast(t('toast.clean_running'));
        await bridge.runtimeClean(cleanTag);
        showToast(tt('toast.clean_done'));
        void updateStatus();
        return;
      }

      if (state.selectedRunMode === 'once') {
        showToast(tt('toast.starting'));
        const started = await bridge.runtimeRunOnce(state.selectedModule);
        if (started) {
          state.isRunning = true;
          setRunningPreview(tt('status.sub.running_module', { module: moduleLabel(state.selectedModule) }));
          showToast(tt('toast.task_started'));
        } else {
          state.isRunning = true;
          showToast(tt('toast.task_already_running'));
        }
        return;
      }

      const expr = (byId('cronInput') as HTMLInputElement | null)?.value || state.cfg.cron;
      if (!expr.trim()) {
        showToast(tt('toast.cron_required'));
        return;
      }

      if (state.selectedRunMode === 'cron') {
        showToast(tt('toast.cron_starting'));
        await bridge.runtimeRunOnce(state.selectedModule);
        await bridge.runtimeCronStart(expr, state.selectedModule);
        // started=false means the task is already running.
        // started=false 表示任务已在运行。
        state.isRunning = true;
        state.isCronRunning = true;
        setRunningPreview(tt('status.sub.running_module', { module: moduleLabel(state.selectedModule) }));
        showToast(tt('toast.entered_cron'));
        return;
      }

      await bridge.runtimeCronStart(expr, state.selectedModule);
      state.isCronRunning = true;
      updateCronButton();
      showToast(tt('toast.entered_cronaft'));
    } catch (err) {
      showToast(tt('toast.start_failed', { message: getErrorMessage(err) }), 4200);
      void updateStatus();
    } finally {
      runActionInFlight = false;
      updateCronButton();
    }
  });

  byId('btnClearLogs')?.addEventListener('click', () => {
    clearLogs();
    showToast(t('toast.logs_cleared'));
  });
};

// ============================================
// 配置 Modal
// ============================================
const initGhProxyPickers = () => {
  mountGhProxyQuickPick('cfgGhProxy', 'cfgGhProxyQuickPick');
};

const syncProxyModeUi = () => {
  const mode = state.cfg.proxy.mode;
  const showHttp = mode === 'custom' || mode === 'smart';
  const showGh = mode === 'smart';

  const httpWrap = byId('cfgHttpProxySection');
  if (httpWrap) httpWrap.classList.toggle('hidden', !showHttp);
  const ghWrap = byId('cfgGhProxySection');
  if (ghWrap) ghWrap.classList.toggle('hidden', !showGh);

  const setInputEnabled = (id: string, enabled: boolean) => {
    const el = byId(id) as HTMLInputElement | null;
    if (!el) return;
    el.disabled = !enabled;
    el.classList.toggle('opacity-60', !enabled);
  };

  ['cfgProxyUrl', 'cfgProxyUser', 'cfgProxyPass'].forEach((id) => {
    setInputEnabled(id, showHttp);
  });
  ['cfgGhProxy'].forEach((id) => {
    setInputEnabled(id, showGh);
  });
};

const initBasicConfigAccordion = () => {
  const btn = byId('btnToggleBasicConfig') as HTMLButtonElement | null;
  const panel = byId('basicConfigAccordionPanel');
  const label = byId('basicConfigToggleLabel');
  const icon = byId('basicConfigToggleIcon');
  if (!btn || !panel) return;

  // 默认折叠，不持久化展开状态。
  // Default collapsed; do not persist expanded state.
  let open = false;

  const setPanelDisabled = (disabled: boolean) => {
    panel
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select')
      .forEach((el) => {
        el.disabled = disabled;
      });
  };

  const apply = (next: boolean) => {
    open = next;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    panel.classList.toggle('grid-rows-[1fr]', open);
    panel.classList.toggle('grid-rows-[0fr]', !open);
    panel.classList.toggle('opacity-100', open);
    panel.classList.toggle('opacity-0', !open);
    panel.classList.toggle('pointer-events-none', !open);
    if (label) label.textContent = open ? t('common.collapse') : t('common.expand');
    if (icon) icon.classList.toggle('rotate-180', open);
    setPanelDisabled(!open);

    if (open) {
      bindConfigFields();
      ghProxyPickerRefresh.get('cfgGhProxy')?.();
    }
  };

  apply(open);
  btn.addEventListener('click', () => {
    apply(!open);
  });
};

const initConfigModal = () => {
  initGhProxyPickers();

  initBasicConfigAccordion();

  // Ensure proxy-related fields match the current mode on first render.
  // 首次渲染时根据当前模式同步代理相关字段显示。
  syncProxyModeUi();

  byId('btnTestIkuaiLogin')?.addEventListener('click', async () => {
    const url = (byId('cfgIkuaiUrl') as HTMLInputElement | null)?.value.trim() || '';
    const user = (byId('cfgUser') as HTMLInputElement | null)?.value.trim() || '';
    const pass = (byId('cfgPass') as HTMLInputElement | null)?.value || '';
    const ignoreCert = (byId('cfgIkuaiIgnoreCert') as HTMLInputElement | null)?.checked || false;
    const hint = byId('ikuaiTestHint');
    const btn = byId('btnTestIkuaiLogin') as HTMLButtonElement | null;

    if (!url || !user || !pass) {
      showToast(tt('toast.ikuai_fill_required'), 2600);
      if (hint) hint.textContent = tt('hint.ikuai_fill_required');
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = tt('common.testing');
    }
    if (hint) hint.textContent = tt('hint.ikuai_testing');

    try {
      const r = await bridge.testIkuaiLogin(url, user, pass, ignoreCert);
      if (r.ok) {
        showToast(tt('toast.ikuai_connected'));
        if (hint) hint.textContent = tt('hint.ikuai_connected');
      } else {
        showToast(tt('toast.ikuai_connect_failed', { message: r.message || 'unknown error' }), 3600);
        if (hint) hint.textContent = tt('hint.ikuai_connect_failed');
      }
    } catch (err) {
      showToast(tt('toast.test_failed', { message: getErrorMessage(err) }), 3600);
      if (hint) hint.textContent = tt('hint.ikuai_connect_failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = tt('config.test_connection');
      }
    }
  });

  byId('btnOpenRemoteConfig')?.addEventListener('click', () => {
    setRemoteTemplateTip(configMissingDetected ? tt('remote.template_tip.missing') : null);
    const hint = byId('remoteHint');
    if (hint) hint.textContent = '';
    captureRemoteInitialUrl();
    openModal('remoteConfigModal');
  });
  byId('btnCloseRemoteConfig')?.addEventListener('click', () => {
    closeModal('remoteConfigModal');
  });
  byId('remoteConfigBackdrop')?.addEventListener('click', () => {
    closeModal('remoteConfigModal');
  });

  byId('btnLoadRemote')?.addEventListener('click', loadRemoteConfig);
  byId('btnCloseRuleEditor')?.addEventListener('click', () => closeModal('ruleEditorModal'));
  byId('btnCancelRuleEditor')?.addEventListener('click', () => closeModal('ruleEditorModal'));
  byId('ruleEditorBackdrop')?.addEventListener('click', () => closeModal('ruleEditorModal'));
  byId('btnResetRemote')?.addEventListener('click', () => {
    const input = getRemoteUrlInput();
    if (input) input.value = remoteInitialUrl;
    syncRemoteResetButton();
    showToast(tt('toast.remote_reset'));
  });
  byId('btnUseDefaultConfig')?.addEventListener('click', () => {
    void useEmbeddedDefaultConfig();
  });
  byId('btnRemoteGhProxyCom')?.addEventListener('click', () => {
    applyRemoteGhProxyPrefix('https://gh-proxy.com/');
  });
  byId('btnRemoteGhProxyNet')?.addEventListener('click', () => {
    applyRemoteGhProxyPrefix('https://ghproxy.net/');
  });
  byId('btnRemoteGhXmly')?.addEventListener('click', () => {
    applyRemoteGhProxyPrefix('https://gh.xmly.dev/');
  });
  byId('btnRemoteGhProxySearch')?.addEventListener('click', openRemoteGhProxySearch);
  byId('remoteUrl')?.addEventListener('input', syncRemoteResetButton);

  byId('btnSaveConfig')?.addEventListener('click', () => saveConfig());

  const liveSyncIds = [
    'cfgIkuaiUrl',
    'cfgUser',
    'cfgPass',
    'cfgProxyUrl',
    'cfgProxyUser',
    'cfgProxyPass',
    'cfgGhProxy',
    'cfgRetryWait',
    'cfgAddWait',
    'cfgCronInline',
    'cfgWebPort',
    'cfgWebCdn',
    'cfgWebUser',
    'cfgWebPass',
    'cfgMaxIsp',
    'cfgMaxIpv4',
    'cfgMaxIpv6',
    'cfgMaxDomain',
  ];

  liveSyncIds.forEach((id) => {
    byId(id)?.addEventListener('input', () => {
      commitBasicConfigToRawYaml();
    });
  });

  ['cfgWebEnable', 'cfgIkuaiIgnoreCert'].forEach((id) => {
    byId(id)?.addEventListener('change', () => {
      commitBasicConfigToRawYaml();
    });
  });

  // select fields
  ['cfgProxyMode'].forEach((id) => {
    byId(id)?.addEventListener('change', () => {
      commitBasicConfigToRawYaml();

      if (id === 'cfgProxyMode') {
        syncProxyModeUi();

        // custom 模式下若 url 为空则自动填入默认值。
        // In custom mode, fill default url if empty.
        const urlEl = byId('cfgProxyUrl') as HTMLInputElement | null;
        const mode = state.cfg.proxy.mode;
        if (urlEl && mode === 'custom' && !urlEl.value.trim() && state.cfg.proxy.url.trim()) {
          urlEl.value = state.cfg.proxy.url.trim();
        }
      }
    });
  });

  byId('addCustomIsp')?.addEventListener('click', () => {
    openRuleEditor('customIsp', -1, false);
  });
  byId('addIpGroup')?.addEventListener('click', () => {
    openRuleEditor('ipGroup', -1, false);
  });
  byId('addIpv6Group')?.addEventListener('click', () => {
    openRuleEditor('ipv6Group', -1, false);
  });
  byId('addStreamDomain')?.addEventListener('click', () => {
    openRuleEditor('streamDomain', -1, false);
  });
  byId('addStreamIpPort')?.addEventListener('click', () => {
    openRuleEditor('streamIpPort', -1, false);
  });
};

const bindConfigFields = () => {
  // 基础字段
  const setValue = (id: string, value: string) => {
    const el = byId(id) as HTMLInputElement | HTMLSelectElement | null;
    if (el) el.value = value;
  };
  
  setValue('cfgIkuaiUrl', state.cfg.ikuaiUrl);
  const ignoreCertEl = byId('cfgIkuaiIgnoreCert') as HTMLInputElement;
  if (ignoreCertEl) ignoreCertEl.checked = state.cfg.ikuaiUrlIgnoreCert;
  setValue('cfgUser', state.cfg.username);
  setValue('cfgPass', state.cfg.password);
  setValue('cfgProxyMode', state.cfg.proxy.mode);
  setValue('cfgProxyUrl', state.cfg.proxy.url);
  setValue('cfgProxyUser', state.cfg.proxy.user);
  setValue('cfgProxyPass', state.cfg.proxy.pass);
  setValue('cfgGhProxy', state.cfg.githubProxy);
  ghProxyPickerRefresh.get('cfgGhProxy')?.();
  setValue('cfgRetryWait', state.cfg.addErrRetryWait);
  setValue('cfgAddWait', state.cfg.addWait);
  setValue('cfgCronInline', state.cfg.cron);

  syncProxyModeUi();
  
  // WebUI
  const webEnable = byId('cfgWebEnable') as HTMLInputElement;
  if (webEnable) webEnable.checked = state.cfg.webui.enable;
  setValue('cfgWebPort', state.cfg.webui.port);
  setValue('cfgWebCdn', state.cfg.webui.cdnPrefix);
  setValue('cfgWebUser', state.cfg.webui.user);
  setValue('cfgWebPass', state.cfg.webui.pass);
  state.selectedRunMode = (state.cfg.runMode as typeof state.selectedRunMode) || 'cronAft';
  state.selectedModule = state.cfg.mode || 'ispdomain';
  updateRunModeUI();
  updateModuleUI();
  
  // 数据限制
  setValue('cfgMaxIsp', String(state.cfg.maxNumberOfOneRecords.Isp));
  setValue('cfgMaxIpv4', String(state.cfg.maxNumberOfOneRecords.Ipv4));
  setValue('cfgMaxIpv6', String(state.cfg.maxNumberOfOneRecords.Ipv6));
  setValue('cfgMaxDomain', String(state.cfg.maxNumberOfOneRecords.Domain));
  
  // 远程 URL
  const savedUrl = loadJson('ikb_remote_url', DEFAULT_REMOTE_TEMPLATE_URL);
  setValue('remoteUrl', savedUrl);
  syncRemoteResetButton();
  
  // 渲染列表
  renderCustomIspList();
  renderIpGroupList();
  renderIpv6GroupList();
  renderStreamDomainList();
  renderStreamIpPortList();
};

const syncConfigFromInputs = () => {
  const getValue = (id: string) => {
    const el = byId(id) as HTMLInputElement | HTMLSelectElement | null;
    return el?.value || '';
  };
  
  state.cfg.ikuaiUrl = getValue('cfgIkuaiUrl');
  const ignoreCertCheckbox = byId('cfgIkuaiIgnoreCert') as HTMLInputElement;
  state.cfg.ikuaiUrlIgnoreCert = ignoreCertCheckbox?.checked || false;
  state.cfg.username = getValue('cfgUser');
  state.cfg.password = getValue('cfgPass');
  const modeRaw = (getValue('cfgProxyMode') || 'system').trim();
  state.cfg.proxy.mode = modeRaw === 'custom' ? 'custom' : modeRaw === 'smart' ? 'smart' : 'system';
  state.cfg.proxy.url = getValue('cfgProxyUrl');
  state.cfg.proxy.user = getValue('cfgProxyUser');
  state.cfg.proxy.pass = getValue('cfgProxyPass');
  if (state.cfg.proxy.mode === 'custom' && !state.cfg.proxy.url.trim()) {
    state.cfg.proxy.url = 'http://127.0.0.1:7890';
  }
  state.cfg.githubProxy = getValue('cfgGhProxy');
  state.cfg.addErrRetryWait = getValue('cfgRetryWait');
  state.cfg.addWait = getValue('cfgAddWait');
  state.cfg.cron = getValue('cfgCronInline') || state.cfg.cron;
  
  const webEnable = byId('cfgWebEnable') as HTMLInputElement;
  state.cfg.webui.enable = webEnable?.checked || false;
  state.cfg.webui.port = getValue('cfgWebPort');
  state.cfg.webui.cdnPrefix = getValue('cfgWebCdn');
  state.cfg.webui.user = getValue('cfgWebUser');
  state.cfg.webui.pass = getValue('cfgWebPass');
  state.cfg.runMode = state.selectedRunMode || 'cronAft';
  state.cfg.mode = state.selectedModule || 'ispdomain';
  
  state.cfg.maxNumberOfOneRecords.Isp = Number(getValue('cfgMaxIsp')) || 5000;
  state.cfg.maxNumberOfOneRecords.Ipv4 = Number(getValue('cfgMaxIpv4')) || 1000;
  state.cfg.maxNumberOfOneRecords.Ipv6 = Number(getValue('cfgMaxIpv6')) || 1000;
  state.cfg.maxNumberOfOneRecords.Domain = Number(getValue('cfgMaxDomain')) || 5000;
};

const commitBasicConfigToRawYaml = () => {
  syncConfigFromInputs();
  state.rawYaml = updateYamlPaths(state.rawYaml, [
    { path: ['ikuai-url'], value: state.cfg.ikuaiUrl },
    { path: ['ikuai-url-ignore-cert'], value: state.cfg.ikuaiUrlIgnoreCert },
    { path: ['username'], value: state.cfg.username },
    { path: ['password'], value: state.cfg.password },
    { path: ['cron'], value: state.cfg.cron },
    { path: ['proxy', 'mode'], value: state.cfg.proxy.mode },
    { path: ['proxy', 'url'], value: state.cfg.proxy.url },
    { path: ['proxy', 'user'], value: state.cfg.proxy.user },
    { path: ['proxy', 'pass'], value: state.cfg.proxy.pass },
    { path: ['github-proxy'], value: state.cfg.githubProxy },
    { path: ['AddErrRetryWait'], value: state.cfg.addErrRetryWait },
    { path: ['AddWait'], value: state.cfg.addWait },
    { path: ['webui', 'enable'], value: state.cfg.webui.enable },
    { path: ['webui', 'port'], value: state.cfg.webui.port },
    { path: ['webui', 'user'], value: state.cfg.webui.user },
    { path: ['webui', 'pass'], value: state.cfg.webui.pass },
    { path: ['webui', 'cdn-prefix'], value: state.cfg.webui.cdnPrefix },
    { path: ['mode'], value: state.cfg.mode },
    { path: ['run-mode'], value: state.cfg.runMode },
    { path: ['MaxNumberOfOneRecords', 'Isp'], value: state.cfg.maxNumberOfOneRecords.Isp },
    { path: ['MaxNumberOfOneRecords', 'Ipv4'], value: state.cfg.maxNumberOfOneRecords.Ipv4 },
    { path: ['MaxNumberOfOneRecords', 'Ipv6'], value: state.cfg.maxNumberOfOneRecords.Ipv6 },
    { path: ['MaxNumberOfOneRecords', 'Domain'], value: state.cfg.maxNumberOfOneRecords.Domain },
  ]);
  applyStateFromRawYaml();
  refreshEditorFromRawYaml();
  refreshDirty();
};

const saveConfig = async () => {
  if (saveInFlight) return;
  if (state.selectedConfigTab === 'raw' && !applyRawEditorToState()) {
    return;
  }
  if (state.selectedConfigTab === 'visual') {
    commitBasicConfigToRawYaml();
  }
  saveInFlight = true;
  const buttons = ['btnSaveConfig', 'btnSaveProxy']
    .map((id) => byId(id) as HTMLButtonElement | null)
    .filter((b): b is HTMLButtonElement => !!b);
  buttons.forEach((b) => { b.disabled = true; b.textContent = tt('config.saving'); });
  renderSaveHint('saving');
  try {
    let text: string;
    let format: ConfigFormat;
    if (state.selectedConfigTab === 'raw') {
      if (!(await applyRawEditorToState())) {
        return;
      }
      text = state.rawFormat === 'lua' ? state.rawLua : state.rawYaml;
      format = state.rawFormat;
    } else {
      commitBasicConfigToRawYaml();
      text = state.rawYaml;
      format = 'yaml';
    }
    if (state.configFormat === 'lua') {
      const luaPath = state.confPath || './config.lua';
      const confirmed = await askConfirm(
        tt('lua_convert.title'),
        tt('lua_convert.body', {
          luaPath,
          backupPath: `${luaPath}.backup`,
          yamlPath: luaPath.replace(/\.lua$/i, '.yml'),
        }),
        tt('lua_convert.confirm'),
      );
      if (!confirmed) return;
    }
    await bridge.saveConfig(text, format);
    markConfigSaved();
    showToast(tt('toast.config_saved'));
    await loadBackend();
    renderSaveHint('saved');
  } catch (err) {
    refreshDirty();
    renderSaveHint('failed');
    showToast(tt('toast.save_failed', { message: getErrorMessage(err) }), 5200);
  } finally {
    saveInFlight = false;
    buttons.forEach((b) => { b.disabled = false; b.textContent = tt('config.save'); });
  }
};

const loadRemoteConfig = async () => {
  const input = byId('remoteUrl') as HTMLInputElement | null;
  const hint = byId('remoteHint');
  const url = input?.value.trim() || '';

  if (!url) {
    if (hint) hint.textContent = tt('remote.hint.empty_url');
    input?.focus();
    return;
  }
  if (!window.confirm(tt(configDirty ? 'confirm.overwrite_dirty' : 'confirm.load_remote'))) return;

  const btn = byId('btnLoadRemote') as HTMLButtonElement | null;
  if (btn) { btn.disabled = true; btn.textContent = tt('remote.btn_loading'); }
  if (hint) hint.textContent = tt('remote.hint.loading');

  try {
    const text = await bridge.fetchRemoteConfig(url, state.cfg.proxy, state.cfg.githubProxy);
    saveJson('ikb_remote_url', url);
    if (url.toLowerCase().endsWith('.lua') || text.trimStart().startsWith('return')) {
      const meta = await bridge.parseConfig(text, 'lua');
      const parsed = fromBackendMeta(meta);
      state.rawLua = text;
      state.rawFormat = 'lua';
      state.cfg = parsed.cfg;
      state.rawYaml = yamlDumpValue(parsed.configValue ?? toBackendPayload(parsed.cfg));
      state.initialRawYaml = state.rawYaml;
    markConfigSaved();
    } else {
      state.rawYaml = text;
      state.rawFormat = 'yaml';
      state.initialRawYaml = text;
      applyStateFromRawYaml();
    }
    bindConfigFields();
    renderCmd();
    refreshEditorFromRawYaml();
    refreshDirty();
    if (hint) hint.textContent = tt('remote.hint.success');
    setRemoteTemplateTip(null);
    closeModal('remoteConfigModal');
    showToast(tt('toast.remote_loaded'), 4200);
  } catch (err) {
    if (hint) hint.textContent = tt('remote.hint.failed', { message: getErrorMessage(err) });
    showToast(tt('toast.load_failed'), 4200);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = tt('remote.btn_load'); }
  }
};

// ============================================
// 列表渲染
// ============================================
type RuleField = {
  key: string;
  label: string;
  placeholder?: string;
  fullRow?: boolean;
  type?: 'text' | 'select' | 'toggle';
  options?: Array<{ value: string; label: string }>;
};

type RuleItemByKey = {
  customIsp: UiConfig['customIsp'][number];
  ipGroup: UiConfig['ipGroup'][number];
  ipv6Group: UiConfig['ipv6Group'][number];
  streamDomain: UiConfig['streamDomain'][number];
  streamIpPort: UiConfig['streamIpPort'][number];
};

type RuleListKey = keyof RuleItemByKey;
type RuleDraft = Record<string, string | number>;
type RuleMetaItem = { label: string; value: string };

type AnyRuleItem = RuleItemByKey[RuleListKey];

const RULE_LIST_META: Record<RuleListKey, {
  title: string;
  fields: RuleField[];
}> = {
  customIsp: {
    title: tt('rule.list.custom_isp'),
    fields: [
      { key: 'tag', label: tt('rule.field.tag'), placeholder: tt('rule.placeholder.telegram') },
      { key: 'url', label: tt('rule.field.url'), placeholder: 'https://raw.githubusercontent.com/...', fullRow: true },
    ],
  },
  ipGroup: {
    title: tt('rule.list.ipv4_group'),
    fields: [
      { key: 'tag', label: tt('rule.field.tag'), placeholder: tt('rule.placeholder.domestic') },
      { key: 'url', label: tt('rule.field.url'), placeholder: 'https://raw.githubusercontent.com/...', fullRow: true },
    ],
  },
  ipv6Group: {
    title: tt('rule.list.ipv6_group'),
    fields: [
      { key: 'tag', label: tt('rule.field.tag'), placeholder: tt('rule.placeholder.domestic_v6') },
      { key: 'url', label: tt('rule.field.url'), placeholder: 'https://raw.githubusercontent.com/...', fullRow: true },
    ],
  },
  streamDomain: {
    title: tt('rule.list.domain_routing'),
    fields: [
      { key: 'tag', label: tt('rule.field.tag'), placeholder: tt('rule.placeholder.gfw') },
      { key: 'interface', label: tt('rule.field.interface'), placeholder: tt('rule.placeholder.interface') },
      { key: 'srcAddr', label: tt('rule.field.src_addr'), placeholder: tt('rule.placeholder.src_addr') },
      { key: 'srcAddrOptIpGroup', label: tt('rule.field.src_ip_group'), placeholder: tt('rule.placeholder.src_ip_group') },
      { key: 'url', label: tt('rule.field.domain_url'), placeholder: 'https://raw.githubusercontent.com/...', fullRow: true },
    ],
  },
  streamIpPort: {
    title: tt('rule.list.ip_port_routing'),
    fields: [
      { key: 'optTagName', label: tt('rule.field.rule_name'), placeholder: tt('rule.placeholder.rule_name') },
      {
        key: 'type',
        label: tt('rule.field.type'),
        type: 'select',
        options: [
          { value: '0', label: tt('rule.option.type.wan') },
          { value: '1', label: tt('rule.option.type.nexthop') },
        ],
      },
      { key: 'interface', label: tt('rule.field.interface'), placeholder: tt('rule.placeholder.interface_type0') },
      { key: 'nexthop', label: tt('rule.field.nexthop'), placeholder: tt('rule.placeholder.nexthop') },
      { key: 'ipGroup', label: tt('rule.field.ip_group'), placeholder: tt('rule.placeholder.ip_group') },
      { key: 'srcAddr', label: tt('rule.field.src_addr'), placeholder: tt('rule.placeholder.src_addr') },
      { key: 'srcAddrOptIpGroup', label: tt('rule.field.src_ip_group'), placeholder: tt('rule.placeholder.src_ip_group') },
      { key: 'srcAddrInv', label: tt('rule.field.src_addr_inv'), type: 'toggle' },
      { key: 'dstAddrInv', label: tt('rule.field.dst_addr_inv'), type: 'toggle' },
      {
        key: 'protocol',
        label: tt('rule.field.protocol'),
        type: 'select',
        options: [
          { value: 'tcp+udp', label: tt('rule.option.protocol.tcp_udp') },
          { value: 'tcp', label: tt('rule.option.protocol.tcp') },
          { value: 'udp', label: tt('rule.option.protocol.udp') },
          { value: 'icmp', label: tt('rule.option.protocol.icmp') },
          { value: 'any', label: tt('rule.option.protocol.any') },
        ],
      },
      { key: 'prio', label: tt('rule.field.prio'), placeholder: '0' },
      {
        key: 'mode',
        label: tt('rule.field.mode'),
        type: 'select',
        fullRow: true,
        options: [
          { value: '0', label: tt('rule.option.mode.0') },
          { value: '1', label: tt('rule.option.mode.1') },
          { value: '2', label: tt('rule.option.mode.2') },
          { value: '3', label: tt('rule.option.mode.3') },
          { value: '4', label: tt('rule.option.mode.4') },
          { value: '5', label: tt('rule.option.mode.5') },
          { value: '6', label: tt('rule.option.mode.6') },
        ],
      },
      { key: 'ifaceband', label: tt('rule.field.ifaceband'), type: 'toggle', fullRow: true },
    ],
  },
};

const createEmptyState = (text: string) => {
  const div = document.createElement('div');
  div.className = 'rounded-2xl border border-dashed border-gray-400 bg-white/70 px-4 py-6 text-center text-sm text-gray-600 dark:border-gray-500 dark:bg-gray-900/40 dark:text-gray-300';
  div.textContent = text;
  return div;
};

const getRuleList = (listKey: RuleListKey): AnyRuleItem[] => {
  switch (listKey) {
    case 'customIsp':
      return state.cfg.customIsp;
    case 'ipGroup':
      return state.cfg.ipGroup;
    case 'ipv6Group':
      return state.cfg.ipv6Group;
    case 'streamDomain':
      return state.cfg.streamDomain;
    case 'streamIpPort':
      return state.cfg.streamIpPort;
  }
};

const getRulePrimaryText = (listKey: RuleListKey, item: AnyRuleItem) => {
  switch (listKey) {
    case 'customIsp':
    case 'ipGroup':
    case 'ipv6Group':
      return (item as RuleItemByKey['customIsp']).tag || '--';
    case 'streamDomain':
      return (item as RuleItemByKey['streamDomain']).tag || '--';
    case 'streamIpPort':
      return (item as RuleItemByKey['streamIpPort']).optTagName || '--';
  }
};

const getRuleSecondaryText = (listKey: RuleListKey, item: AnyRuleItem) => {
  switch (listKey) {
    case 'customIsp':
      return tt('rule.list.custom_isp');
    case 'ipGroup':
      return tt('rule.list.ipv4_group');
    case 'ipv6Group':
      return tt('rule.list.ipv6_group');
    case 'streamDomain':
      return tt('rule.subtitle.interface', { value: (item as RuleItemByKey['streamDomain']).interface || '--' });
    case 'streamIpPort':
      return (item as RuleItemByKey['streamIpPort']).type === '1' ? tt('rule.subtitle.nexthop') : tt('rule.subtitle.wan');
  }
};

const getRuleMetaItems = (listKey: RuleListKey, item: AnyRuleItem): RuleMetaItem[] => {
  switch (listKey) {
    case 'customIsp':
    case 'ipGroup':
    case 'ipv6Group':
      return [];
    case 'streamDomain':
      {
        const it = item as RuleItemByKey['streamDomain'];
      return [
        { label: tt('rule.meta.source'), value: it.srcAddrOptIpGroup || it.srcAddr || '--' },
      ];
      }
    case 'streamIpPort':
      {
        const it = item as RuleItemByKey['streamIpPort'];
      return [
        { label: tt('rule.meta.target'), value: it.type === '1' ? (it.nexthop || '--') : (it.interface || '--') },
        { label: tt('rule.meta.source'), value: it.srcAddrOptIpGroup || it.srcAddr || '--' },
      ];
      }
  }
};

const getRuleDetailText = (listKey: RuleListKey, item: AnyRuleItem) => {
  switch (listKey) {
    case 'customIsp':
    case 'ipGroup':
    case 'ipv6Group':
    case 'streamDomain':
      return (item as RuleItemByKey['customIsp']).url || '--';
    case 'streamIpPort':
      return (item as RuleItemByKey['streamIpPort']).ipGroup || '--';
  }
};

const createRuleList = <K extends RuleListKey>(listKey: K) => {
  const meta = RULE_LIST_META[listKey];
  const list = getRuleList(listKey);
  if (list.length === 0) {
    return createEmptyState(tt('rule.empty', { title: meta.title }));
  }

  const wrap = document.createElement('div');
  wrap.className = 'rule-list';

  list.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'rule-list-item';

    const body = document.createElement('div');
    body.className = 'rule-list-body';

    const top = document.createElement('div');
    top.className = 'rule-list-top';

    const heading = document.createElement('div');
    heading.className = 'min-w-0';

    const title = document.createElement('div');
    title.className = 'rule-list-title';
    title.textContent = getRulePrimaryText(listKey, item);

    const subtitle = document.createElement('div');
    subtitle.className = 'rule-list-subtitle';
    subtitle.textContent = getRuleSecondaryText(listKey, item);

    heading.appendChild(title);
    heading.appendChild(subtitle);
    top.appendChild(heading);

    const metaWrap = document.createElement('div');
    metaWrap.className = 'rule-meta-wrap';
    getRuleMetaItems(listKey, item).forEach((metaItem) => {
      const chip = document.createElement('span');
      chip.className = 'rule-meta-chip';
      chip.textContent = `${metaItem.label}: ${metaItem.value}`;
      metaWrap.appendChild(chip);
    });
    if (metaWrap.childElementCount > 0) {
      top.appendChild(metaWrap);
    }

    const detail = document.createElement('div');
    detail.className = 'rule-list-detail';
    detail.textContent = getRuleDetailText(listKey, item);

    const actions = document.createElement('div');
    actions.className = 'rule-list-actions';

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'rule-inline-btn';
    viewBtn.textContent = tt('common.view');
    viewBtn.addEventListener('click', () => openRuleEditor(listKey, index, true));

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'rule-inline-btn rule-inline-btn-primary';
    editBtn.textContent = tt('common.edit');
    editBtn.addEventListener('click', () => openRuleEditor(listKey, index, false));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'rule-inline-btn rule-inline-btn-danger';
    deleteBtn.textContent = tt('common.delete');
    deleteBtn.addEventListener('click', () => {
      if (!window.confirm(tt('confirm.delete_rule', { name: getRulePrimaryText(listKey, item) }))) return;
      const pathMap: Record<RuleListKey, string> = {
        customIsp: 'custom-isp',
        ipGroup: 'ip-group',
        ipv6Group: 'ipv6-group',
        streamDomain: 'stream-domain',
        streamIpPort: 'stream-ipport',
      };
      state.rawYaml = removeYamlSeqItem(state.rawYaml, [pathMap[listKey]], index);
      applyStateFromRawYaml();
      bindConfigFields();
      refreshDirty();
      showToast(tt('toast.rule_deleted_unsaved'), 3600);
    });

    actions.appendChild(viewBtn);
    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    body.appendChild(top);
    body.appendChild(detail);
    row.appendChild(body);
    row.appendChild(actions);
    wrap.appendChild(row);
  });

  return wrap;
};

const openRuleEditor = (listKey: RuleListKey, index: number, readonly: boolean) => {
  const list = getRuleList(listKey);
  const defaults: RuleItemByKey = {
    customIsp: { tag: '', url: '' },
    ipGroup: { tag: '', url: '' },
    ipv6Group: { tag: '', url: '' },
    streamDomain: { interface: 'wan1', srcAddr: '', srcAddrOptIpGroup: '', url: '', tag: '' },
    streamIpPort: { optTagName: '', type: '0', interface: 'wan1', nexthop: '', srcAddr: '', srcAddrOptIpGroup: '', srcAddrInv: '0', ipGroup: '', dstAddrInv: '0', prio: '0', mode: 0, ifaceband: '0', protocol: 'tcp+udp' },
  };
  const item = index >= 0 ? list[index] : defaults[listKey];
  if (!item) return;

  state.ruleEditor = { listKey, index };
  const meta = RULE_LIST_META[listKey];

  const title = byId('ruleEditorTitle');
  const subtitle = byId('ruleEditorSubtitle');
  const form = byId('ruleEditorForm');
  const saveBtn = byId('btnSaveRuleEditor') as HTMLButtonElement | null;
  const delBtn = byId('btnDeleteRuleFromModal') as HTMLButtonElement | null;

  if (!form) return;
  if (title) title.textContent = readonly ? tt('rule.editor.title.view', { title: meta.title }) : index >= 0 ? tt('rule.editor.title.edit', { title: meta.title }) : tt('rule.editor.title.create', { title: meta.title });
  if (subtitle) subtitle.textContent = readonly ? tt('rule.editor.subtitle.readonly') : tt('rule.editor.subtitle.edit');
  if (saveBtn) saveBtn.classList.toggle('hidden', readonly);
  if (delBtn) delBtn.classList.toggle('hidden', readonly || index < 0);

  const draft = structuredClone(item) as RuleDraft;
  form.innerHTML = '';

  meta.fields.forEach((field) => {
    const fieldWrap = document.createElement('label');
    fieldWrap.className = field.fullRow ? 'rule-field md:col-span-2' : 'rule-field';

    const label = document.createElement('span');
    label.className = 'rule-label';
    label.textContent = field.label;
    fieldWrap.appendChild(label);

    if (field.type === 'select') {
      const select = document.createElement('select');
      select.className = 'rule-input';
      select.disabled = readonly;
      (field.options || []).forEach((option) => {
        const opt = document.createElement('option');
        opt.value = option.value;
        opt.textContent = option.label;
        select.appendChild(opt);
      });
      select.value = String(draft[field.key] ?? '');
      select.addEventListener('change', (e) => {
        const value = (e.target as HTMLSelectElement).value;
        draft[field.key] = field.key === 'mode' ? Number(value || 0) : value;
      });
      fieldWrap.appendChild(select);
    } else if (field.type === 'toggle') {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between rounded-2xl border border-gray-200/70 bg-white/80 px-4 py-3 dark:border-gray-700 dark:bg-gray-900/60';
      const text = document.createElement('span');
      text.className = 'text-sm text-gray-700 dark:text-gray-300';
      text.textContent = draft[field.key] === '1' ? tt('common.enabled') : tt('common.disabled');
      const toggle = document.createElement('label');
      toggle.className = 'toggle-switch';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.disabled = readonly;
      input.checked = draft[field.key] === '1';
      input.addEventListener('change', (e) => {
        const checked = (e.target as HTMLInputElement).checked;
        draft[field.key] = checked ? '1' : '0';
        text.textContent = checked ? tt('common.enabled') : tt('common.disabled');
      });
      const slider = document.createElement('span');
      slider.className = 'toggle-slider';
      toggle.appendChild(input);
      toggle.appendChild(slider);
      row.appendChild(text);
      row.appendChild(toggle);
      fieldWrap.appendChild(row);
    } else {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'rule-input';
      input.placeholder = field.placeholder || '';
      input.value = String(draft[field.key] ?? '');
      input.readOnly = readonly;
      input.addEventListener('input', (e) => {
        draft[field.key] = (e.target as HTMLInputElement).value;
      });
      fieldWrap.appendChild(input);
    }

    form.appendChild(fieldWrap);
  });

  if (saveBtn) {
    saveBtn.onclick = () => {
      const pathMap: Record<RuleListKey, string> = {
        customIsp: 'custom-isp',
        ipGroup: 'ip-group',
        ipv6Group: 'ipv6-group',
        streamDomain: 'stream-domain',
        streamIpPort: 'stream-ipport',
      };
      const payloadMap: Record<RuleListKey, Record<string, string | number>> = {
        customIsp: draft,
        ipGroup: draft,
        ipv6Group: draft,
        streamDomain: {
          interface: draft.interface,
          'src-addr': draft.srcAddr,
          'src-addr-opt-ipgroup': draft.srcAddrOptIpGroup,
          url: draft.url,
          tag: draft.tag,
        },
        streamIpPort: {
          'opt-tagname': draft.optTagName,
          type: draft.type,
          interface: draft.interface,
          nexthop: draft.nexthop,
          'src-addr': draft.srcAddr,
          'src-addr-opt-ipgroup': draft.srcAddrOptIpGroup,
          'src-addr-inv': Number(draft.srcAddrInv || 0),
          'ip-group': draft.ipGroup,
          'dst-addr-inv': Number(draft.dstAddrInv || 0),
          prio: Number(draft.prio || 0),
          mode: typeof draft.mode === 'number' ? draft.mode : Number(draft.mode || 0),
          ifaceband: Number(draft.ifaceband || 0),
          protocol: draft.protocol || 'tcp+udp',
        },
      };
      state.rawYaml = upsertYamlSeqItem(state.rawYaml, [pathMap[listKey]], index, payloadMap[listKey]);
      applyStateFromRawYaml();
      bindConfigFields();
      refreshDirty();
      closeModal('ruleEditorModal');
      showToast(tt('toast.rule_updated_unsaved'), 3600);
    };
  }

  if (delBtn) {
    delBtn.onclick = () => {
      if (!window.confirm(tt('confirm.delete_rule', { name: getRulePrimaryText(listKey, item) }))) return;
      const pathMap: Record<RuleListKey, string> = {
        customIsp: 'custom-isp',
        ipGroup: 'ip-group',
        ipv6Group: 'ipv6-group',
        streamDomain: 'stream-domain',
        streamIpPort: 'stream-ipport',
      };
      state.rawYaml = removeYamlSeqItem(state.rawYaml, [pathMap[listKey]], index);
      applyStateFromRawYaml();
      bindConfigFields();
      refreshDirty();
      closeModal('ruleEditorModal');
      showToast(tt('toast.rule_deleted_unsaved'), 3600);
    };
  }

  openModal('ruleEditorModal');
};

const openRawEditor = () => {
  const value =
    state.rawFormat === 'lua'
      ? state.rawLua
      : state.rawYaml || yamlDump(toBackendPayload(state.cfg));
  setRawEditorValue(value);
  const title = byId('rawEditorTitle');
  if (title) {
    title.textContent = tt(state.rawFormat === 'lua' ? 'raw.title.lua' : 'raw.title');
  }
  const hint = byId('rawEditorHint');
  if (hint) {
    hint.textContent = tt(state.rawFormat === 'lua' ? 'raw.hint.validate.lua' : 'raw.hint.validate');
  }
};

const renderCustomIspList = () => {
  const container = byId('listCustomIsp');
  if (!container) return;
  
  container.innerHTML = '';
  if (state.cfg.customIsp.length === 0) {
    container.appendChild(createEmptyState(tt('rule.empty.custom_isp')));
    return;
  }
  container.appendChild(createRuleList('customIsp'));
};

const renderIpGroupList = () => {
  const container = byId('listIpGroup');
  if (!container) return;
  
  container.innerHTML = '';
  if (state.cfg.ipGroup.length === 0) {
    container.appendChild(createEmptyState(tt('rule.empty.ipv4_group')));
    return;
  }
  
  container.appendChild(createRuleList('ipGroup'));
};

const renderIpv6GroupList = () => {
  const container = byId('listIpv6Group');
  if (!container) return;
  
  container.innerHTML = '';
  if (state.cfg.ipv6Group.length === 0) {
    container.appendChild(createEmptyState(tt('rule.empty.ipv6_group')));
    return;
  }
  
  container.appendChild(createRuleList('ipv6Group'));
};

const renderStreamDomainList = () => {
  const container = byId('listStreamDomain');
  if (!container) return;
  
  container.innerHTML = '';
  if (state.cfg.streamDomain.length === 0) {
    container.appendChild(createEmptyState(tt('rule.empty.domain_routing')));
    return;
  }
  
  container.appendChild(createRuleList('streamDomain'));
};

const renderStreamIpPortList = () => {
  const container = byId('listStreamIpPort');
  if (!container) return;
  
  container.innerHTML = '';
  if (state.cfg.streamIpPort.length === 0) {
    container.appendChild(createEmptyState(tt('rule.empty.ip_port_routing')));
    return;
  }
  
  container.appendChild(createRuleList('streamIpPort'));
};

// ============================================
// 命令生成器 Modal
// ============================================
const initCmdModal = () => {
  // 命令参数变化时重新渲染
  ['cmdRunMode', 'cmdModule', 'cmdConfigPath', 'cmdExportPath', 'cmdCleanTag'].forEach(id => {
    byId(id)?.addEventListener('change', () => {
      renderCmd();
      persistCmdSettings();
    });
    byId(id)?.addEventListener('input', () => {
      renderCmd();
      persistCmdSettings();
    });
  });
  
  // 随机后缀切换
  qsa('.cmd-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      qsa('.cmd-toggle').forEach((b) => {
        b.classList.remove('active');
      });
      btn.classList.add('active');
      renderCmd();
      persistCmdSettings();
    });
  });
  
  // 复制命令
  byId('btnCopyCmd')?.addEventListener('click', async () => {
    const cmd = byId('cmdOut')?.textContent || '';
    try {
      await navigator.clipboard.writeText(cmd);
      showToast(tt('toast.cmd_copied'));
    } catch (err) {
      console.warn('[IKB] Failed to copy command', err);
      showToast(tt('toast.copy_failed'));
    }
  });
  
  // 保存预设
  byId('btnSavePreset')?.addEventListener('click', savePreset);
  
  restoreCmdSettings();
  renderCmd();
  renderPresets();
};

const renderCmd = () => {
  const getValue = (id: string) => {
    const el = byId(id) as HTMLInputElement | HTMLSelectElement;
    return el?.value || '';
  };
  
  const runMode = getValue('cmdRunMode');
  const module = getValue('cmdModule');
  const configPath = getValue('cmdConfigPath') || './config.yml';
  const exportPath = getValue('cmdExportPath') || '/tmp';
  const cleanTag = getValue('cmdCleanTag');
  
  const randBtn = qs('.cmd-toggle.active');
  const rand = randBtn?.getAttribute('data-value') || '1';
  
  const parts = ['./ikuai-bypass', '-r', runMode, '-c', configPath];
  
  if (runMode === 'clean') {
    if (cleanTag) parts.push('-tag', cleanTag);
  } else {
    parts.push('-m', module);
  }

  // exportPath: only meaningful for stream-domain export, but keep it explicit for CLI parity.
  // exportPath: 主要用于域名分流导出，这里保持参数可见，便于复制执行。
  if (exportPath.trim()) {
    parts.push('-exportPath', exportPath.trim());
  }

  // 只有在 url/user/pass 都齐全时才拼 -login，避免生成无效参数。
  // Only include -login when url/user/pass are all present.
  if (state.cfg.ikuaiUrl && state.cfg.username && state.cfg.password) {
    parts.push('-login', `${state.cfg.ikuaiUrl},${state.cfg.username},${state.cfg.password}`);
  }

  // random suffix switch: default is 1, only include when user turns it off.
  // 随机后缀开关：默认 1，仅在用户关闭时输出。
  if (rand !== '1') {
    parts.push('-isIpGroupNameAddRandomSuff', rand);
  }
  
  const cmdOut = byId('cmdOut');
  if (cmdOut) cmdOut.textContent = parts.join(' ');
};

const persistCmdSettings = () => {
  const getValue = (id: string) => {
    const el = byId(id) as HTMLInputElement | HTMLSelectElement;
    return el?.value || '';
  };
  
  const randBtn = qs('.cmd-toggle.active');
  
  saveJson('ikb_cmd', {
    runMode: getValue('cmdRunMode'),
    module: getValue('cmdModule'),
    exportPath: getValue('cmdExportPath'),
    cleanTag: getValue('cmdCleanTag'),
    randomSuff: randBtn?.getAttribute('data-value') || '1',
  });
};

const restoreCmdSettings = () => {
  const saved = loadJson('ikb_cmd', { runMode: 'cron', module: 'ispdomain', exportPath: '/tmp', cleanTag: 'cleanAll', randomSuff: '1' });
  
  const setValue = (id: string, value: string) => {
    const el = byId(id) as HTMLInputElement | HTMLSelectElement;
    if (el) el.value = value;
  };
  
  const runMode = (saved.runMode || '').trim();
  const allowed = new Set(['cron', 'cronAft', 'once', 'clean']);
  setValue('cmdRunMode', allowed.has(runMode) ? runMode : 'cron');
  setValue('cmdModule', saved.module);
  setValue('cmdExportPath', saved.exportPath || '/tmp');
  setValue('cmdCleanTag', saved.cleanTag);
  
  qsa('.cmd-toggle').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-value') === saved.randomSuff);
  });
};

type CmdPreset = {
  name: string;
  data: {
    runMode: string;
    module: string;
    exportPath: string;
    cleanTag: string;
    randomSuff: string;
  };
};

const savePreset = async () => {
  const presets: CmdPreset[] = loadJson('ikb_cmd_presets', []);
  if (presets.length >= 5) {
    showToast(tt('toast.preset_limit'));
    return;
  }
  
  const name = prompt(tt('preset.prompt_name'), tt('preset.default_name', { index: presets.length + 1 }));
  if (!name) return;
  
  const getValue = (id: string) => {
    const el = byId(id) as HTMLInputElement | HTMLSelectElement;
    return el?.value || '';
  };
  
  const randBtn = qs('.cmd-toggle.active');
  
  presets.push({
    name,
    data: {
      runMode: getValue('cmdRunMode'),
      module: getValue('cmdModule'),
      exportPath: getValue('cmdExportPath'),
      cleanTag: getValue('cmdCleanTag'),
      randomSuff: randBtn?.getAttribute('data-value') || '1',
    }
  });
  
  saveJson('ikb_cmd_presets', presets);
  renderPresets();
  showToast(tt('toast.preset_saved'));
};

const renderPresets = () => {
  const container = byId('presetList');
  if (!container) return;
  
  const presets: CmdPreset[] = loadJson('ikb_cmd_presets', []);
  
  if (presets.length === 0) {
    container.innerHTML = `<div class="text-sm text-gray-700 dark:text-gray-300 italic">${tt('cmd.presets.empty')}</div>`;
    return;
  }
  
  container.innerHTML = '';
  presets.forEach((preset, index) => {
    const div = document.createElement('div');
    div.className = 'glass-card rounded-xl p-3 flex items-center justify-between';
    div.innerHTML = `
      <span class="text-sm font-medium text-gray-700 dark:text-gray-300">${preset.name}</span>
      <div class="flex gap-2">
        <button class="text-xs text-primary-700 dark:text-primary-300 font-semibold px-2 py-1" data-load="${index}">${tt('common.load')}</button>
        <button class="text-xs text-red-700 dark:text-red-300 font-semibold px-2 py-1" data-del="${index}">${tt('common.delete')}</button>
      </div>
    `;
    
    div.querySelector('[data-load]')?.addEventListener('click', () => {
      const setValue = (id: string, value: string) => {
        const el = byId(id) as HTMLInputElement | HTMLSelectElement;
        if (el) el.value = value;
      };
      
      setValue('cmdRunMode', preset.data.runMode);
      setValue('cmdModule', preset.data.module);
      setValue('cmdExportPath', preset.data.exportPath || '/tmp');
      setValue('cmdCleanTag', preset.data.cleanTag);
      
      qsa('.cmd-toggle').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-value') === preset.data.randomSuff);
      });
      
      renderCmd();
      showToast(tt('toast.preset_loaded'));
    });
    
    div.querySelector('[data-del]')?.addEventListener('click', () => {
      if (!window.confirm(tt('confirm.delete_preset', { name: preset.name }))) return;
      presets.splice(index, 1);
      saveJson('ikb_cmd_presets', presets);
      renderPresets();
      showToast(tt('toast.preset_deleted'));
    });
    
    container.appendChild(div);
  });
};

// ============================================
// 后端数据加载
// ============================================
const loadBackend = async () => {
  try {
    const meta = await bridge.getConfigMeta();
    const parsed = fromBackendMeta(meta);
    configMissingDetected = !parsed.rawText.trim();

    state.cfg = parsed.cfg;
    state.confPath = parsed.confPath;
    state.configFormat = parsed.confFormat;
    state.rawFormat = parsed.confFormat;
    state.rawLua = parsed.confFormat === 'lua' ? parsed.rawText : '';
    state.rawYaml =
      parsed.confFormat === 'yaml' && parsed.rawText.trim()
        ? parsed.rawText
        : yamlDumpValue(parsed.configValue ?? toBackendPayload(parsed.cfg));
    state.initialRawYaml = state.rawYaml;
    markConfigSaved();
    applyStateFromRawYaml();
    bindConfigFields();
    renderCmd();
    updateConfigFileInfo();
    if (state.selectedConfigTab === 'raw') {
      openRawEditor();
    }

    // 更新配置路径显示
    const cmdConfigPath = byId('cmdConfigPath') as HTMLInputElement;
    if (cmdConfigPath) cmdConfigPath.value = state.confPath || './config.yml';

    // 更新副标题
    const subtitle = byId('subtitle');
    if (subtitle) subtitle.textContent = (await bridge.isTauriReady()) ? tt('about.runtime.tauri') : tt('about.runtime.web');

    // 配置文件缺失/为空时，提示用户通过远程载入模板初始化。
    // When config is missing/empty, guide user to load a template remotely.
    if (configMissingDetected && (await bridge.isTauriReady()) && !configMissingPrompted) {
      configMissingPrompted = true;
      setRemoteTemplateTip(tt('remote.template_tip.init'));
      const remoteUrlInput = byId('remoteUrl') as HTMLInputElement | null;
      if (remoteUrlInput && !remoteUrlInput.value.trim()) {
        remoteUrlInput.value = DEFAULT_REMOTE_TEMPLATE_URL;
      }

      captureRemoteInitialUrl();
      openModal('remoteConfigModal');
    }

  } catch (err) {
    showToast(tt('toast.load_config_failed', { message: getErrorMessage(err) }));
  }
};

// ============================================
// 初始化
// ============================================
const initLanguageToggle = () => {
  const btn = byId('langToggle') as HTMLButtonElement | null;
  if (!btn) return;

  const refresh = () => {
    const lang = getLanguage();
    btn.textContent = lang === 'en' ? tt('lang.short_en') : tt('lang.short_zh');
    const hint = t('lang.toggle_hint');
    const title = lang === 'en' ? `${t('lang.en')} - ${hint}` : `${t('lang.zh')} - ${hint}`;
    btn.title = title;
    btn.setAttribute('aria-label', title);
  };

  refresh();
  btn.addEventListener('click', () => {
    const next = toggleLanguage();
    refresh();
    showToast(next === 'en' ? t('toast.switch_lang_en') : t('toast.switch_lang_zh'));
    // 语言切换后，刷新动态区域文案
    void updateStatus();
    updateRunModeUI();
    updateCronButton();

    const accBtn = byId('btnToggleBasicConfig');
    const accLabel = byId('basicConfigToggleLabel');
    if (accBtn && accLabel) {
      const open = accBtn.getAttribute('aria-expanded') === 'true';
      accLabel.textContent = open ? t('common.collapse') : t('common.expand');
    }

    // About modal 动态字段刷新（运行环境/配置路径等）
    // Refresh dynamic fields in About modal (runtime/config path).
    const aboutModal = byId('aboutModal');
    if (aboutModal && !aboutModal.classList.contains('hidden')) {
      void syncAboutModalInfo();
    }

    syncStopCronModalFromStatus(state.lastRuntimeStatus);
    if (configDirty) renderSaveHint('dirty');
    renderPresets();
    bindConfigFields();
  });
};

const init = async () => {
  // 初始化语言（需早于主题/DOM 文案更新）
  initLanguage();
  initLanguageToggle();
  initHostContext();

  // 初始化主题
  initTheme();
  initMainTabs();
  initConfigSubTabs();
  initRunModeSelection();
  
  // 初始化模块选择
  initModuleSelection();
  
  // 初始化快速操作
  initQuickActions();
  
  // 初始化 Modal
  initConfigModal();
  initStopCronModal();
  initAboutModal();
  initProxyModal();
  initCmdModal();
  initModalEscape();
  initConfirmModal();
  
  // 启动状态更新（不依赖后端数据加载，保证 UI 始终可交互）
  // Status polling is independent — ensures UI stays interactive even if IPC fails
  updateStatus();
  statusTimer = setInterval(updateStatus, 1500);
  
  // 后端数据和日志流的加载允许失败，不阻塞 UI
  // Backend data + log stream: non-blocking, UI must remain interactive on failure
  try {
    await loadBackend();
  } catch (err) {
    console.warn('[IKB] loadBackend failed, UI remains usable', err);
    showToast(tt('toast.load_config_failed_simple'));
  }

  // Tauri App branding
  // 主标题保持 iKuai Bypass，副标题显示 dev.leiyanhui.com
  // Keep main title as iKuai Bypass; show dev.leiyanhui.com as subtitle.
  try {
    if (await bridge.isTauriReady()) {
      if (standaloneMode) document.title = BRAND.appTitle;
      const h1 = byId('appTitle');
      if (h1) h1.textContent = BRAND.appTitle;
      // 更新副标题
    const subtitle = byId('subtitle');
      if (subtitle) {
        subtitle.textContent = BRAND.tauriSubtitle;
        // 锁定品牌文案，避免语言切换覆盖。
        // Lock branding so language switch won't overwrite it.
        (subtitle as HTMLElement).dataset.brandLock = '1';
      }
    }
  } catch {
    // ignore
  }
  
  try {
    await loadInitialLogs();
  } catch (err) {
    console.warn('[IKB] loadInitialLogs failed', err);
  }
  
  // 启动日志流
  startLogStream();
  
  // Cron 输入同步
  const cronInput = byId('cronInput') as HTMLInputElement;
  if (cronInput && state.cfg.cron) {
    cronInput.value = state.cfg.cron;
  }
  cronInput?.addEventListener('input', () => {
    state.cfg.cron = cronInput.value;
    state.rawYaml = updateYamlPaths(state.rawYaml, [{ path: ['cron'], value: cronInput.value }]);
    const inline = byId('cfgCronInline') as HTMLInputElement | null;
    if (inline) inline.value = cronInput.value;
    refreshDirty();
  });
  getRawEditorTextarea()?.addEventListener('input', () => {
    configDirty = getRawEditorValue() !== savedRawYaml;
    renderSaveHint(configDirty ? 'dirty' : 'clean');
  });
  if (standaloneMode) {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!configDirty) return;
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    cleanups.push(() => window.removeEventListener('beforeunload', onBeforeUnload));
  }
  
  console.log('iKuai Bypass App initialized');
};

export const startApp = async (el: HTMLElement, ctx: Partial<MountContext>): Promise<void> => {
  if (rootEl) stopApp();
  rootEl = el;
  currentCtx = { ...ctx };
  hostMode = !!ctx.apiBase || !!legacyPluginApiBase();
  standaloneMode = !hostMode;
  configureBridge({
    apiBase: ctx.apiBase,
    ...('authToken' in ctx ? { authToken: ctx.authToken ?? null } : {}),
  });
  setLanguageRoot(el);
  try {
    await init();
  } catch (err) {
    console.error(err);
    showToast(tt('toast.init_failed', { message: getErrorMessage(err) }));
  }
};

export const updateApp = (ctx: Partial<MountContext>): void => {
  if (!rootEl) return;
  const prevApiBase = currentCtx.apiBase;
  const prevToken = currentCtx.authToken;
  currentCtx = { ...currentCtx, ...ctx };
  hostMode = !!currentCtx.apiBase || !!legacyPluginApiBase();
  standaloneMode = !hostMode;
  configureBridge({
    apiBase: currentCtx.apiBase,
    ...('authToken' in currentCtx ? { authToken: currentCtx.authToken ?? null } : {}),
  });
  if (rootEl && hostMode) rootEl.dataset.fileuniPlugin = '1';
  applyHostContext(ctx.theme, ctx.locale);
  if (prevApiBase !== currentCtx.apiBase || prevToken !== currentCtx.authToken) {
    void updateStatus();
    void loadBackend();
    void startLogStream();
  }
};

export const stopApp = (): void => {
  if (statusTimer) clearInterval(statusTimer);
  statusTimer = null;
  if (state.streamReconnectTimer) clearTimeout(state.streamReconnectTimer);
  state.streamReconnectTimer = null;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = null;
  if (state.unlistenLogs) {
    try {
      state.unlistenLogs();
    } catch (err) {
      console.warn('[IKB] Failed to unlisten logs', err);
    }
    state.unlistenLogs = null;
  }
  cleanups.forEach((fn) => fn());
  cleanups = [];
  if (standaloneMode) {
    document.body.style.overflow = '';
    document.documentElement.classList.remove('dark', 'light');
    delete document.documentElement.dataset.theme;
  }
  configureBridge(null);
  setLanguageRoot(null);
  Object.assign(state, {
    cfg: defaultUiConfig(),
    rawYaml: '',
    confPath: '',
    selectedModule: 'ispdomain',
    selectedRunMode: 'once',
    selectedConfigTab: 'visual',
    isRunning: false,
    isCronRunning: false,
    lastRuntimeStatus: null,
    unlistenLogs: null,
    streamReconnectTimer: null,
    ruleEditor: null,
    rawEditorTextarea: null,
  });
  configMissingDetected = false;
  configMissingPrompted = false;
  remoteInitialUrl = '';
  hostTheme = null;
  savedRawYaml = '';
  configDirty = false;
  saveInFlight = false;
  runActionInFlight = false;
  statusConnected = false;
  currentCtx = {};
  hostMode = false;
  standaloneMode = true;
  if (rootEl) rootEl.innerHTML = '';
  rootEl = null;
};
