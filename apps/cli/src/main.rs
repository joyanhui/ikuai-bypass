use std::io::IsTerminal;
use std::io::{self, Write};
use std::path::PathBuf;
use std::str::FromStr;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use std::time::Instant;

use clap::Parser;

use ikb_cli::normalize_cron_expr;
use ikb_cli::normalize_go_style_args;
use ikb_core::runtime::RuntimeService;

use chrono::Local;
use cron::Schedule;

mod embedded;
mod web;

fn display_conf_path(p: &PathBuf) -> String {
    if p.is_absolute() {
        return p.to_string_lossy().to_string();
    }
    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    cwd.join(p).to_string_lossy().to_string()
}

fn print_once_done_banner(mode: &str, module: &str, conf_path: &str, elapsed: Duration) {
    let secs = elapsed.as_secs_f64();
    println!();
    println!("===========================================================");
    println!("[END:运行完毕] 任务完成");
    println!("-----------------------------------------------------------");
    println!("模式: {}", mode);
    println!("模块: {}", module);
    println!("配置: {}", conf_path);
    println!("耗时: {:.3}s", secs);
    println!("提示: 如需定时运行，请使用 -r cron 或 -r cronAft");
    println!("===========================================================");
    println!();
}

fn print_clean_done_banner(tag: &str, is_all: bool, conf_path: &str, elapsed: Duration) {
    let secs = elapsed.as_secs_f64();
    println!();
    println!("===========================================================");
    println!("[END:清理完毕] 清理完成");
    println!("-----------------------------------------------------------");
    println!("模式: clean");
    println!("清理目标: {}", if is_all { "全部 IKB 规则" } else { tag });
    println!("配置: {}", conf_path);
    println!("耗时: {:.3}s", secs);
    println!("提示: 如需重新同步规则，请使用 -r once / cron / cronAft");
    println!("===========================================================");
    println!();
}

fn print_export_done_banner(export_path: &str, conf_path: &str, elapsed: Duration) {
    let secs = elapsed.as_secs_f64();
    println!();
    println!("===========================================================");
    println!("[END:导出完毕] 导出完成");
    println!("-----------------------------------------------------------");
    println!("模式: exportDomainSteamToTxt");
    println!("导出目录: {}", export_path);
    println!("配置: {}", conf_path);
    println!("耗时: {:.3}s", secs);
    println!("===========================================================");
    println!();
}

fn ensure_config_exists_or_prompt_create(config_path: &PathBuf) {
    if config_path.is_file() {
        return;
    }

    let display_path = display_conf_path(config_path);
    println!(
        "[CONF:配置文件不存在] 指定的配置文件路径 {} 不存在，是否创建，输入y创建，输入其他字符禁止启动",
        display_path
    );

    if !std::io::stdin().is_terminal() {
        eprintln!("[CONF:配置读取] 非交互终端，已禁止启动");
        std::process::exit(1);
    }

    print!("> ");
    if let Err(e) = io::stdout().flush() {
        eprintln!("[CONF:配置读取] 输出提示失败: {}", e);
        std::process::exit(1);
    }

    let mut input = String::new();
    if let Err(e) = io::stdin().read_line(&mut input) {
        eprintln!("[CONF:配置读取] 读取输入失败: {}", e);
        std::process::exit(1);
    }

    if input.trim() != "y" {
        eprintln!("[CONF:配置读取] 已取消创建配置文件，程序未启动");
        std::process::exit(1);
    }

    match ikb_core::config::Config::write_embedded_default_to_path(config_path) {
        Ok(_) => {
            println!("[CONF:配置文件创建] 已创建默认配置文件: {}", display_path);
        }
        Err(e) => {
            eprintln!("[CONF:配置读取] 创建默认配置文件失败: {}", e);
            std::process::exit(1);
        }
    }
}

fn print_cron_started_banner(
    mode: &str,
    st: &ikb_core::runtime::RuntimeStatus,
    normalized: Option<&str>,
    webui_port: Option<&str>,
) {
    let running_text = if st.running { "执行中" } else { "待机" };
    println!();
    println!("===========================================================");
    println!("[CRON:定时任务] 已启动");
    println!("-----------------------------------------------------------");
    println!("模式: {}", mode);
    println!("模块: {}", st.module);
    println!("表达式: {}", st.cron_expr);
    if let Some(norm) = normalized
        && norm != st.cron_expr
    {
        println!("解析: {}", norm);
    }
    let mut next_run = st.next_run_at.trim().to_string();
    if next_run.is_empty()
        && let Some(norm) = normalized
        && let Ok(schedule) = Schedule::from_str(norm)
        && let Some(next) = schedule.upcoming(Local).next()
    {
        next_run = next.to_rfc3339();
    }
    println!(
        "下次执行: {}",
        if next_run.is_empty() {
            "-"
        } else {
            next_run.as_str()
        }
    );
    println!(
        "运行状态: {} (cron_running={})",
        running_text, st.cron_running
    );
    if let Some(port) = webui_port {
        println!("WebUI: http://127.0.0.1:{}", port);
    }
    println!("提示: 可在 WebUI 中停止定时任务；或 Ctrl+C 退出");
    println!("===========================================================");
    println!();
}

#[derive(Debug, Parser)]
#[command(name = "ikuai-bypass")]
struct Args {
    #[arg(short = 'c', long = "c")]
    config_path: Option<PathBuf>,

    #[arg(short = 'r', long = "r")]
    run_mode: Option<String>,

    #[arg(short = 'm', long = "m")]
    module: Option<String>,

    #[arg(long = "tag", default_value = "")]
    clean_tag: String,

    #[arg(long = "exportPath", default_value = "/tmp")]
    export_path: String,

    #[arg(long = "login", default_value = "")]
    ikuai_login_info: String,

    #[arg(long = "isIpGroupNameAddRandomSuff", default_value = "1")]
    is_ip_group_name_add_random_suff: String,
}

fn main() {
    let raw_args: Vec<String> = std::env::args().collect();
    let normalized = normalize_go_style_args(&raw_args);
    let mut args = Args::parse_from(normalized);

    let plugin_data_dir = web::plugin_data_dir();
    let requested_config_path = args.config_path.take().unwrap_or_else(|| {
        plugin_data_dir
            .as_ref()
            .map(|dir| dir.join("config.yml"))
            .unwrap_or_else(ikb_core::paths::default_config_path)
    });
    let config_path = match ikb_core::config::resolve_config_path(&requested_config_path) {
        Ok(v) => v,
        Err(e) => {
            eprintln!(
                "[CONF:配置读取] Failed to resolve configuration file: {}",
                e
            );
            std::process::exit(1);
        }
    };

    if plugin_data_dir.is_some() && !config_path.is_file() {
        if let Some(parent) = config_path.parent()
            && let Err(e) = std::fs::create_dir_all(parent)
        {
            eprintln!("[CONF:配置读取] Failed to create plugin data dir: {}", e);
            std::process::exit(1);
        }
        if let Err(e) = ikb_core::config::Config::write_embedded_default_to_path(&config_path) {
            eprintln!("[CONF:配置读取] Failed to create default config: {}", e);
            std::process::exit(1);
        }
    }
    ensure_config_exists_or_prompt_create(&config_path);

    let cfg = match ikb_core::config::Config::load_from_path(&config_path) {
        Ok(v) => v,
        Err(e) => {
            eprintln!("[CONF:配置读取] Failed to read configuration file: {}", e);
            std::process::exit(1);
        }
    };

    let effective_run_mode = args
        .run_mode
        .clone()
        .or_else(|| {
            let m = cfg.run_mode.trim().to_string();
            if m.is_empty() { None } else { Some(m) }
        })
        .unwrap_or_else(|| "cronAft".to_string());

    let effective_module = args
        .module
        .clone()
        .or_else(|| {
            let m = cfg.module.trim().to_string();
            if m.is_empty() { None } else { Some(m) }
        })
        .unwrap_or_else(|| "ispdomain".to_string());

    println!(
        "[START:启动程序] Run mode: {}, Config path: '{}'",
        effective_run_mode,
        config_path.display()
    );

    if let Err(e) = ikb_core::runner::validate_module(&effective_module) {
        if effective_module == "exportDomainSteamToTxt" {
            eprintln!(
                "[ERR:参数错误] -m exportDomainSteamToTxt 不是模块：请使用 -r exportDomainSteamToTxt 并可配合 -exportPath 指定导出目录"
            );
        } else {
            eprintln!("[ERR:参数错误] {}", e);
        }
        std::process::exit(2);
    }

    let config = Arc::new(tokio::sync::Mutex::new(Arc::new(cfg)));

    let stop = Arc::new(AtomicBool::new(false));
    {
        let stop = Arc::clone(&stop);
        if let Err(e) = ctrlc::set_handler(move || {
            stop.store(true, Ordering::SeqCst);
        }) {
            eprintln!("[ERR:启动失败] Failed to set ctrlc handler: {}", e);
            std::process::exit(1);
        }
    }

    let rt = match tokio::runtime::Runtime::new() {
        Ok(v) => v,
        Err(e) => {
            eprintln!("[ERR:启动失败] Failed to create tokio runtime: {}", e);
            std::process::exit(1);
        }
    };

    let code = rt.block_on(async move { run(args, config_path, config, stop, effective_run_mode, effective_module).await });
    std::process::exit(code);
}

async fn run(
    args: Args,
    config_path: PathBuf,
    config: Arc<tokio::sync::Mutex<Arc<ikb_core::config::Config>>>,
    stop: Arc<AtomicBool>,
    effective_run_mode: String,
    effective_module: String,
) -> i32 {
    let update_opts = Arc::new(ikb_core::update::UpdateOptions {
        export_path: args.export_path.to_string(),
        ip_group_name_add_random_suffix: parse_bool_flag(&args.is_ip_group_name_add_random_suff),
    });

    match effective_run_mode.as_str() {
        "exportDomainSteamToTxt" | "exportDomainStreamToTxt" => {
            let started_at = Instant::now();
            println!(
                "[MODE:运行模式] exportDomainSteamToTxt - exporting stream-domain lists to TXT"
            );

            let export_path = update_opts.export_path.trim().to_string();
            if export_path.is_empty() {
                eprintln!("[ERR:参数错误] exportDomainSteamToTxt requires -exportPath");
                return 2;
            }

            if let Err(e) = run_export_stream_domain_to_txt(&config, &export_path).await {
                eprintln!("[EXPORT:导出失败] {}", e);
                return 1;
            }

            let conf_path = display_conf_path(&config_path);
            print_export_done_banner(&export_path, &conf_path, started_at.elapsed());
            0
        }

        "cron" => {
            println!("[MODE:运行模式] Cron mode - executing once then entering scheduled mode");

            let (cron_expr, webui_enable, webui_port) = {
                let cfg_guard = config.lock().await;
                let cfg = cfg_guard.as_ref();
                match ikb_core::session::resolve_login_params(cfg, &args.ikuai_login_info) {
                    Ok(p) => {
                        if p.source == ikb_core::session::LoginSource::Cli {
                            println!("[AUTH:登录认证] Logging in using command line parameters");
                        } else if p.source == ikb_core::session::LoginSource::Gateway {
                            println!(
                                "[SYS:网关检测] Using default gateway address: {}",
                                p.base_url
                            );
                        }
                    }
                    Err(_) => {
                        eprintln!(
                            "[AUTH:登录认证] Command line parameter format error, please use -login http://ip,username,password"
                        );
                        return 2;
                    }
                }
                let (webui_enable, port) = match web::plugin_port() {
                    Some(port) => (true, port),
                    None => (cfg.webui.enable, cfg.webui.port.trim().to_string()),
                };
                if webui_enable && port.is_empty() {
                    eprintln!("[CONF:配置错误] webui.port 为空，无法启动 WebUI");
                    return 2;
                }
                (cfg.cron.to_string(), webui_enable, port)
            };

            let runtime = Arc::new(RuntimeService::new(
                Arc::clone(&config),
                args.ikuai_login_info.to_string(),
                cron_expr.to_string(),
                effective_module.to_string(),
                Arc::clone(&update_opts),
            ));
            spawn_runtime_stdout_forwarder(Arc::clone(&runtime));

            if webui_enable
                && let Err(e) = web::start_web_server(
                    config_path,
                    Arc::clone(&config),
                    Arc::clone(&runtime),
                    args.ikuai_login_info.to_string(),
                    webui_port.clone(),
                )
                .await
            {
                eprintln!(
                    "[ERR:启动失败] WebUI Server failed to start, port might be occupied: {}",
                    e
                );
                return 1;
            }

            match Arc::clone(&runtime)
                .start_run_once(effective_module.to_string())
                .await
            {
                Ok(started) => {
                    if !started {
                        println!("[TASK:任务状态] Task is already running, ignore start request");
                    } else {
                        // 与旧版 CLI 行为保持一致：cron 模式先执行一次（完成后）再进入定时等待。
                        // Keep legacy behavior: run once (finish) then start cron loop.
                        while runtime.status().running {
                            tokio::time::sleep(Duration::from_millis(200)).await;
                        }
                    }
                }
                Err(e) => {
                    eprintln!("[UPDATE:更新失败] {}", e);
                }
            }

            if cron_expr.trim().is_empty() {
                println!("[CRON:定时任务] Cron 配置为空：不会自动定时；可在 WebUI 中手动启动 cron");
            } else {
                if let Err(e) = Arc::clone(&runtime)
                    .start_cron(cron_expr.to_string(), effective_module.to_string())
                    .await
                {
                    eprintln!("[CRON:定时任务] Failed to start scheduled task: {}", e);
                    return 1;
                }

                let norm = normalize_cron_expr(&cron_expr).ok();
                let st = runtime.status();
                print_cron_started_banner(
                    "cron",
                    &st,
                    norm.as_deref(),
                    webui_enable.then_some(webui_port.as_str()),
                );
            }

            // 若未启用 WebUI，cron 为空时直接退出，避免无意义常驻。
            // If WebUI is disabled and cron is empty, exit to avoid a pointless daemon.
            if !webui_enable && cron_expr.trim().is_empty() {
                return 0;
            }

            wait_until_stopped(&stop).await;
            let _ = runtime.stop_all().await;
            0
        }

        "cronAft" => {
            println!("[MODE:运行模式] CronAft mode - scheduled execution only");

            let (cron_expr, webui_enable, webui_port) = {
                let cfg_guard = config.lock().await;
                let cfg = cfg_guard.as_ref();
                match ikb_core::session::resolve_login_params(cfg, &args.ikuai_login_info) {
                    Ok(p) => {
                        if p.source == ikb_core::session::LoginSource::Cli {
                            println!("[AUTH:登录认证] Logging in using command line parameters");
                        } else if p.source == ikb_core::session::LoginSource::Gateway {
                            println!(
                                "[SYS:网关检测] Using default gateway address: {}",
                                p.base_url
                            );
                        }
                    }
                    Err(_) => {
                        eprintln!(
                            "[AUTH:登录认证] Command line parameter format error, please use -login http://ip,username,password"
                        );
                        return 2;
                    }
                }
                let (webui_enable, port) = match web::plugin_port() {
                    Some(port) => (true, port),
                    None => (cfg.webui.enable, cfg.webui.port.trim().to_string()),
                };
                if webui_enable && port.is_empty() {
                    eprintln!("[CONF:配置错误] webui.port 为空，无法启动 WebUI");
                    return 2;
                }
                (cfg.cron.to_string(), webui_enable, port)
            };

            let runtime = Arc::new(RuntimeService::new(
                Arc::clone(&config),
                args.ikuai_login_info.to_string(),
                cron_expr.to_string(),
                effective_module.to_string(),
                Arc::clone(&update_opts),
            ));
            spawn_runtime_stdout_forwarder(Arc::clone(&runtime));

            if webui_enable
                && let Err(e) = web::start_web_server(
                    config_path,
                    Arc::clone(&config),
                    Arc::clone(&runtime),
                    args.ikuai_login_info.to_string(),
                    webui_port.clone(),
                )
                .await
            {
                eprintln!(
                    "[ERR:启动失败] WebUI Server failed to start, port might be occupied: {}",
                    e
                );
                return 1;
            }

            if cron_expr.trim().is_empty() {
                println!("[CRON:定时任务] Cron 配置为空：不会自动定时；可在 WebUI 中手动启动 cron");
            } else {
                if let Err(e) = Arc::clone(&runtime)
                    .start_cron(cron_expr.to_string(), effective_module.to_string())
                    .await
                {
                    eprintln!("[CRON:定时任务] Failed to start scheduled task: {}", e);
                    return 1;
                }

                let norm = normalize_cron_expr(&cron_expr).ok();
                let st = runtime.status();
                print_cron_started_banner(
                    "cronAft",
                    &st,
                    norm.as_deref(),
                    webui_enable.then_some(webui_port.as_str()),
                );
            }

            if !webui_enable && cron_expr.trim().is_empty() {
                return 0;
            }

            wait_until_stopped(&stop).await;
            let _ = runtime.stop_all().await;
            0
        }

        "nocron" | "once" | "1" => {
            let started_at = Instant::now();
            if let Err(e) = run_update_once(
                &config,
                &args.ikuai_login_info,
                &effective_module,
                update_opts.as_ref(),
            )
            .await
            {
                eprintln!("[UPDATE:更新失败] {}", e);
                return 1;
            }

            let mode = match effective_run_mode.as_str() {
                "nocron" | "1" => "once",
                other => other,
            };
            let conf_path = display_conf_path(&config_path);
            print_once_done_banner(mode, &effective_module, &conf_path, started_at.elapsed());
            0
        }

        "clean" => {
            let started_at = Instant::now();
            if args.clean_tag.trim().is_empty() {
                eprintln!("[ERR:参数错误] Clean mode requires -tag (or cleanAll)");
                return 2;
            }
            println!("[MODE:运行模式] Clean mode");
            if args.clean_tag.trim() == ikb_core::ikuai::CLEAN_MODE_ALL {
                println!(
                    "[CLEAN:清理范围] Clearing all rules with prefix IKB (includes legacy notes)"
                );
            } else {
                println!(
                    "[CLEAN:清理范围] Clearing rules with TagName or Name: {}",
                    args.clean_tag
                );
            }

            // 避免在网络请求期间持有配置锁。
            // Avoid holding config lock while doing network requests.
            let cfg_snapshot = { Arc::clone(&*config.lock().await) };
            let clean_tag = args.clean_tag.to_string();

            if let Err(e) =
                ikb_core::app::run_clean(cfg_snapshot.as_ref(), &args.ikuai_login_info, &clean_tag)
                    .await
            {
                use ikb_core::app::CleanError;
                use ikb_core::session::LoginParamsError;

                match e {
                    CleanError::LoginParams(LoginParamsError::CliFormat) => {
                        eprintln!(
                            "[AUTH:登录认证] Command line parameter format error, please use -login http://ip,username,password"
                        );
                        return 2;
                    }
                    CleanError::LoginParams(other) => {
                        eprintln!("[AUTH:登录认证] {}", other);
                        return 2;
                    }
                    CleanError::MissingTag => {
                        eprintln!("[ERR:参数错误] Clean mode requires -tag (or cleanAll)");
                        return 2;
                    }
                    CleanError::Step { step, source } => {
                        match step {
                            "init_client" => {
                                eprintln!(
                                    "[LOGIN:登录失败] Failed to build iKuai client: {}",
                                    source
                                );
                            }
                            "login" => {
                                eprintln!("[LOGIN:登录失败] Failed to login to iKuai: {}", source);
                            }
                            "custom_isp" => {
                                eprintln!(
                                    "[CLEAN:清理失败] Failed to remove old custom ISP for tag {}: {}",
                                    clean_tag, source
                                );
                            }
                            "stream_domain" => {
                                eprintln!(
                                    "[CLEAN:清理失败] Failed to remove old domain streaming for tag {}: {}",
                                    clean_tag, source
                                );
                            }
                            "ip_group" => {
                                eprintln!(
                                    "[CLEAN:清理失败] Failed to remove old IP group for tag {}: {}",
                                    clean_tag, source
                                );
                            }
                            "ipv6_group" => {
                                eprintln!(
                                    "[CLEAN:清理失败] Failed to remove old IPv6 group for tag {}: {}",
                                    clean_tag, source
                                );
                            }
                            "stream_ipport" => {
                                eprintln!(
                                    "[CLEAN:清理失败] Failed to remove old port streaming for tag {}: {}",
                                    clean_tag, source
                                );
                            }
                            _ => {
                                eprintln!(
                                    "[CLEAN:清理失败] clean step {} failed: {}",
                                    step, source
                                );
                            }
                        }
                        return 1;
                    }
                }
            }

            let conf_path = display_conf_path(&config_path);
            print_clean_done_banner(
                &clean_tag,
                args.clean_tag.trim() == ikb_core::ikuai::CLEAN_MODE_ALL,
                &conf_path,
                started_at.elapsed(),
            );
            0
        }

        other => {
            if other == "web" {
                eprintln!(
                    "[ERR:参数错误] -r web 已移除：请使用 -r cron / cronAft，并在配置中启用 webui.enable=true"
                );
            } else {
                eprintln!("[ERR:参数错误] Invalid -r parameter: {}", other);
            }
            2
        }
    }
}

fn spawn_runtime_stdout_forwarder(runtime: Arc<RuntimeService>) {
    let use_color = std::io::stdout().is_terminal();
    let renderer = ikb_core::logger::Renderer::new(use_color);
    tokio::spawn(async move {
        let mut rx = runtime.subscribe_logs().await;
        loop {
            match rx.recv().await {
                Ok(rec) => {
                    println!("{}", renderer.render(&rec));
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {}
                Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
            }
        }
    });
}

async fn run_update_once(
    cfg: &Arc<tokio::sync::Mutex<Arc<ikb_core::config::Config>>>,
    cli_login: &str,
    module: &str,
    update_opts: &ikb_core::update::UpdateOptions,
) -> Result<(), String> {
    let use_color = std::io::stdout().is_terminal();
    let renderer = ikb_core::logger::Renderer::new(use_color);
    let sink: ikb_core::logger::LogSink = std::sync::Arc::new(move |rec| {
        println!("{}", renderer.render(&rec));
    });

    // 更新期间避免长时间持有配置锁：配置只读，拷贝一份用于本次任务。
    // Avoid holding config lock across awaits: clone config for this run.
    let cfg_snapshot = { Arc::clone(&*cfg.lock().await) };
    ikb_core::update::run_update_by_module(
        cfg_snapshot.as_ref(),
        cli_login,
        module,
        update_opts,
        sink,
    )
    .await
    .map_err(|e| e.to_string())
}

async fn run_export_stream_domain_to_txt(
    cfg: &Arc<tokio::sync::Mutex<Arc<ikb_core::config::Config>>>,
    export_path: &str,
) -> Result<(), String> {
    let use_color = std::io::stdout().is_terminal();
    let renderer = ikb_core::logger::Renderer::new(use_color);
    let sink: ikb_core::logger::LogSink = std::sync::Arc::new(move |rec| {
        println!("{}", renderer.render(&rec));
    });

    // Avoid holding config lock across awaits.
    let cfg_snapshot = { Arc::clone(&*cfg.lock().await) };
    ikb_core::update::export_stream_domain_to_txt(cfg_snapshot.as_ref(), export_path, sink)
        .await
        .map_err(|e| e.to_string())
}

fn parse_bool_flag(raw: &str) -> bool {
    let s = raw.trim().to_ascii_lowercase();
    !(s.is_empty() || s == "0" || s == "false" || s == "off" || s == "no")
}

async fn wait_until_stopped(stop: &Arc<AtomicBool>) {
    while !stop.load(Ordering::SeqCst) {
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
}
