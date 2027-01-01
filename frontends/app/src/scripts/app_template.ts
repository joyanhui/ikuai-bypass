export const APP_TEMPLATE = `
    <div class="ikb-bg-decor pointer-events-none fixed inset-0 overflow-hidden">
      <div class="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-gradient-to-br from-primary-400/20 to-accent-cyan/20 blur-3xl dark:from-primary-600/10 dark:to-accent-cyan/10"></div>
      <div class="absolute top-1/2 -left-20 h-60 w-60 rounded-full bg-gradient-to-br from-accent-purple/20 to-accent-rose/20 blur-3xl dark:from-accent-purple/10 dark:to-accent-rose/10"></div>
      <div class="absolute right-1/4 -bottom-20 h-72 w-72 rounded-full bg-gradient-to-br from-accent-emerald/20 to-accent-cyan/20 blur-3xl dark:from-accent-emerald/10 dark:to-accent-cyan/10"></div>
    </div>

    <header class="fixed top-0 left-0 right-0 z-40 border-b border-white/20 bg-white/70 backdrop-blur-xl transition-all duration-300 dark:border-gray-800/50 dark:bg-gray-950/70">
      <div class="mx-auto max-w-6xl px-4 ikb-header-pad">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-accent-cyan shadow-lg shadow-primary-500/25">
              <svg class="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h1 id="appTitle" class="bg-gradient-to-r from-gray-900 to-gray-800 bg-clip-text text-lg font-bold text-transparent dark:from-white dark:to-gray-200">iKuai Bypass</h1>
              <p class="text-xs text-gray-700 dark:text-gray-300" id="subtitle" data-i18n="app.subtitle">智能分流管理</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button
              id="langToggle"
              type="button"
              class="flex h-10 items-center justify-center rounded-2xl bg-white/70 px-3 text-sm font-semibold text-gray-700 ring-1 ring-black/15 backdrop-blur transition-all duration-200 active:scale-95 hover:bg-white dark:bg-gray-900/60 dark:text-gray-200 dark:ring-white/25 dark:hover:bg-gray-900"
              aria-label="切换语言"
              title="切换语言"
            >
              中
            </button>

            <button
              id="themeToggle"
              type="button"
              class="group relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white/70 text-gray-700 ring-1 ring-black/15 backdrop-blur transition-all duration-200 active:scale-95 hover:bg-white dark:bg-gray-900/60 dark:text-gray-200 dark:ring-white/25 dark:hover:bg-gray-900"
              aria-label="切换主题"
              title="切换主题"
            >
              <svg class="theme-icon theme-icon-auto h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v2m0 14v2m9-9h-2M5 12H3m14.364 6.364l-1.414-1.414M7.05 7.05L5.636 5.636m12.728 0L16.95 7.05M7.05 16.95l-1.414 1.414" />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8a4 4 0 100 8 4 4 0 000-8z" />
              </svg>
              <svg class="theme-icon theme-icon-light h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <svg class="theme-icon theme-icon-dark h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            </button>

            <button
              id="proxyBtn"
              type="button"
              class="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/70 text-gray-700 ring-1 ring-black/15 backdrop-blur transition-all duration-200 active:scale-95 hover:bg-white dark:bg-gray-900/60 dark:text-gray-200 dark:ring-white/25 dark:hover:bg-gray-900"
              aria-label="代理设置"
              title="代理设置"
              data-i18n-aria-label="proxy.btn"
              data-i18n-title="proxy.btn"
            >
              <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M10.343 3.94c.09-.542.56-.94 1.11-.94h1.094c.55 0 1.02.398 1.11.94l.149.894c.07.424.37.776.784.93.52.195 1.004.444 1.44.74.36.245.825.27 1.205.07l.846-.49c.47-.271 1.08-.192 1.46.188l.773.774c.38.38.46.99.188 1.46l-.49.846c-.2.38-.175.845.07 1.205.296.436.545.92.74 1.44.154.414.506.714.93.784l.894.149c.542.09.94.56.94 1.11v1.094c0 .55-.398 1.02-.94 1.11l-.894.149c-.424.07-.776.37-.93.784-.195.52-.444 1.004-.74 1.44-.245.36-.27.825-.07 1.205l.49.846c.271.47.192 1.08-.188 1.46l-.774.773c-.38.38-.99.46-1.46.188l-.846-.49c-.38-.2-.845-.175-1.205.07-.436.296-.92.545-1.44.74-.414.154-.714.506-.784.93l-.149.894c-.09.542-.56.94-1.11.94h-1.094c-.55 0-1.02-.398-1.11-.94l-.149-.894c-.07-.424-.37-.776-.784-.93-.52-.195-1.004-.444-1.44-.74-.36-.245-.825-.27-1.205-.07l-.846.49c-.47.271-1.08.192-1.46-.188l-.773-.774c-.38-.38-.46-.99-.188-1.46l.49-.846c.2-.38.175-.845-.07-1.205-.296-.436-.545-.92-.74-1.44-.154-.414-.506-.714-.93-.784l-.894-.149c-.542-.09-.94-.56-.94-1.11v-1.094c0-.55.398-1.02.94-1.11l.894-.149c.424-.07.776-.37.93-.784.195-.52.444-1.004.74-1.44.245-.36.27-.825.07-1.205l-.49-.846c-.271-.47-.192-1.08.188-1.46l.774-.773c.38-.38.99-.46 1.46-.188l.846.49c.38.2.845.175 1.205-.07.436-.296.92-.545 1.44-.74.414-.154.714-.506.784-.93l.149-.894z"
                />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>

            <button
              id="aboutBtn"
              type="button"
              class="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/70 text-gray-700 ring-1 ring-black/15 backdrop-blur transition-all duration-200 active:scale-95 hover:bg-white dark:bg-gray-900/60 dark:text-gray-200 dark:ring-white/25 dark:hover:bg-gray-900"
              aria-label="关于"
              title="关于"
              data-i18n-aria-label="about.btn"
              data-i18n-title="about.btn"
            >
              <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20 10 10 0 000-20z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </header>

    <main class="relative z-10 mx-auto max-w-6xl px-4 ikb-main-pad pb-24">
      <div class="mb-6">
        <div class="glass-card rounded-2xl p-2">
          <div class="grid grid-cols-3 gap-2" id="mainTabGrid">
            <button class="main-tab active" data-tab="runtime" data-i18n="tabs.runtime">运行模式</button>
            <button class="main-tab" data-tab="config" data-i18n="tabs.config">配置助手</button>
            <button class="main-tab" data-tab="cmd" data-i18n="tabs.cmd">命令生成器</button>
          </div>
        </div>
      </div>

      <section class="tab-panel" data-tab-panel="runtime">
        <div class="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <div class="glass-card relative overflow-hidden rounded-3xl p-6">
            <div class="absolute top-0 right-0 -mt-10 -mr-10 h-32 w-32 rounded-full bg-gradient-to-br from-primary-500/10 to-accent-cyan/10 blur-2xl"></div>
            <div class="relative space-y-6">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div class="text-sm font-medium text-gray-700 dark:text-gray-300" data-i18n="status.title">运行状态</div>
                  <div id="mainStatus" class="mt-1 text-3xl font-bold text-gray-900 dark:text-white">--</div>
                  <p id="subStatus" class="mt-1 text-sm text-gray-700 dark:text-gray-300" data-i18n="status.connecting">正在连接服务...</p>
                </div>
                <div class="flex flex-col items-end gap-3">
                  <span id="statusBadge" class="flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                    <span class="h-2 w-2 rounded-full bg-gray-400 animate-pulse"></span>
                    <span data-i18n="common.loading">加载中...</span>
                  </span>
                  <button id="btnReconnect" type="button" class="hidden rounded-2xl border border-amber-700/60 bg-amber-100 px-4 py-2 text-sm font-bold text-amber-900 transition hover:bg-amber-200 dark:border-amber-400/70 dark:bg-amber-500/20 dark:text-amber-200 dark:hover:bg-amber-500/30" data-i18n="status.reconnect">重新连接</button>
                  <button id="btnRunAction" type="button" class="rounded-2xl bg-primary-600 px-5 py-3 text-sm font-bold text-white shadow-xl shadow-primary-600/30 transition-all active:scale-[0.98] hover:bg-primary-700" data-i18n="runtime.action.run_once">执行一次</button>
                </div>
              </div>

              <div class="space-y-3">
                <div class="flex items-center justify-between">
                  <h2 class="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="runtime.runmode.title">运行模式</h2>
                </div>
                <div class="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" id="runModeGrid">
                  <button type="button" class="run-mode-chip active" data-run-mode="once" aria-pressed="true">
                    <span class="block text-base font-semibold" data-i18n="runtime.runmode.once_code">执行一次</span>
                    <span class="mt-1 block text-sm text-gray-700 dark:text-gray-300" data-i18n="runtime.runmode.once_desc">马上执行一次，执行完就停（once）</span>
                  </button>
                  <button type="button" class="run-mode-chip" data-run-mode="cron" aria-pressed="false">
                    <span class="block text-base font-semibold" data-i18n="runtime.runmode.cron_code">先执行，再定时</span>
                    <span class="mt-1 block text-sm text-gray-700 dark:text-gray-300" data-i18n="runtime.runmode.cron_desc">马上执行一次，之后按时间自动执行（cron）</span>
                  </button>
                  <button type="button" class="run-mode-chip" data-run-mode="cronAft" aria-pressed="false">
                    <span class="block text-base font-semibold" data-i18n="runtime.runmode.cronaft_code">只定时</span>
                    <span class="mt-1 block text-sm text-gray-700 dark:text-gray-300" data-i18n="runtime.runmode.cronaft_desc">不马上执行，等到设定时间再执行（cronAft）</span>
                  </button>
                  <button type="button" class="run-mode-chip" data-run-mode="clean" aria-pressed="false">
                    <span class="block text-base font-semibold" data-i18n="runtime.runmode.clean_code">清理规则</span>
                    <span class="mt-1 block text-sm text-gray-700 dark:text-gray-300" data-i18n="runtime.runmode.clean_desc">删除已下发到路由器的分流规则（clean）</span>
                  </button>
                </div>
              </div>

              <div class="space-y-3">
                <h2 class="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="runtime.module.title">分流模块</h2>
                <div class="rounded-2xl border border-gray-300 bg-gray-100/70 p-2 dark:border-gray-600 dark:bg-gray-900/40">
                  <div class="grid grid-cols-3 gap-1" id="moduleGrid">
                    <button type="button" class="module-chip active" aria-pressed="true" data-module="ispdomain"><span class="text-sm font-medium" data-i18n="module.ispdomain">运营商(ISP)分流+域名分流</span></button>
                    <button type="button" class="module-chip" aria-pressed="false" data-module="ipgroup"><span class="text-sm font-medium" data-i18n="module.ipgroup">IPv4分组</span></button>
                    <button type="button" class="module-chip" aria-pressed="false" data-module="ipv6group"><span class="text-sm font-medium" data-i18n="module.ipv6group">IPv6分组</span></button>
                    <button type="button" class="module-chip" aria-pressed="false" data-module="ii"><span class="text-sm font-medium" data-i18n="module.ii">运营商(ISP)分流+域名分流+IPv4</span></button>
                    <button type="button" class="module-chip" aria-pressed="false" data-module="ip"><span class="text-sm font-medium" data-i18n="module.ip">IPv4+IPv6</span></button>
                    <button type="button" class="module-chip" aria-pressed="false" data-module="iip"><span class="text-sm font-medium" data-i18n="module.iip">全模式</span></button>
                  </div>
                </div>
              </div>

              <div id="cronSection" class="hidden rounded-2xl border border-primary-600/40 bg-primary-500/10 p-4">
                <div class="flex items-center gap-3">
                  <span class="shrink-0 text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="cron.label">定时时间</span>
                  <input id="cronInput" type="text" value="0 7 * * *" class="w-full bg-transparent py-1 text-sm text-gray-900 outline-none dark:text-white" placeholder="0 7 * * *" />
                </div>
              </div>

              <div id="cleanSection" class="hidden rounded-2xl border border-red-600/50 bg-red-500/10 p-4">
                <label class="mb-1 block text-xs text-gray-700 dark:text-gray-300" data-i18n="clean.tag">清理标签</label>
                <input id="cleanTagInput" type="text" class="w-full border-b border-gray-200 bg-transparent py-2 text-sm text-gray-900 outline-none transition-colors focus:border-red-500 dark:border-gray-700 dark:text-white" placeholder="填写标签名；清理全部填 cleanAll" data-i18n-placeholder="clean.placeholder" />
                <p class="mt-2 text-xs text-gray-600 dark:text-gray-400" data-i18n="clean.hint">安全要求：必须显式填写 tag 或 \`cleanAll\`。</p>
              </div>

            </div>
          </div>

          <div class="glass-card rounded-3xl p-5">
            <div class="mb-3 flex items-center gap-2 px-1">
              <button id="btnClearLogs" class="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-700 transition-colors hover:bg-gray-200 hover:text-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-gray-200" title="清空日志" aria-label="清空日志" data-i18n-title="logs.clear" data-i18n-aria-label="logs.clear">
                <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16" />
                </svg>
              </button>
              <h2 class="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="logs.title">实时日志</h2>
            </div>
            <div class="relative overflow-hidden rounded-2xl bg-gray-950/90 p-4">
              <div id="logContainer" class="scrollbar-thin h-[28rem] space-y-1.5 overflow-y-auto font-mono text-sm text-gray-300">
                <div class="italic text-gray-300" data-i18n="logs.waiting">等待日志输出...</div>
              </div>
              <div class="pointer-events-none absolute right-0 bottom-0 left-0 h-8 bg-gradient-to-t from-gray-950 to-transparent"></div>
            </div>
          </div>
        </div>
      </section>

      <section class="tab-panel hidden" data-tab-panel="config" hidden>
        <div class="space-y-6">
          <div class="glass-card rounded-3xl p-6">
            <div class="mb-6 flex items-center justify-between gap-3">
              <div>
                <h2 class="text-lg font-bold text-gray-900 dark:text-white" data-i18n="config.title">配置助手</h2>
                <div class="mt-1 text-xs text-gray-500 dark:text-gray-400 font-mono" id="configFileInfo"></div>
              </div>
              <div class="text-sm text-gray-700 dark:text-gray-300" id="saveHint"></div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="glass-card rounded-2xl p-1">
                <div class="grid grid-cols-2 gap-1" id="configSubTabGrid">
                  <button class="config-sub-tab active" data-config-tab="visual" data-i18n="config.tab.visual">可视化编辑</button>
                  <button class="config-sub-tab" data-config-tab="raw" data-i18n="config.tab.raw">文本编辑</button>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button id="btnOpenRemoteConfig" class="rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-all active:scale-95 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="config.remote_load">导入配置</button>
                <button id="btnSaveConfig" class="rounded-2xl bg-primary-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all active:scale-95 hover:bg-primary-700" data-i18n="config.save">保存配置</button>
              </div>
            </div>
          </div>

          <div class="config-sub-panel" data-config-panel="visual">
            <div class="grid gap-6 xl:grid-cols-2">
              <div class="glass-card rounded-3xl p-6 xl:col-span-2">
                <button
                  id="btnToggleBasicConfig"
                  class="flex w-full items-start justify-between gap-4 text-left"
                  aria-expanded="false"
                  aria-controls="basicConfigAccordionPanel"
                  type="button"
                >
                  <div>
                    <h3 class="text-base font-semibold text-gray-900 dark:text-white" data-i18n="config.basic.title">基本配置</h3>
                    <p class="mt-1 text-sm text-gray-700 dark:text-gray-300" data-i18n="config.basic.desc">爱快连接、调度、WebUI、分页参数（代理设置在右上角齿轮）</p>
                  </div>
                  <div class="mt-0.5 flex items-center gap-2">
                    <span id="basicConfigToggleLabel" class="text-sm font-medium text-gray-600 dark:text-gray-300" data-i18n="common.expand">展开</span>
                    <svg id="basicConfigToggleIcon" class="h-5 w-5 text-gray-700 transition-transform duration-300 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>

                <div
                  id="basicConfigAccordionPanel"
                  class="mt-5 grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-300 ease-out"
                >
                  <div class="overflow-hidden">
                    <div class="grid gap-6 xl:grid-cols-2">
                      <div class="space-y-6">
                        <section class="space-y-3">
                          <h3 class="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="config.section.ikuai">iKuai 连接</h3>
                          <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
                            <div>
                              <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.ikuai_url">路由器地址</label>
                              <input id="cfgIkuaiUrl" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="http://192.168.9.1" />
                            </div>
                            <div class="mt-3 flex items-center gap-2">
                              <input type="checkbox" id="cfgIkuaiIgnoreCert" class="h-4 w-4 rounded" />
                              <label for="cfgIkuaiIgnoreCert" class="text-sm text-gray-600 dark:text-gray-300" data-i18n="config.ikuai_ignore_cert">忽略 HTTPS 证书错误（仅内网自签名证书）</label>
                            </div>
                            <div class="mt-3 grid grid-cols-2 gap-3">
                              <div>
                                <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.username">用户名</label>
                                <input id="cfgUser" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" />
                              </div>
                              <div>
                                <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.password">密码</label>
                                <input id="cfgPass" type="password" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" />
                              </div>
                            </div>

                            <div class="mt-4 flex items-center justify-between gap-3">
                              <button id="btnTestIkuaiLogin" class="rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-all active:scale-95 hover:bg-gray-50 disabled:opacity-60 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="config.test_connection">测试连接</button>
                              <div id="ikuaiTestHint" class="text-xs text-gray-700 dark:text-gray-300"></div>
                            </div>
                          </div>
                        </section>

                        <section class="space-y-3">
                          <h3 class="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="config.section.schedule">调度</h3>
                          <div class="grid gap-3 rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40 md:grid-cols-2">
                            <div>
                              <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.retry_wait">错误重试等待</label>
                              <input id="cfgRetryWait" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="10s" />
                            </div>
                            <div>
                              <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.add_wait">添加等待</label>
                              <input id="cfgAddWait" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="1s" />
                            </div>
                            <div class="md:col-span-2">
                              <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="cron.label">定时时间</label>
                              <input id="cfgCronInline" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="0 7 * * *" />
                            </div>
                          </div>
                        </section>
                      </div>

                      <div class="space-y-6">
                        <section class="space-y-3">
                          <h3 class="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="config.section.webui">WebUI 设置</h3>
                          <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
                            <div class="space-y-4">
                              <div class="flex items-center justify-between">
                                <span class="text-sm text-gray-700 dark:text-gray-300" data-i18n="config.webui.enable">启用 WebUI</span>
                                <label class="toggle-switch">
                                  <input type="checkbox" id="cfgWebEnable" />
                                  <span class="toggle-slider"></span>
                                </label>
                              </div>
                              <div class="grid grid-cols-2 gap-3">
                                <div>
                                  <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.webui.port">端口</label>
                                  <input id="cfgWebPort" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="19001" />
                                </div>
                                <div>
                                  <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.webui.cdn_prefix">CDN 前缀</label>
                                  <input id="cfgWebCdn" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="https://cdn.jsdelivr.net/npm" />
                                </div>
                                <div>
                                  <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.username">用户名</label>
                                  <input id="cfgWebUser" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" />
                                </div>
                                <div>
                                  <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.password">密码</label>
                                  <input id="cfgWebPass" type="password" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" />
                                </div>
                              </div>
                              <p class="text-sm text-gray-700 dark:text-gray-300" data-i18n="config.webui.tip">在线保存已固定开启；请配置用户名/密码启用 BasicAuth。如果在容器中运行 或者 爱快应用市场中运行，端口建议保持为19001</p>
                            </div>
                          </div>
                        </section>

                        <section class="space-y-3">
                          <h3 class="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="config.section.pagination">数据分页</h3>
                          <div class="grid grid-cols-2 gap-3 rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
                            <div>
                              <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.pagination.isp">ISP 限制</label>
                              <input id="cfgMaxIsp" type="number" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" />
                            </div>
                            <div>
                              <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.pagination.ipv4">IPv4 限制</label>
                              <input id="cfgMaxIpv4" type="number" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" />
                            </div>
                            <div>
                              <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.pagination.ipv6">IPv6 限制</label>
                              <input id="cfgMaxIpv6" type="number" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" />
                            </div>
                            <div>
                              <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.pagination.domain">Domain 限制</label>
                              <input id="cfgMaxDomain" type="number" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" />
                            </div>
                          </div>
                        </section>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="glass-card rounded-3xl p-6">
                <div class="mb-1 flex items-center justify-between">
                  <h3 class="text-base font-semibold text-gray-900 dark:text-white" data-i18n="rules.domain_isp.title">域名分流/ISP分流</h3>
                </div>
                <p class="mb-4 text-sm text-gray-700 dark:text-gray-300" data-i18n="rules.domain_isp.desc">把流量按域名或运营商 IP 分到不同上游线路。</p>
                <div class="space-y-4">
                  <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
                    <div class="mb-3 flex items-center justify-between">
                      <span class="text-sm font-medium text-gray-700 dark:text-gray-300" data-i18n="rules.domain_rule.title">域名规则</span>
                      <button id="addStreamDomain" class="rounded-full bg-primary-100 px-3 py-1 text-xs font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400" data-i18n="rules.add">添加</button>
                    </div>
                    <p class="mb-3 text-xs text-gray-700 dark:text-gray-300" data-i18n="rules.domain_rule.hint">网络配置&gt;分流策略&gt;域名分流 通过域名判断上游wan</p>
                    <div id="listStreamDomain"></div>
                  </div>

                  <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
                    <div class="mb-1 flex items-center justify-between">
                      <span class="text-sm font-medium text-gray-700 dark:text-gray-300" data-i18n="rules.custom_isp.title">自定义运营商</span>
                      <button id="addCustomIsp" class="rounded-full bg-primary-100 px-3 py-1 text-xs font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400" data-i18n="rules.add">添加</button>
                    </div>
                    <p class="mb-3 text-xs text-gray-700 dark:text-gray-300" data-i18n="rules.custom_isp.hint">网络配置&gt;分流策略&gt;多线负载&gt;自定义运营商 通过ip选择上游wan</p>
                    <div id="listCustomIsp"></div>
                  </div>
                </div>
              </div>

              <div class="glass-card rounded-3xl p-6">
                <div class="mb-1 flex items-center justify-between">
                  <h3 class="text-base font-semibold text-gray-900 dark:text-white" data-i18n="rules.ip_port.title">IP分组和端口分流</h3>
                </div>
                <p class="mb-4 text-sm text-gray-700 dark:text-gray-300" data-i18n="rules.ip_port.desc">适合更精细的场景：按 IP 分组或端口把流量走不同线路/下一跳。</p>
                <div class="space-y-4">
                  <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
                    <div class="mb-1 flex items-center justify-between">
                      <span class="text-sm font-medium text-gray-700 dark:text-gray-300" data-i18n="rules.addr_group.title">地址分组</span>
                    </div>
                    <p class="mb-3 text-xs text-gray-700 dark:text-gray-300" data-i18n="rules.addr_group.hint">常用ip分组方便配合端口分流和ACL</p>
                    <div class="space-y-4">
                      <div>
                        <div class="mb-3 flex items-center justify-between">
                          <span class="text-sm font-medium text-gray-700 dark:text-gray-300" data-i18n="rules.ipv4_group.title">IPv4 分组</span>
                          <button id="addIpGroup" class="rounded-full bg-primary-100 px-3 py-1 text-xs font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400" data-i18n="rules.add">添加</button>
                        </div>
                        <div id="listIpGroup"></div>
                      </div>
                      <div>
                        <div class="mb-3 flex items-center justify-between">
                          <span class="text-sm font-medium text-gray-700 dark:text-gray-300" data-i18n="rules.ipv6_group.title">IPv6 分组</span>
                          <button id="addIpv6Group" class="rounded-full bg-primary-100 px-3 py-1 text-xs font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400" data-i18n="rules.add">添加</button>
                        </div>
                        <div id="listIpv6Group"></div>
                      </div>
                    </div>
                  </div>

                  <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
                    <div class="mb-3 flex items-center justify-between">
                      <span class="text-sm font-medium text-gray-700 dark:text-gray-300" data-i18n="rules.port_routing.title">端口分流</span>
                      <button id="addStreamIpPort" class="rounded-full bg-primary-100 px-3 py-1 text-xs font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400" data-i18n="rules.add">添加</button>
                    </div>
                    <p class="mb-3 text-xs text-gray-700 dark:text-gray-300" data-i18n="rules.port_routing.hint">网络配置&gt;分流策略&gt;端口分流</p>
                    <div id="listStreamIpPort"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="config-sub-panel hidden" data-config-panel="raw">
            <div class="glass-card rounded-3xl p-6">
              <div class="mb-4 flex items-center justify-between">
                <h3 class="text-base font-semibold text-gray-900 dark:text-white" id="rawEditorTitle" data-i18n="raw.title">YAML 文本编辑</h3>
              </div>
              <textarea
                id="rawEditorTextarea"
                class="min-h-[32rem] w-full resize-y rounded-3xl border border-gray-200 bg-white p-4 font-mono text-sm leading-6 text-gray-800 outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                spellcheck="false"
                autocapitalize="off"
                autocomplete="off"
                autocorrect="off"
              ></textarea>
              <div class="mt-4 flex items-center justify-between gap-3">
                <div id="rawEditorHint" class="text-xs text-gray-700 dark:text-gray-300" data-i18n="raw.hint.default">切换回可视化编辑或点击顶部保存时会自动同步。</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="tab-panel hidden" data-tab-panel="cmd" hidden>
        <div class="glass-card rounded-3xl p-6">
          <div class="mb-6">
            <h2 class="text-lg font-bold text-gray-900 dark:text-white" data-i18n="cmd.title">命令生成器</h2>
            <p class="text-sm text-gray-700 dark:text-gray-300" data-i18n="cmd.subtitle">保留 Go 版 WebUI 的核心命令构造能力，并适配当前风格。</p>
          </div>

          <div class="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
            <div class="space-y-4">
                  <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
                    <div class="space-y-4">
                      <div>
                        <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="cmd.label.run_mode">运行模式</label>
                        <select id="cmdRunMode" class="w-full appearance-none rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white">
                          <option value="cron" data-i18n="cmd.option.cron">cron (执行一次+定时)</option>
                          <option value="cronAft" data-i18n="cmd.option.cronaft">cronAft (仅定时)</option>
                          <option value="once" data-i18n="cmd.option.once">once (执行一次退出)</option>
                          <option value="clean" data-i18n="cmd.option.clean">clean (清理)</option>
                        </select>
                      </div>
                      <div>
                        <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="cmd.label.module">模块</label>
                        <select id="cmdModule" class="w-full appearance-none rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white">
                          <option value="ispdomain" data-i18n="module.ispdomain">运营商(ISP)分流+域名分流</option>
                          <option value="ipgroup" data-i18n="module.ipgroup">IPv4分组</option>
                          <option value="ipv6group" data-i18n="module.ipv6group">IPv6分组</option>
                          <option value="ii" data-i18n="module.ii">运营商(ISP)分流+域名分流+IPv4</option>
                          <option value="ip" data-i18n="module.ip">IPv4+IPv6</option>
                          <option value="iip" data-i18n="module.iip">全模式</option>
                        </select>
                      </div>
                      <div>
                        <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="cmd.label.config_path">配置路径</label>
                        <input id="cmdConfigPath" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="./config.yml" />
                      </div>
                      <div>
                        <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="cmd.label.export_path">导出目录</label>
                        <input id="cmdExportPath" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="/tmp" />
                      </div>
                      <div>
                        <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="cmd.label.clean_tag">清理标签</label>
                        <input id="cmdCleanTag" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="cleanAll" />
                      </div>
                  <div class="flex items-center justify-between">
                    <span class="text-sm text-gray-700 dark:text-gray-300" data-i18n="cmd.random_suffix">随机后缀</span>
                    <div class="flex rounded-xl bg-white p-1 dark:bg-gray-800">
                      <button class="cmd-toggle rounded-lg px-4 py-1.5 text-sm font-medium transition-all" data-value="0" data-i18n="common.off">关闭</button>
                      <button class="cmd-toggle active rounded-lg px-4 py-1.5 text-sm font-medium transition-all" data-value="1" data-i18n="common.on">开启</button>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div class="mb-3 flex items-center justify-between">
                  <h3 class="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="cmd.presets.title">命令预设</h3>
                  <button id="btnSavePreset" class="text-xs font-medium text-primary-600 dark:text-primary-400" data-i18n="common.save_current">保存当前</button>
                </div>
                <div id="presetList" class="space-y-2"></div>
              </div>
            </div>

            <div class="space-y-4">
              <div class="rounded-3xl bg-gray-950 p-5 shadow-2xl shadow-black/20">
                <div class="mb-3 flex items-center justify-between">
                  <span class="text-sm font-medium text-gray-300" data-i18n="cmd.generated">生成的命令</span>
                  <button id="btnCopyCmd" class="text-xs font-medium text-primary-400" data-i18n="cmd.copy">复制</button>
                </div>
                <code id="cmdOut" class="block min-h-32 whitespace-pre-wrap break-all font-mono text-xs text-gray-300"></code>
              </div>
              <div class="rounded-2xl border border-primary-600/40 bg-primary-500/10 p-4 text-sm text-gray-600 dark:text-gray-300">
                <div class="font-medium text-gray-900 dark:text-white" data-i18n="cmd.note.title">说明</div>
                <p class="mt-2" data-i18n="cmd.note.body">\`clean\` 等模式建议在命令行环境中使用。这里的命令生成器负责生成准确参数，便于直接复制执行。</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <div id="remoteConfigModal" class="fixed inset-0 z-50 hidden">
      <div id="remoteConfigBackdrop" class="absolute inset-0 bg-black/50 backdrop-blur-sm opacity-0 transition-opacity"></div>
      <div id="remoteConfigContent" class="absolute inset-x-4 top-28 mx-auto max-w-2xl translate-y-6 overflow-hidden rounded-3xl bg-gray-50 shadow-2xl transition-transform dark:bg-gray-950">
        <div class="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div>
            <h2 class="text-lg font-bold text-gray-900 dark:text-white" data-i18n="remote.title">导入配置</h2>
          </div>
          <button id="btnCloseRemoteConfig" class="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" aria-label="关闭" data-i18n-aria-label="common.close" data-i18n-title="common.close">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div class="p-6">
          <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
            <div id="remoteTemplateTip" class="mb-3 hidden rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"></div>
            <input id="remoteUrl" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none ring-0 dark:bg-gray-800 dark:text-white" placeholder="https://raw.githubusercontent.com/.../config.yml" data-i18n-placeholder="remote.url_placeholder" />
            <div class="mt-2">
              <button id="btnResetRemote" class="hidden rounded-xl bg-white px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="remote.btn_reset">重置</button>
            </div>
            <p class="mt-3 text-sm text-amber-800 dark:text-amber-400" data-i18n="remote.cover_notice">导入配置会覆盖本地配置。</p>

            <div class="mt-4 rounded-2xl bg-white/60 p-4 text-sm text-gray-600 dark:bg-gray-800/30 dark:text-gray-300" data-i18n="remote.proxy_note">
              导入配置会使用当前代理模式（custom/system/smart）进行下载。
            </div>

            <div class="mt-4 rounded-2xl bg-white/60 p-4 dark:bg-gray-800/30">
              <div class="mb-2 text-sm font-medium text-gray-700 dark:text-gray-200" data-i18n="remote.ghproxy_title">ghproxy示例</div>
              <div class="flex flex-wrap gap-2">
                <button id="btnRemoteGhProxyCom" type="button" class="rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800">https://gh-proxy.com/</button>
                <button id="btnRemoteGhProxyNet" type="button" class="rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800">https://ghproxy.net/</button>
                <button id="btnRemoteGhXmly" type="button" class="rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800">https://gh.xmly.dev/</button>
                <button id="btnRemoteGhProxySearch" type="button" class="rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-primary-700 transition hover:bg-primary-50 dark:border-gray-700 dark:text-primary-300 dark:hover:bg-gray-800" data-i18n="remote.ghproxy_search">获取更多</button>
              </div>
            </div>

            <div class="mt-3 flex gap-2">
              <button id="btnLoadRemote" class="rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-700" data-i18n="remote.btn_load">加载远程配置</button>
              <button id="btnUseDefaultConfig" class="rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="remote.btn_use_default">使用默认配置</button>
            </div>
            <p id="remoteHint" class="mt-2 text-xs text-gray-700"></p>
          </div>
        </div>
      </div>
    </div>

    <div id="ruleEditorModal" class="fixed inset-0 z-50 hidden">
      <div id="ruleEditorBackdrop" class="absolute inset-0 bg-black/50 backdrop-blur-sm opacity-0 transition-opacity"></div>
      <div id="ruleEditorContent" class="absolute inset-x-4 top-24 bottom-8 mx-auto max-w-4xl translate-y-6 overflow-hidden rounded-3xl bg-gray-50 shadow-2xl transition-transform dark:bg-gray-950">
        <div class="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div>
            <h2 id="ruleEditorTitle" class="text-lg font-bold text-gray-900 dark:text-white" data-i18n="rule.editor.initial_title">编辑规则</h2>
            <p id="ruleEditorSubtitle" class="text-sm text-gray-700 dark:text-gray-300" data-i18n="rule.editor.initial_subtitle">查看并修改当前规则内容。</p>
          </div>
          <button id="btnCloseRuleEditor" class="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" aria-label="关闭" data-i18n-aria-label="common.close" data-i18n-title="common.close">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div class="h-full overflow-y-auto p-6 pb-28">
          <div id="ruleEditorForm" class="grid gap-4 md:grid-cols-2"></div>
        </div>
        <div class="absolute right-0 bottom-0 left-0 flex items-center justify-end gap-3 border-t border-gray-200 bg-white/90 px-6 py-4 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90">
          <button id="btnDeleteRuleFromModal" class="mr-auto rounded-2xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30" data-i18n="rule.editor.delete">删除</button>
          <button id="btnCancelRuleEditor" class="rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="common.cancel">取消</button>
          <button id="btnSaveRuleEditor" class="rounded-2xl bg-primary-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition hover:bg-primary-700" data-i18n="rule.editor.save">保存修改</button>
        </div>
      </div>
    </div>

    <div id="stopCronModal" class="fixed inset-0 z-50 hidden">
      <div id="stopCronBackdrop" class="absolute inset-0 bg-black/50 backdrop-blur-sm opacity-0 transition-opacity"></div>
      <div id="stopCronContent" class="absolute inset-x-4 top-28 mx-auto max-w-xl translate-y-6 overflow-hidden rounded-3xl bg-gray-50 shadow-2xl transition-transform dark:bg-gray-950">
        <div class="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div>
            <h2 class="text-lg font-bold text-gray-900 dark:text-white" data-i18n="cron_stop.title">停止定时任务</h2>
            <p class="mt-1 text-sm text-gray-700 dark:text-gray-300" data-i18n="cron_stop.subtitle">停止后，计划任务将不会再按 Cron 自动执行。</p>
          </div>
          <button id="btnStopCronCancelTop" class="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" aria-label="关闭" data-i18n-aria-label="common.close" data-i18n-title="common.close">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div class="p-6">
          <div class="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <div class="font-semibold" data-i18n="cron_stop.notice_title">注意</div>
            <div class="mt-2 leading-relaxed" id="stopCronHint" data-i18n="cron_stop.hint.idle">停止后可能会导致计划任务不会再执行。停止后你可以切换到 once / clean 模式执行；如需再次启动定时任务，请选择 cron 或 cronAft 模式并点击启动。</div>
          </div>
          <div class="mt-5 rounded-2xl bg-gray-100/60 p-4 text-sm text-gray-600 dark:bg-gray-900/40 dark:text-gray-300">
            <div class="font-medium text-gray-900 dark:text-white" data-i18n="cron_stop.status_title">当前状态</div>
            <div class="mt-2 grid gap-2 sm:grid-cols-2">
              <div><span data-i18n="cron_stop.field.module">模块</span>: <span class="font-mono" id="stopCronModule">--</span></div>
              <div><span data-i18n="cron_stop.field.cron">Cron</span>: <span class="font-mono" id="stopCronExpr">--</span></div>
              <div class="sm:col-span-2"><span data-i18n="cron_stop.field.next">下次执行</span>: <span class="font-mono" id="stopCronNext">--</span></div>
            </div>
          </div>
        </div>
        <div class="flex items-center justify-end gap-3 border-t border-gray-200 bg-white/90 px-6 py-4 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90">
          <button id="btnStopCronCancel" class="rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="common.cancel">取消</button>
          <button id="btnStopCronConfirm" class="rounded-2xl bg-red-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-red-500/25 transition hover:bg-red-600" data-i18n="cron_stop.confirm">停止定时任务</button>
        </div>
      </div>
    </div>


    <div id="confirmModal" class="fixed inset-0 z-50 hidden">
      <div id="confirmBackdrop" class="absolute inset-0 bg-black/50 backdrop-blur-sm opacity-0 transition-opacity"></div>
      <div id="confirmContent" class="absolute inset-x-4 top-28 mx-auto max-w-xl translate-y-6 overflow-hidden rounded-3xl bg-gray-50 shadow-2xl transition-transform dark:bg-gray-950">
        <div class="border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <h2 class="text-lg font-bold text-gray-900 dark:text-white" id="confirmTitle"></h2>
        </div>
        <div class="p-6">
          <div class="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200" id="confirmBody"></div>
        </div>
        <div class="flex items-center justify-end gap-3 border-t border-gray-200 bg-white/90 px-6 py-4 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90">
          <button id="btnConfirmCancel" class="rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="common.cancel">取消</button>
          <button id="btnConfirmOk" class="rounded-2xl bg-primary-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition hover:bg-primary-700"></button>
        </div>
      </div>
    </div>

    <div id="aboutModal" class="fixed inset-0 z-50 hidden">
      <div id="aboutBackdrop" class="absolute inset-0 bg-black/50 backdrop-blur-sm opacity-0 transition-opacity"></div>
      <div id="aboutContent" class="absolute inset-x-4 top-20 bottom-8 mx-auto max-w-2xl translate-y-6 overflow-hidden rounded-3xl bg-gray-50 shadow-2xl transition-transform dark:bg-gray-950">
        <div class="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div>
            <h2 class="text-lg font-bold text-gray-900 dark:text-white" data-i18n="about.title">关于</h2>
            <p class="mt-1 text-sm text-gray-700 dark:text-gray-300" data-i18n="about.subtitle">项目信息与更新检查</p>
          </div>
          <button id="btnCloseAbout" class="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" aria-label="关闭" data-i18n-aria-label="common.close" data-i18n-title="common.close">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="h-full overflow-y-auto p-6">
          <div class="space-y-6">
            <div class="rounded-2xl bg-gray-100/60 p-4 text-sm text-gray-700 dark:bg-gray-900/40 dark:text-gray-300">
              <div class="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="about.section.info">基本信息</div>
              <div class="grid gap-2 sm:grid-cols-2">
                <div><span class="text-gray-700 dark:text-gray-300" data-i18n="about.info.project">项目</span>: <a class="font-mono text-primary-600 hover:underline dark:text-primary-400" href="https://github.com/joyanhui/ikuai-bypass" target="_blank" rel="noreferrer">joyanhui/ikuai-bypass</a></div>
                <div><span class="text-gray-700 dark:text-gray-300" data-i18n="about.info.runtime">运行环境</span>: <span class="font-mono" id="aboutRuntime">--</span></div>
                <div class="sm:col-span-2"><span class="text-gray-700 dark:text-gray-300" data-i18n="about.info.config_path">配置路径</span>: <span class="font-mono" id="aboutConfigPath">--</span></div>
                <div class="sm:col-span-2"><span class="text-gray-700 dark:text-gray-300" data-i18n="about.info.http_proxy">HTTP 代理</span>: <span class="font-mono" id="aboutHttpProxy">--</span></div>
                <div class="sm:col-span-2"><span class="text-gray-700 dark:text-gray-300" data-i18n="about.info.github_proxy">GitHub Proxy</span>: <span class="font-mono" id="aboutGithubProxy">--</span></div>
              </div>
            </div>

            <div class="rounded-2xl border border-primary-600/40 bg-primary-500/10 p-4 text-sm text-gray-700 dark:text-gray-200">
              <div class="mb-3 flex items-center justify-between gap-3">
                <div>
                  <div class="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="about.section.update">新版查询</div>
                  <div id="aboutUpdateHint" class="mt-1 text-xs text-gray-700 dark:text-gray-300"></div>
                </div>
                <button id="btnCheckUpdate" class="rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-700" data-i18n="about.update.check">查询新版</button>
              </div>

              <div class="space-y-3">
                <div class="rounded-2xl bg-white/70 p-3 dark:bg-gray-950/40">
                  <div class="flex items-center justify-between gap-3">
                    <span class="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="about.update.stable">正式版</span>
                    <a id="aboutStableLink" class="text-xs font-medium text-primary-600 hover:underline dark:text-primary-400" href="https://github.com/joyanhui/ikuai-bypass/releases" target="_blank" rel="noreferrer" data-i18n="about.update.open">打开</a>
                  </div>
                  <div class="mt-2 grid gap-1 sm:grid-cols-2">
                    <div><span class="text-gray-700 dark:text-gray-300" data-i18n="about.update.tag">标签</span>: <span class="font-mono" id="aboutStableTag">--</span></div>
                    <div><span class="text-gray-700 dark:text-gray-300" data-i18n="about.update.time">时间</span>: <span class="font-mono" id="aboutStableTime">--</span></div>
                  </div>
                </div>

                <div class="rounded-2xl bg-white/70 p-3 dark:bg-gray-950/40">
                  <div class="flex items-center justify-between gap-3">
                    <span class="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="about.update.prerelease">Pre-release</span>
                    <a id="aboutPreLink" class="text-xs font-medium text-primary-600 hover:underline dark:text-primary-400" href="https://github.com/joyanhui/ikuai-bypass/releases" target="_blank" rel="noreferrer" data-i18n="about.update.open">打开</a>
                  </div>
                  <div class="mt-2 grid gap-1 sm:grid-cols-2">
                    <div><span class="text-gray-700 dark:text-gray-300" data-i18n="about.update.tag">标签</span>: <span class="font-mono" id="aboutPreTag">--</span></div>
                    <div><span class="text-gray-700 dark:text-gray-300" data-i18n="about.update.time">时间</span>: <span class="font-mono" id="aboutPreTime">--</span></div>
                  </div>
                </div>
              </div>
            </div>

            <div class="rounded-2xl bg-gray-100/60 p-4 text-sm text-gray-700 dark:bg-gray-900/40 dark:text-gray-200">
              <div class="mb-3 flex items-center justify-between gap-3">
                <div>
                  <div class="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300" data-i18n="about.section.diagnostics">一键诊断</div>
                  <div id="aboutDiagHint" class="mt-1 text-xs text-gray-700 dark:text-gray-300"></div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <button id="btnRunDiagnostics" class="rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-black/90 disabled:opacity-60 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100" data-i18n="about.diag.generate">生成报告</button>
                  <button id="btnCopyDiagnostics" class="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60 dark:bg-gray-950/40 dark:text-gray-200 dark:hover:bg-gray-900" data-i18n="about.diag.copy">复制</button>
                </div>
              </div>
              <textarea id="aboutDiagText" class="w-full min-h-40 resize-y rounded-2xl border border-gray-200 bg-white/70 p-3 font-mono text-xs text-gray-700 outline-none dark:border-gray-800 dark:bg-gray-950/40 dark:text-gray-200" readonly></textarea>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-end gap-3 border-t border-gray-200 bg-white/90 px-6 py-4 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90">
          <button id="btnCloseAboutBottom" class="rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="common.close">关闭</button>
        </div>
      </div>
    </div>

    <div id="proxyModal" class="fixed inset-0 z-50 hidden">
      <div id="proxyBackdrop" class="absolute inset-0 bg-black/50 backdrop-blur-sm opacity-0 transition-opacity"></div>
      <div id="proxyContent" class="absolute inset-x-4 top-24 bottom-8 mx-auto max-w-xl translate-y-6 overflow-hidden rounded-3xl bg-gray-50 shadow-2xl transition-transform dark:bg-gray-950">
        <div class="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div>
            <h2 class="text-lg font-bold text-gray-900 dark:text-white" data-i18n="proxy.title">代理设置</h2>
            <p class="mt-1 text-sm text-gray-700 dark:text-gray-300" data-i18n="proxy.subtitle">配置网络代理与 GitHub Proxy 行为</p>
          </div>
          <button id="btnCloseProxy" class="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" aria-label="关闭" data-i18n-aria-label="common.close" data-i18n-title="common.close">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="h-full overflow-y-auto p-6 pb-28">
          <div class="space-y-4">
            <div class="rounded-2xl bg-gray-100/60 p-4 dark:bg-gray-900/40">
              <div class="grid gap-3 md:grid-cols-2">
                <div class="md:col-span-2">
                  <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.proxy.mode">代理模式</label>
                  <select id="cfgProxyMode" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white">
                    <option value="custom" data-i18n="config.proxy.mode.custom">自定义代理</option>
                    <option value="system" data-i18n="config.proxy.mode.system">系统代理</option>
                    <option value="smart" data-i18n="config.proxy.mode.smart">智能代理</option>
                  </select>
                </div>

                <div id="cfgHttpProxySection" class="md:col-span-2 grid gap-3 md:grid-cols-2">
                  <div class="md:col-span-2">
                    <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.proxy.url">代理地址</label>
                    <input id="cfgProxyUrl" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="http://127.0.0.1:7890" />
                  </div>
                  <div>
                    <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.proxy.user">用户名</label>
                    <input id="cfgProxyUser" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="" />
                  </div>
                  <div>
                    <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.proxy.pass">密码</label>
                    <input id="cfgProxyPass" type="password" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="" />
                  </div>
                </div>

                <div id="cfgGhProxySection" class="md:col-span-2">
                  <label class="mb-1.5 block text-sm text-gray-700 dark:text-gray-300" data-i18n="config.github_proxy">GitHub Proxy (ghproxy)</label>
                  <input id="cfgGhProxy" type="text" class="w-full rounded-xl bg-white px-4 py-3 text-base text-gray-900 outline-none dark:bg-gray-800 dark:text-white" placeholder="https://ghproxy.net/" />
                  <div id="cfgGhProxyQuickPick" class="mt-2"></div>
                  <p class="mt-2 text-xs text-gray-700 dark:text-gray-300" data-i18n="config.github_proxy.smart_hint">
                    仅用于 GitHub Raw 下载/远程载入；GitHub API 不使用。
                  </p>
                </div>
              </div>

              <div class="mt-4 rounded-2xl border border-gray-200 bg-white/70 p-3 text-xs text-gray-600 dark:border-gray-800 dark:bg-gray-950/30 dark:text-gray-300" data-i18n="config.proxy.diff">
                说明：custom/system/smart 三种模式会决定是否使用自定义代理、系统代理和 github-proxy(ghproxy)。smart 模式下规则下载/远程载入优先走 ghproxy 直连；GitHub API 查询新版优先使用自定义代理。
              </div>
            </div>

            <div class="rounded-2xl bg-white/70 p-4 text-xs text-gray-600 dark:bg-gray-950/30 dark:text-gray-300" data-i18n="proxy.note">
              提示：这里的修改会即时写入当前 YAML 草稿；点击“保存配置”后才会写入到配置文件。
            </div>
          </div>
        </div>

        <div class="absolute right-0 bottom-0 left-0 flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 bg-white/90 px-6 py-4 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90">
          <button id="btnCloseProxyBottom" class="rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700" data-i18n="common.close">关闭</button>
          <button id="btnSaveProxy" class="rounded-2xl bg-primary-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/25 transition-all active:scale-95 hover:bg-primary-700" data-i18n="config.save">保存配置</button>
        </div>
      </div>
    </div>

    <div id="toast" class="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 translate-y-4 opacity-0 transition-all duration-300">
      <div class="rounded-full bg-gray-900 px-6 py-3 text-sm font-medium text-white shadow-xl dark:bg-white dark:text-gray-900">
        <span id="toastText" data-i18n="app.toast_default">操作成功</span>
      </div>
    </div>

    
`;
