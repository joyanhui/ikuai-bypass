use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use thiserror::Error;

const EMBEDDED_DEFAULT_CONFIG_YAML: &str =
    include_str!(concat!(env!("CARGO_MANIFEST_DIR"), "/../../config.yml"));

mod duration_compat {
    use std::fmt;
    use std::time::Duration;

    use humantime_serde::re::humantime;
    use serde::de;
    use serde::{Deserializer, Serializer};

    pub fn serialize<S>(d: &Duration, s: S) -> Result<S::Ok, S::Error>
    where
        S: Serializer,
    {
        s.serialize_str(&humantime::format_duration(*d).to_string())
    }

    pub fn deserialize<'de, D>(deserializer: D) -> Result<Duration, D::Error>
    where
        D: Deserializer<'de>,
    {
        struct V;

        impl<'de> de::Visitor<'de> for V {
            type Value = Duration;

            fn expecting(&self, f: &mut fmt::Formatter) -> fmt::Result {
                write!(f, "duration as string or nanoseconds")
            }

            fn visit_u64<E>(self, v: u64) -> Result<Self::Value, E>
            where
                E: de::Error,
            {
                Ok(Duration::from_nanos(v))
            }

            fn visit_i64<E>(self, v: i64) -> Result<Self::Value, E>
            where
                E: de::Error,
            {
                if v < 0 {
                    return Err(E::custom("duration nanoseconds must be >= 0"));
                }
                Ok(Duration::from_nanos(v as u64))
            }

            fn visit_str<E>(self, v: &str) -> Result<Self::Value, E>
            where
                E: de::Error,
            {
                humantime::parse_duration(v).map_err(E::custom)
            }

            fn visit_string<E>(self, v: String) -> Result<Self::Value, E>
            where
                E: de::Error,
            {
                self.visit_str(&v)
            }
        }

        deserializer.deserialize_any(V)
    }
}

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("read config failed: {0}")]
    ReadFailed(std::io::Error),
    #[error("write config failed: {0}")]
    WriteFailed(std::io::Error),
    #[error("parse yaml failed: {0}")]
    ParseFailed(#[from] serde_norway::Error),
    #[error("parse lua failed: {0}")]
    ParseLuaFailed(String),
    #[error("multiple config files found, keep only one of: {0}")]
    MultipleConfigFiles(String),
    #[error("unsupported config format: {0}")]
    InvalidFormat(String),
    #[error("security violation: file extension must be .yml, .yaml or .lua")]
    InvalidExtension,
    #[error("security violation: cannot write to a symbolic link")]
    SymlinkDenied,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ConfigFormat {
    Yaml,
    Lua,
}

impl ConfigFormat {
    pub fn from_path(path: &Path) -> Option<Self> {
        let ext = path.extension().and_then(OsStr::to_str)?;
        Self::from_name(ext)
    }

    pub fn from_name(name: &str) -> Option<Self> {
        match name.to_ascii_lowercase().as_str() {
            "yml" | "yaml" => Some(Self::Yaml),
            "lua" => Some(Self::Lua),
            _ => None,
        }
    }

    pub fn as_str(&self) -> &str {
        match self {
            Self::Yaml => "yaml",
            Self::Lua => "lua",
        }
    }
}

pub struct ParsedConfig {
    pub config: Config,
    pub value: serde_json::Value,
    pub explicit_mode: bool,
}

pub struct SavedConfig {
    pub config: Config,
    pub path: PathBuf,
    pub format: ConfigFormat,
    pub yaml_text: String,
    pub converted_from_lua: bool,
    pub explicit_mode: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct CustomIspItem {
    #[serde(rename = "tag")]
    pub tag: String,
    #[serde(rename = "url")]
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct StreamDomainItem {
    #[serde(rename = "interface")]
    pub interface: String,
    #[serde(rename = "src-addr", default)]
    pub src_addr: String,
    #[serde(rename = "src-addr-opt-ipgroup", default)]
    pub src_addr_opt_ipgroup: String,
    #[serde(rename = "url")]
    pub url: String,
    #[serde(rename = "tag", default)]
    pub tag: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct IpGroupItem {
    #[serde(rename = "tag")]
    pub tag: String,
    #[serde(rename = "url")]
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Ipv6GroupItem {
    #[serde(rename = "tag")]
    pub tag: String,
    #[serde(rename = "url")]
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct StreamIpPortItem {
    #[serde(rename = "opt-tagname", default)]
    pub opt_tagname: String,
    #[serde(rename = "type")]
    pub r#type: String,
    #[serde(rename = "interface", default)]
    pub interface: String,
    #[serde(rename = "nexthop", default)]
    pub nexthop: String,
    #[serde(rename = "src-addr", default)]
    pub src_addr: String,
    #[serde(rename = "src-addr-opt-ipgroup", default)]
    pub src_addr_opt_ipgroup: String,
    #[serde(rename = "src-addr-inv", default)]
    pub src_addr_inv: i64,
    #[serde(rename = "ip-group", default)]
    pub ip_group: String,
    #[serde(rename = "dst-addr-inv", default)]
    pub dst_addr_inv: i64,
    #[serde(rename = "prio", default)]
    pub prio: i64,
    #[serde(rename = "mode")]
    pub mode: i64,
    #[serde(rename = "ifaceband")]
    pub ifaceband: i64,
    #[serde(rename = "protocol", default)]
    pub protocol: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct WebUiConfig {
    #[serde(rename = "port", default)]
    pub port: String,
    #[serde(rename = "user", default)]
    pub user: String,
    #[serde(rename = "pass", default)]
    pub pass: String,
    #[serde(rename = "enable", default)]
    pub enable: bool,
    #[serde(rename = "cdn-prefix", default)]
    pub cdn_prefix: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct MaxNumberOfOneRecordsConfig {
    #[serde(rename = "Isp", default)]
    pub isp: i64,
    #[serde(rename = "Ipv4", default)]
    pub ipv4: i64,
    #[serde(rename = "Ipv6", default)]
    pub ipv6: i64,
    #[serde(rename = "Domain", default)]
    pub domain: i64,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
pub enum ProxyMode {
    #[serde(rename = "custom")]
    Custom,
    #[serde(rename = "system", alias = "disabled")]
    System,
    #[serde(
        rename = "smart",
        alias = "onlyGithubApi",
        alias = "only-github-api",
        alias = "only_github_api"
    )]
    #[default]
    Smart,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ProxyConfig {
    #[serde(default)]
    pub mode: ProxyMode,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub user: String,
    #[serde(default)]
    pub pass: String,
}

impl Default for ProxyConfig {
    fn default() -> Self {
        Self {
            mode: ProxyMode::Smart,
            url: String::new(),
            user: String::new(),
            pass: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Config {
    #[serde(rename = "ikuai-url")]
    pub ikuai_url: String,
    #[serde(rename = "ikuai-url-ignore-cert", default)]
    pub ikuai_url_ignore_cert: bool,
    #[serde(rename = "username")]
    pub username: String,
    #[serde(rename = "password")]
    pub password: String,
    #[serde(rename = "cron")]
    pub cron: String,

    #[serde(rename = "AddErrRetryWait", with = "duration_compat", default)]
    pub add_err_retry_wait: Duration,
    #[serde(rename = "AddWait", with = "duration_compat", default)]
    pub add_wait: Duration,

    #[serde(rename = "run-mode", default)]
    pub run_mode: String,
    #[serde(rename = "mode", default)]
    pub module: String,

    #[serde(rename = "github-proxy", default)]
    pub github_proxy: String,

    /// Global HTTP proxy configuration.
    /// 全局 HTTP 代理配置。
    #[serde(rename = "proxy", default)]
    pub proxy: ProxyConfig,

    #[serde(rename = "custom-isp", default)]
    pub custom_isp: Vec<CustomIspItem>,
    #[serde(rename = "stream-domain", default)]
    pub stream_domain: Vec<StreamDomainItem>,
    #[serde(rename = "ip-group", default)]
    pub ip_group: Vec<IpGroupItem>,
    #[serde(rename = "ipv6-group", default)]
    pub ipv6_group: Vec<Ipv6GroupItem>,
    #[serde(rename = "stream-ipport", default)]
    pub stream_ipport: Vec<StreamIpPortItem>,

    #[serde(rename = "webui", default)]
    pub webui: WebUiConfig,
    #[serde(rename = "MaxNumberOfOneRecords", default)]
    pub max_number_of_one_records: MaxNumberOfOneRecordsConfig,
}

impl Config {
    pub fn embedded_default_yaml() -> &'static str {
        EMBEDDED_DEFAULT_CONFIG_YAML
    }

    pub fn load_embedded_default() -> Result<Self, ConfigError> {
        Self::load_from_yaml_str(Self::embedded_default_yaml())
    }

    pub fn write_embedded_default_to_path(path: impl AsRef<Path>) -> Result<Self, ConfigError> {
        let raw = Self::embedded_default_yaml();
        let cfg = Self::load_from_yaml_str(raw)?;
        write_config_file(path.as_ref(), raw.as_bytes())?;
        Ok(cfg)
    }

    pub fn load_from_yaml_str(raw: &str) -> Result<Self, ConfigError> {
        let mut cfg: Config = serde_norway::from_str(raw)?;
        cfg.apply_defaults();
        Ok(cfg)
    }

    pub fn load_from_lua_str(raw: &str) -> Result<Self, ConfigError> {
        Ok(parse_config_text(raw, ConfigFormat::Lua)?.config)
    }

    pub fn load_from_str(raw: &str, format: ConfigFormat) -> Result<Self, ConfigError> {
        Ok(parse_config_text(raw, format)?.config)
    }

    pub fn load_from_path(path: impl AsRef<Path>) -> Result<Self, ConfigError> {
        let path = path.as_ref();
        let format = ConfigFormat::from_path(path).ok_or(ConfigError::InvalidExtension)?;
        check_config_conflicts(path)?;
        let raw = fs::read_to_string(path).map_err(ConfigError::ReadFailed)?;
        Self::load_from_str(&raw, format)
    }

    pub fn apply_defaults(&mut self) {
        fn normalize_binary_flag(value: i64) -> i64 {
            if value == 1 { 1 } else { 0 }
        }

        // WebUI defaults.
        // WebUI 默认值。
        if self.webui.port.trim().is_empty() {
            // Keep consistent with docs and frontend defaults.
            // 与文档/前端默认值保持一致。
            self.webui.port = "19001".to_string();
        } else {
            self.webui.port = self.webui.port.trim().to_string();
        }

        if self.webui.cdn_prefix.is_empty() {
            self.webui.cdn_prefix = "https://cdn.jsdelivr.net/npm".to_string();
        }

        if self.run_mode.is_empty() {
            self.run_mode = "cronAft".to_string();
        }
        if self.module.is_empty() {
            self.module = "ispdomain".to_string();
        }

        if self.max_number_of_one_records.isp == 0 {
            self.max_number_of_one_records.isp = 5000;
        }
        if self.max_number_of_one_records.ipv4 == 0 {
            self.max_number_of_one_records.ipv4 = 1000;
        }
        if self.max_number_of_one_records.ipv6 == 0 {
            self.max_number_of_one_records.ipv6 = 1000;
        }
        if self.max_number_of_one_records.domain == 0 {
            self.max_number_of_one_records.domain = 5000;
        }

        for item in &mut self.stream_domain {
            if item.tag.is_empty() {
                item.tag = item.interface.to_string();
            }
        }

        for item in &mut self.stream_ipport {
            item.src_addr_inv = normalize_binary_flag(item.src_addr_inv);
            item.dst_addr_inv = normalize_binary_flag(item.dst_addr_inv);
        }

        // Proxy defaults & normalization.
        // 代理默认值与标准化处理。
        self.proxy.url = self.proxy.url.trim().to_string();
        self.proxy.user = self.proxy.user.trim().to_string();
        self.proxy.pass = self.proxy.pass.trim().to_string();
        if matches!(self.proxy.mode, ProxyMode::Custom) && self.proxy.url.is_empty() {
            self.proxy.url = "http://127.0.0.1:7890".to_string();
        }
        /* 配置文件应该做为唯一的配置来源
        // Environment variable overrides (for Docker / ipkg deployment).
        // Only override when the env var is set and non-empty, so that
        // config-file-only users are not affected.
        // 环境变量覆盖（用于 Docker / ipkg 部署场景）。
        // 仅当环境变量已设置且非空时才覆盖，确保纯配置文件用户不受影响。
        if let Ok(v) = std::env::var("IKUAI_URL") {
            if !v.trim().is_empty() {
                self.ikuai_url = v.trim().to_string();
            }
        }
        if let Ok(v) = std::env::var("IKUAI_USERNAME") {
            if !v.trim().is_empty() {
                self.username = v.trim().to_string();
            }
        }
        if let Ok(v) = std::env::var("IKUAI_PASSWORD") {
            if !v.trim().is_empty() {
                self.password = v.trim().to_string();
            }
        }
        if let Ok(v) = std::env::var("WEBUI_USER") {
            if !v.trim().is_empty() {
                self.webui.user = v.trim().to_string();
            }
        }
        if let Ok(v) = std::env::var("WEBUI_PASS") {
            if !v.trim().is_empty() {
                self.webui.pass = v.trim().to_string();
            }
        }
        */
    }

    pub fn save_to_path(&self, path: impl AsRef<Path>) -> Result<(), ConfigError> {
        let data = serde_norway::to_string(self)?;
        write_config_file(path.as_ref(), data.as_bytes())
    }

    pub fn validate_and_save_raw_yaml(
        raw: &str,
        path: impl AsRef<Path>,
    ) -> Result<Self, ConfigError> {
        Ok(save_online_config(path.as_ref(), raw, ConfigFormat::Yaml)?.config)
    }

    pub fn yaml_has_explicit_mode(raw: &str) -> bool {
        Self::raw_has_explicit_mode(raw, ConfigFormat::Yaml)
    }

    pub fn raw_has_explicit_mode(raw: &str, format: ConfigFormat) -> bool {
        parse_config_value(raw, format)
            .map(|value| value.get("mode").is_some())
            .unwrap_or(false)
    }
}

pub fn parse_config_text(raw: &str, format: ConfigFormat) -> Result<ParsedConfig, ConfigError> {
    match format {
        ConfigFormat::Yaml => {
            let config = Config::load_from_yaml_str(raw)?;
            let value = parse_config_value(raw, format)?;
            let explicit_mode = value.get("mode").is_some();
            Ok(ParsedConfig {
                config,
                value,
                explicit_mode,
            })
        }
        ConfigFormat::Lua => parse_lua_config(raw),
    }
}

pub fn parse_config_value(
    raw: &str,
    format: ConfigFormat,
) -> Result<serde_json::Value, ConfigError> {
    match format {
        ConfigFormat::Yaml => {
            let value: serde_norway::Value = serde_norway::from_str(raw)?;
            Ok(yaml_value_to_json(value))
        }
        ConfigFormat::Lua => Ok(parse_lua_config(raw)?.value),
    }
}

fn yaml_value_to_json(value: serde_norway::Value) -> serde_json::Value {
    match value {
        serde_norway::Value::Null => serde_json::Value::Null,
        serde_norway::Value::Bool(v) => serde_json::Value::Bool(v),
        serde_norway::Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                serde_json::Value::Number(i.into())
            } else if let Some(u) = n.as_u64() {
                serde_json::Value::Number(u.into())
            } else if let Some(f) = n.as_f64() {
                serde_json::Number::from_f64(f)
                    .map(serde_json::Value::Number)
                    .unwrap_or(serde_json::Value::Null)
            } else {
                serde_json::Value::String(n.to_string())
            }
        }
        serde_norway::Value::String(v) => serde_json::Value::String(v),
        serde_norway::Value::Sequence(items) => {
            serde_json::Value::Array(items.into_iter().map(yaml_value_to_json).collect())
        }
        serde_norway::Value::Mapping(mapping) => {
            let mut object = serde_json::Map::new();
            for (key, item) in mapping {
                let key = match key {
                    serde_norway::Value::String(v) => v,
                    other => match yaml_value_to_json(other) {
                        serde_json::Value::String(v) => v,
                        v => v.to_string(),
                    },
                };
                object.insert(key, yaml_value_to_json(item));
            }
            serde_json::Value::Object(object)
        }
        serde_norway::Value::Tagged(tagged) => yaml_value_to_json(tagged.value),
    }
}

fn lua_error(err: mlua::Error) -> ConfigError {
    ConfigError::ParseLuaFailed(err.to_string())
}

fn parse_lua_config(raw: &str) -> Result<ParsedConfig, ConfigError> {
    use mlua::LuaSerdeExt;

    if raw.as_bytes().starts_with(b"Lua") {
        return Err(ConfigError::ParseLuaFailed(
            "lua bytecode config is not allowed".to_string(),
        ));
    }
    let lua = mlua::Lua::new_with(
        mlua::StdLib::TABLE | mlua::StdLib::STRING | mlua::StdLib::MATH | mlua::StdLib::UTF8,
        mlua::LuaOptions::default(),
    )
    .map_err(lua_error)?;
    lua.set_memory_limit(16 * 1024 * 1024).map_err(lua_error)?;
    let globals = lua.globals();
    for name in [
        "os",
        "io",
        "package",
        "debug",
        "coroutine",
        "require",
        "dofile",
        "loadfile",
        "load",
        "loadstring",
        "print",
        "warn",
        "collectgarbage",
    ] {
        globals.set(name, mlua::Value::Nil).map_err(lua_error)?;
    }
    let counter = Arc::new(AtomicU64::new(0));
    let hook_counter = Arc::clone(&counter);
    let started = Instant::now();
    lua.set_hook(
        mlua::HookTriggers::new().every_nth_instruction(1000),
        move |_lua, _debug| {
            let ticks = hook_counter.fetch_add(1, Ordering::Relaxed) + 1;
            if ticks > 10_000 || started.elapsed() > Duration::from_secs(2) {
                return Err(mlua::Error::RuntimeError(
                    "lua config execution limit exceeded".to_string(),
                ));
            }
            Ok(mlua::VmState::Continue)
        },
    )
    .map_err(lua_error)?;
    let value = lua
        .load(raw)
        .set_name("config.lua")
        .eval::<mlua::Value>()
        .map_err(lua_error)?;
    let table = match value {
        mlua::Value::Table(table) => table,
        _ => {
            return Err(ConfigError::ParseLuaFailed(
                "lua config must return a table".to_string(),
            ));
        }
    };
    let mut config: Config = lua
        .from_value(mlua::Value::Table(table.clone()))
        .map_err(lua_error)?;
    config.apply_defaults();
    let json_value = if table.is_empty() {
        serde_json::Value::Object(serde_json::Map::new())
    } else {
        lua.from_value::<serde_json::Value>(mlua::Value::Table(table))
            .map_err(lua_error)?
    };
    let explicit_mode = json_value.get("mode").is_some();
    Ok(ParsedConfig {
        config,
        value: json_value,
        explicit_mode,
    })
}

pub fn sibling_config_paths(path: &Path) -> Vec<PathBuf> {
    let Some(stem) = path.file_stem().and_then(OsStr::to_str) else {
        return Vec::new();
    };
    let parent = path.parent().unwrap_or_else(|| Path::new(""));
    ["yml", "yaml", "lua"]
        .iter()
        .map(|ext| parent.join(format!("{stem}.{ext}")))
        .filter(|candidate| candidate.is_file())
        .collect()
}

pub fn check_config_conflicts(path: &Path) -> Result<(), ConfigError> {
    let candidates = sibling_config_paths(path);
    if candidates.len() > 1 {
        let list = candidates
            .iter()
            .map(|candidate| candidate.display().to_string())
            .collect::<Vec<_>>()
            .join(", ");
        return Err(ConfigError::MultipleConfigFiles(list));
    }
    Ok(())
}

pub fn resolve_config_path(requested: &Path) -> Result<PathBuf, ConfigError> {
    let candidates = sibling_config_paths(requested);
    if candidates.len() > 1 {
        let list = candidates
            .iter()
            .map(|candidate| candidate.display().to_string())
            .collect::<Vec<_>>()
            .join(", ");
        return Err(ConfigError::MultipleConfigFiles(list));
    }
    if let Some(existing) = candidates.into_iter().next() {
        return Ok(existing);
    }
    Ok(requested.to_path_buf())
}

pub fn save_online_config(
    current_path: &Path,
    text: &str,
    text_format: ConfigFormat,
) -> Result<SavedConfig, ConfigError> {
    let current_format =
        ConfigFormat::from_path(current_path).ok_or(ConfigError::InvalidExtension)?;
    check_config_conflicts(current_path)?;
    let parsed = parse_config_text(text, text_format)?;
    match current_format {
        ConfigFormat::Yaml => {
            if text_format != ConfigFormat::Yaml {
                return Err(ConfigError::InvalidFormat(
                    "yaml config file only accepts yaml text".to_string(),
                ));
            }
            validate_save_path(current_path)?;
            backup_config_file(current_path)?;
            write_config_file(current_path, text.as_bytes())?;
            Ok(SavedConfig {
                config: parsed.config,
                path: current_path.to_path_buf(),
                format: ConfigFormat::Yaml,
                yaml_text: text.to_string(),
                converted_from_lua: false,
                explicit_mode: parsed.explicit_mode,
            })
        }
        ConfigFormat::Lua => {
            let yaml_text = match text_format {
                ConfigFormat::Yaml => text.to_string(),
                ConfigFormat::Lua => serde_norway::to_string(&parsed.value)?,
            };
            let config = Config::load_from_yaml_str(&yaml_text)?;
            let target_path = current_path.with_extension("yml");
            if target_path.exists() {
                return Err(ConfigError::MultipleConfigFiles(format!(
                    "{}, {}",
                    current_path.display(),
                    target_path.display()
                )));
            }
            validate_save_path(&target_path)?;
            ensure_parent_dir(&target_path)?;
            let temp_path = temp_config_path(&target_path);
            write_temp_config_file(&temp_path, yaml_text.as_bytes())?;
            let backup_path = PathBuf::from(format!("{}.backup", current_path.display()));
            if backup_path.symlink_metadata().is_ok() {
                fs::remove_file(&backup_path).map_err(ConfigError::WriteFailed)?;
            }
            if let Err(err) = fs::rename(current_path, &backup_path) {
                let _ = fs::remove_file(&temp_path);
                return Err(ConfigError::WriteFailed(err));
            }
            if let Err(err) = fs::rename(&temp_path, &target_path) {
                let _ = fs::rename(&backup_path, current_path);
                let _ = fs::remove_file(&temp_path);
                return Err(ConfigError::WriteFailed(err));
            }
            Ok(SavedConfig {
                config,
                path: target_path,
                format: ConfigFormat::Yaml,
                yaml_text,
                converted_from_lua: true,
                explicit_mode: parsed.explicit_mode,
            })
        }
    }
}

fn temp_config_path(path: &Path) -> PathBuf {
    PathBuf::from(format!("{}.tmp", path.display()))
}

fn write_temp_config_file(path: &Path, data: &[u8]) -> Result<(), ConfigError> {
    #[cfg(unix)]
    {
        use std::io::Write;
        use std::os::unix::fs::OpenOptionsExt;
        let mut options = fs::OpenOptions::new();
        options.create(true).truncate(true).write(true).mode(0o600);
        let mut file = options.open(path).map_err(ConfigError::WriteFailed)?;
        file.write_all(data).map_err(ConfigError::WriteFailed)?;
        file.sync_all().map_err(ConfigError::WriteFailed)?;
        Ok(())
    }

    #[cfg(not(unix))]
    {
        fs::write(path, data).map_err(ConfigError::WriteFailed)
    }
}

fn backup_config_file(path: &Path) -> Result<(), ConfigError> {
    if !path.is_file() {
        return Ok(());
    }
    let backup_path = PathBuf::from(format!("{}.bak", path.display()));
    fs::copy(path, &backup_path).map_err(ConfigError::WriteFailed)?;
    Ok(())
}

fn write_config_file(path: &Path, data: &[u8]) -> Result<(), ConfigError> {
    validate_save_path(path)?;
    ensure_parent_dir(path)?;
    let temp_path = temp_config_path(path);
    write_temp_config_file(&temp_path, data)?;
    if let Err(err) = fs::rename(&temp_path, path) {
        let _ = fs::remove_file(&temp_path);
        return Err(ConfigError::WriteFailed(err));
    }
    Ok(())
}

fn ensure_parent_dir(path: &Path) -> Result<(), ConfigError> {
    if let Some(parent) = path.parent()
        && !parent.as_os_str().is_empty()
    {
        fs::create_dir_all(parent).map_err(ConfigError::WriteFailed)?;
    }
    Ok(())
}

pub fn validate_config_path(path: &Path) -> Result<(), ConfigError> {
    if ConfigFormat::from_path(path).is_none() {
        return Err(ConfigError::InvalidExtension);
    }
    match fs::symlink_metadata(path) {
        Ok(meta) => {
            if meta.file_type().is_symlink() {
                return Err(ConfigError::SymlinkDenied);
            }
        }
        Err(e) => {
            if e.kind() != std::io::ErrorKind::NotFound {
                return Err(ConfigError::ReadFailed(e));
            }
        }
    }
    Ok(())
}

pub fn validate_save_path(path: &Path) -> Result<(), ConfigError> {
    let ext = path.extension().and_then(OsStr::to_str).unwrap_or_default();
    let ext = ext.to_ascii_lowercase();
    if ext != "yml" && ext != "yaml" {
        return Err(ConfigError::InvalidExtension);
    }

    match fs::symlink_metadata(path) {
        Ok(meta) => {
            if meta.file_type().is_symlink() {
                return Err(ConfigError::SymlinkDenied);
            }
        }
        Err(e) => {
            if e.kind() != std::io::ErrorKind::NotFound {
                return Err(ConfigError::ReadFailed(e));
            }
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_apply_defaults_empty_fields() {
        let raw = r#"
username: admin
password: admin888
ikuai-url: http://192.168.1.1
cron: 0 7 * * *
"#;
        let cfg = Config::load_from_yaml_str(raw).unwrap();
        assert_eq!(cfg.run_mode, "cronAft", "empty run-mode should default to cronAft");
        assert_eq!(cfg.module, "ispdomain", "empty module should default to ispdomain");
    }

    #[test]
    fn test_apply_defaults_preserves_set_values() {
        let raw = r#"
username: admin
password: admin888
ikuai-url: http://192.168.1.1
cron: 0 7 * * *
run-mode: once
mode: ipgroup
"#;
        let cfg = Config::load_from_yaml_str(raw).unwrap();
        assert_eq!(cfg.run_mode, "once", "explicit run-mode should be kept");
        assert_eq!(cfg.module, "ipgroup", "explicit mode should be kept");
    }

    #[test]
    fn test_apply_defaults_old_spdomain_is_rejected() {
        let raw = r#"
username: admin
password: admin888
ikuai-url: http://192.168.1.1
cron: 0 7 * * *
mode: spdomain
"#;
        let cfg = Config::load_from_yaml_str(raw).unwrap();
        assert_eq!(cfg.module, "spdomain", "apply_defaults does NOT fix spdomain");
        assert!(
            crate::runner::validate_module(&cfg.module).is_err(),
            "spdomain should fail validate_module"
        );
    }

    #[test]
    fn test_embedded_default_has_correct_mode() {
        let cfg = Config::load_embedded_default().unwrap();
        assert_eq!(cfg.run_mode, "cronAft");
        assert_eq!(cfg.module, "ispdomain");
    }
}
