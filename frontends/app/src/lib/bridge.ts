type JsonValue = null | boolean | number | string | JsonValue[] | { [k: string]: JsonValue };
type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
type TauriEvent = {
  listen?: (event: string, cb: (ev: { payload?: unknown }) => void) => Promise<() => void>;
};
type TauriCore = {
  invoke?: TauriInvoke;
};
type TauriGlobal = {
  core?: TauriCore;
  event?: TauriEvent;
};

function readTauriGlobal(): TauriGlobal | undefined {
  return (globalThis as typeof globalThis & { __TAURI__?: TauriGlobal }).__TAURI__;
}

function isLikelyTauriContext(): boolean {
  if (readTauriGlobal()?.core?.invoke) return true;
  const { protocol, hostname } = globalThis.location;
  return protocol === 'tauri:' || hostname === 'tauri.localhost' || hostname.endsWith('.tauri.localhost');
}

let tauriReadyPromise: Promise<TauriGlobal | null> | null = null;

async function waitForTauriGlobal(timeoutMs = 6000, intervalMs = 50): Promise<TauriGlobal | null> {
  const current = readTauriGlobal();
  if (current?.core?.invoke) return current;
  if (!isLikelyTauriContext()) return null;
  if (tauriReadyPromise) return await tauriReadyPromise;

  tauriReadyPromise = (async () => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const tauri = readTauriGlobal();
      if (tauri?.core?.invoke) return tauri;
      await new Promise((resolve) => globalThis.setTimeout(resolve, intervalMs));
    }
    console.warn('[IKB] waitForTauriGlobal: timed out after', timeoutMs, 'ms');
    return null;
  })();

  try {
    return await tauriReadyPromise;
  } finally {
    tauriReadyPromise = null;
  }
}

async function isTauriReady(): Promise<boolean> {
  return !!(await waitForTauriGlobal());
}

export type RuntimeStatus = {
  running: boolean;
  cron_running: boolean;
  cron_expr: string;
  module: string;
  last_run_at: string;
  next_run_at: string;
};

export type LogRecord = {
  ts: string;
  module: string;
  tag: string;
  level: string;
  detail: string;
};

export type TestResult = {
  ok: boolean;
  message: string;
};

export type DiagnosticsReport = {
  generated_at: string;
  text: string;
};

export type GithubRelease = {
  tag_name: string;
  name?: string | null;
  prerelease: boolean;
  draft: boolean;
  html_url: string;
  published_at?: string | null;
  created_at?: string | null;
};

export type ProxyConfig = {
  mode: 'custom' | 'system' | 'smart';
  url: string;
  user: string;
  pass: string;
};

export type ConfigFormat = 'yaml' | 'lua';

export type SaveConfigResult = {
  conf_path: string;
  conf_format: string;
  converted_from_lua: boolean;
};

export type ConfigMeta = {
  conf_path: string;
  conf_format?: string;
  raw_text?: string;
  raw_yaml?: string;
  config_value?: JsonValue;
  // Backend may include extra keys; allow missing values.
  // 后端可能包含额外字段；这里允许缺省值。
  [k: string]: JsonValue | undefined;
};

type UnlistenFn = () => void;

function isTauri(): boolean {
  return !!readTauriGlobal()?.core?.invoke;
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const t = await waitForTauriGlobal();
  if (!t?.core?.invoke) throw new Error(`Tauri IPC not available (cmd: ${cmd})`);
  return await t.core.invoke(cmd, args || {});
}

export type MountContext = {
  theme: 'light' | 'dark';
  locale: string;
  apiBase: string;
  pluginId: string;
  authToken: string | null;
};

type BridgeConfig = {
  apiBase?: string;
  authToken?: string | null;
};

let bridgeConfig: BridgeConfig | null = null;

export function configureBridge(config: BridgeConfig | null): void {
  bridgeConfig = config;
}

export function legacyPluginApiBase(): string {
  const match = globalThis.location?.pathname?.match(/^\/api\/v1\/plugins\/([^/]+)\/ui(?:\/|$)/);
  return match ? `/api/v1/plugins/${match[1]}/api` : '';
}

export function fileUniPluginApiBase(): string {
  if (bridgeConfig && bridgeConfig.apiBase !== undefined) {
    return bridgeConfig.apiBase.replace(/\/+$/, '');
  }
  return legacyPluginApiBase();
}

export function apiUrl(path: string): string {
  const base = fileUniPluginApiBase();
  return base && path.startsWith('/api/') ? base + path.slice(4) : path;
}

function pluginAuthHeaders(): Record<string, string> {
  if (!fileUniPluginApiBase()) return {};
  if (bridgeConfig && 'authToken' in bridgeConfig) {
    const token = bridgeConfig.authToken;
    return typeof token === 'string' && token ? { Authorization: 'Bearer ' + token } : {};
  }
  try {
    const raw = globalThis.localStorage.getItem('fileuni-auth');
    const parsed = raw ? JSON.parse(raw) : null;
    const token = parsed?.state?.currentUserData?.access_token;
    return typeof token === 'string' && token ? { Authorization: 'Bearer ' + token } : {};
  } catch {
    return {};
  }
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const r = await fetch(apiUrl(url), {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...pluginAuthHeaders(),
      ...(options?.headers || {}),
    },
  });
  if (!r.ok) throw new Error(await r.text());
  return await r.json();
}

export const bridge = {
  isTauri,

  async isTauriReady(): Promise<boolean> {
    return await isTauriReady();
  },

  async getConfigMeta(): Promise<ConfigMeta> {
    if (await isTauriReady()) return await tauriInvoke<ConfigMeta>('get_config_meta');
    return await fetchJson<ConfigMeta>('/api/config');
  },

  async getEmbeddedDefaultConfig(): Promise<string> {
    if (await isTauriReady()) return await tauriInvoke<string>('get_embedded_default_config');
    const r = await fetch(apiUrl('/api/config/default'), {
      headers: {
        'content-type': 'text/plain',
        ...pluginAuthHeaders(),
      },
    });
    const text = await r.text().catch(() => '');
    if (!r.ok) throw new Error(text || 'HTTP ' + r.status + ' ' + r.statusText);
    return text;
  },

  async saveConfig(text: string, format: ConfigFormat): Promise<SaveConfigResult> {
    if (await isTauriReady()) {
      return await tauriInvoke<SaveConfigResult>('save_config', {
        text,
        format,
      });
    }
    return await fetchJson<SaveConfigResult>('/api/save-config', {
      method: 'POST',
      body: JSON.stringify({ text, format }),
    });
  },

  async parseConfig(text: string, format: ConfigFormat): Promise<ConfigMeta> {
    if (await isTauriReady()) {
      return await tauriInvoke<ConfigMeta>('parse_config', {
        text,
        format,
      });
    }
    return await fetchJson<ConfigMeta>('/api/config/parse', {
      method: 'POST',
      body: JSON.stringify({ text, format }),
    });
  },

  async runtimeStatus(): Promise<RuntimeStatus> {
    if (await isTauriReady()) return await tauriInvoke<RuntimeStatus>('runtime_status');
    return await fetchJson<RuntimeStatus>('/api/runtime/status');
  },

  async runtimeRunOnce(module: string): Promise<boolean> {
    if (await isTauriReady()) return await tauriInvoke<boolean>('runtime_run_once', { module });
    const r = await fetchJson<{ started: boolean }>('/api/runtime/run-once', {
      method: 'POST',
      body: JSON.stringify({ module }),
    });
    return !!r.started;
  },

  async runtimeCronStart(expr: string, module: string): Promise<void> {
    if (await isTauriReady()) {
      await tauriInvoke<void>('runtime_cron_start', { expr, module });
      return;
    }
    await fetchJson('/api/runtime/cron/start', {
      method: 'POST',
      body: JSON.stringify({ expr, module }),
    });
  },

  async runtimeCronStop(): Promise<void> {
    if (await isTauriReady()) {
      await tauriInvoke<void>('runtime_cron_stop');
      return;
    }
    await fetchJson('/api/runtime/cron/stop', { method: 'POST' });
  },

  async runtimeStop(): Promise<void> {
    if (await isTauriReady()) {
      await tauriInvoke<void>('runtime_stop');
      return;
    }
    await fetchJson('/api/runtime/stop', { method: 'POST' });
  },

  async runtimeClean(clean_tag: string): Promise<void> {
    if (await isTauriReady()) {
      await tauriInvoke<void>('runtime_clean', { cleanTag: clean_tag });
      return;
    }
    await fetchJson('/api/runtime/clean', {
      method: 'POST',
      body: JSON.stringify({ clean_tag }),
    });
  },

  async runtimeTailLogs(tail: number): Promise<LogRecord[]> {
    if (await isTauriReady()) return await tauriInvoke<LogRecord[]>('runtime_tail_logs', { tail });
    return await fetchJson<LogRecord[]>(`/api/runtime/logs?tail=${tail}`);
  },

  async testIkuaiLogin(baseUrl: string, username: string, password: string, ignoreCert = false): Promise<TestResult> {
    if (await isTauriReady()) {
      return await tauriInvoke<TestResult>('test_ikuai_login', {
        req: {
          baseUrl,
          username,
          password,
          ignoreCert,
        },
      });
    }
    return await fetchJson<TestResult>('/api/test/ikuai-login', {
      method: 'POST',
      body: JSON.stringify({ baseUrl, username, password, ignore_cert: ignoreCert }),
    });
  },

  async testGithubProxy(githubProxy: string): Promise<TestResult> {
    if (await isTauriReady()) {
      return await tauriInvoke<TestResult>('test_github_proxy', {
        req: {
          githubProxy,
        },
      });
    }
    return await fetchJson<TestResult>('/api/test/github-proxy', {
      method: 'POST',
      body: JSON.stringify({ githubProxy }),
    });
  },

  async fetchGithubReleases(proxy: ProxyConfig): Promise<GithubRelease[]> {
    if (await isTauriReady()) {
      return await tauriInvoke<GithubRelease[]>('fetch_github_releases', { proxy });
    }
    return await fetchJson<GithubRelease[]>('/api/github/releases', {
      method: 'POST',
      body: JSON.stringify({ proxy }),
    });
  },

  async diagnosticsReport(): Promise<DiagnosticsReport> {
    if (await isTauriReady()) {
      return await tauriInvoke<DiagnosticsReport>('diagnostics_report');
    }
    return await fetchJson<DiagnosticsReport>('/api/diagnostics/report');
  },

  async listenLogs(onRecord: (rec: LogRecord) => void, onError?: (err?: unknown) => void): Promise<UnlistenFn> {
    if (await isTauriReady()) {
      const t = await waitForTauriGlobal();
      if (!t?.event?.listen) throw new Error('Tauri event bridge is not available');
      const unlisten = await t.event.listen('ikb://log', (ev) => {
        const rec = ev?.payload;
        if (rec && typeof rec === 'object') onRecord(rec as LogRecord);
      });
      return () => {
        try {
          unlisten();
        } catch (err) {
          console.warn('[IKB] Failed to unlisten Tauri logs', err);
        }
      };
    }

    if (fileUniPluginApiBase()) {
      const controller = new AbortController();
      void (async () => {
        try {
          const r = await fetch(apiUrl('/api/runtime/logs/stream'), {
            headers: pluginAuthHeaders(),
            signal: controller.signal,
          });
          if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);
          const reader = r.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const parts = buffer.split('\n\n');
            buffer = parts.pop() || '';
            for (const part of parts) {
              const line = part.split('\n').find((item) => item.startsWith('data:'));
              if (!line) continue;
              try {
                onRecord(JSON.parse(line.slice(5).trim()) as LogRecord);
              } catch (err) {
                console.warn('[IKB] Failed to parse log event', err);
              }
            }
          }
        } catch (err) {
          if (!controller.signal.aborted && onError) onError(err);
        }
      })();
      return () => controller.abort();
    }

    const es = new EventSource(apiUrl('/api/runtime/logs/stream'));
    es.onmessage = (ev) => {
      try {
        const rec = JSON.parse(ev.data) as LogRecord;
        onRecord(rec);
      } catch (err) {
        console.warn('[IKB] Failed to parse log event', err);
      }
    };
    es.onerror = (err) => {
      if (onError) onError(err);
    };

    return () => {
      try {
        es.close();
      } catch (err) {
        console.warn('[IKB] Failed to close EventSource', err);
      }
    };
  },

  async fetchRemoteConfig(url: string, proxy: ProxyConfig, githubProxy: string): Promise<string> {
    if (await isTauriReady()) {
      return await tauriInvoke<string>('fetch_remote_config', {
        url,
        proxy,
        githubProxy,
      });
    }
    const r = await fetch(apiUrl('/api/remote/fetch'), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...pluginAuthHeaders(),
      },
      body: JSON.stringify({ url, proxy, githubProxy }),
    });
    const text = await r.text().catch(() => '');
    if (!r.ok) throw new Error(text || 'HTTP ' + r.status + ' ' + r.statusText);
    return text;
  },
};
