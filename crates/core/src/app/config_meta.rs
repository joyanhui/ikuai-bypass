use std::path::{Path, PathBuf};

use crate::config::{Config, ConfigFormat, parse_config_text};

#[derive(Debug, Clone, serde::Serialize)]
pub struct ConfigMeta {
    #[serde(flatten)]
    pub config: serde_json::Value,
    pub conf_path: String,
    pub conf_format: String,
    pub raw_text: String,
    pub raw_yaml: String,
    pub config_value: serde_json::Value,
}

pub fn build_config_meta(cfg: &Config, config_path: &Path) -> Result<ConfigMeta, String> {
    let abs_path = to_abs_path(config_path);
    let raw_text = std::fs::read_to_string(&abs_path).unwrap_or_default();
    let format = ConfigFormat::from_path(&abs_path).unwrap_or(ConfigFormat::Yaml);
    build_config_meta_inner(cfg, &abs_path, format, raw_text)
}

pub fn build_config_meta_from_text(
    config_path: &Path,
    text: &str,
    format: ConfigFormat,
) -> Result<ConfigMeta, String> {
    let parsed = parse_config_text(text, format).map_err(|e| e.to_string())?;
    let abs_path = to_abs_path(config_path);
    build_config_meta_inner(&parsed.config, &abs_path, format, text.to_string())
}

fn build_config_meta_inner(
    cfg: &Config,
    abs_path: &Path,
    format: ConfigFormat,
    raw_text: String,
) -> Result<ConfigMeta, String> {
    let config =
        serde_json::to_value(cfg).map_err(|e| format!("Failed to encode config: {}", e))?;
    let config_value = if raw_text.trim().is_empty() {
        config.clone()
    } else {
        crate::config::parse_config_value(&raw_text, format).unwrap_or_else(|_| config.clone())
    };
    let raw_yaml = if format == ConfigFormat::Yaml {
        raw_text.clone()
    } else {
        String::new()
    };
    Ok(ConfigMeta {
        config,
        conf_path: abs_path.to_string_lossy().to_string(),
        conf_format: format.as_str().to_string(),
        raw_text,
        raw_yaml,
        config_value,
    })
}

fn to_abs_path(p: &Path) -> PathBuf {
    if p.is_absolute() {
        return p.to_path_buf();
    }
    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    cwd.join(p)
}
