import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bridge } from './bridge';

describe('bridge transport routing', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, '__TAURI__', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'location', {
      value: {
        protocol: 'http:',
        hostname: 'localhost',
      },
      configurable: true,
      writable: true,
    });
  });

  it('uses web fetch path when tauri is unavailable', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          running: false,
          cron_running: false,
          cron_expr: '',
          module: 'iip',
          last_run_at: '',
          next_run_at: '',
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const st = await bridge.runtimeStatus();
    expect(st.running).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith('/api/runtime/status', expect.any(Object));
  });

  it('uses tauri invoke path when tauri global is ready', async () => {
    const invoke = vi.fn(async () => ({
      running: true,
      cron_running: true,
      cron_expr: '*/5 * * * *',
      module: 'ii',
      last_run_at: 'x',
      next_run_at: 'y',
    }));

    Object.defineProperty(globalThis, '__TAURI__', {
      value: {
        core: { invoke },
      },
      configurable: true,
      writable: true,
    });

    const st = await bridge.runtimeStatus();
    expect(st.running).toBe(true);
    expect(invoke).toHaveBeenCalledWith('runtime_status', {});
  });
});

import { apiUrl, configureBridge, fileUniPluginApiBase } from './bridge';

describe('bridge mount context', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, '__TAURI__', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'location', {
      value: {
        protocol: 'http:',
        hostname: 'localhost',
        pathname: '/',
      },
      configurable: true,
      writable: true,
    });
  });

  it('routes requests through ctx apiBase with ctx auth token', async () => {
    configureBridge({
      apiBase: '/api/v1/plugins/com.fileuni.ikuai-bypass/api',
      authToken: 'ctx-token',
    });
    expect(fileUniPluginApiBase()).toBe('/api/v1/plugins/com.fileuni.ikuai-bypass/api');
    expect(apiUrl('/api/config')).toBe('/api/v1/plugins/com.fileuni.ikuai-bypass/api/config');
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          running: false,
          cron_running: false,
          cron_expr: '',
          module: 'iip',
          last_run_at: '',
          next_run_at: '',
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    await bridge.runtimeStatus();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/plugins/com.fileuni.ikuai-bypass/api/runtime/status',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer ctx-token' }),
      }),
    );
    configureBridge(null);
  });

  it('keeps standalone paths when ctx apiBase is empty', async () => {
    configureBridge({ apiBase: '', authToken: null });
    expect(fileUniPluginApiBase()).toBe('');
    expect(apiUrl('/api/config')).toBe('/api/config');
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          running: false,
          cron_running: false,
          cron_expr: '',
          module: 'iip',
          last_run_at: '',
          next_run_at: '',
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    await bridge.runtimeStatus();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/runtime/status',
      expect.objectContaining({
        headers: expect.not.objectContaining({ Authorization: expect.anything() }),
      }),
    );
    configureBridge(null);
  });

  it('streams logs through ctx apiBase with ctx auth token', async () => {
    configureBridge({
      apiBase: '/api/v1/plugins/com.fileuni.ikuai-bypass/api',
      authToken: 'stream-token',
    });
    const fetchMock = vi.fn(async () => {
      return new Response('data: {"ts":"t","module":"m","tag":"x","level":"info","detail":"hi"}\n\n', {
        status: 200,
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const records: unknown[] = [];
    const unlisten = await bridge.listenLogs((rec) => records.push(rec));
    await new Promise((resolve) => setTimeout(resolve, 20));
    unlisten();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/plugins/com.fileuni.ikuai-bypass/api/runtime/logs/stream',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer stream-token' }),
      }),
    );
    expect(records).toHaveLength(1);
    configureBridge(null);
  });
});
