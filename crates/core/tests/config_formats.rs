use std::fs;
use std::path::PathBuf;

use ikb_core::config::{
    Config, ConfigError, ConfigFormat, parse_config_text, resolve_config_path, save_online_config,
};

const YAML_CONFIG: &str = r#"
ikuai-url: http://192.168.9.1
username: admin
password: admin888
cron: "0 7 * * *"
mode: ispdomain
custom-isp:
  - tag: A
    url: https://example.com/a.txt
webui:
  enable: true
  port: "19001"
extra-field: keep-me
"#;

const LUA_CONFIG: &str = r#"
local port = 19000 + 1
return {
  ["ikuai-url"] = "http://192.168.9.1",
  username = "admin",
  password = "admin888",
  cron = "0 7 * * *",
  mode = "ispdomain",
  ["custom-isp"] = {
    { tag = "A", url = "https://example.com/a.txt" },
  },
  webui = { enable = true, port = tostring(port) },
  ["extra-field"] = "keep-me",
}
"#;

fn temp_dir(name: &str) -> PathBuf {
    let dir =
        std::env::temp_dir().join(format!("ikb-config-formats-{}-{name}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn yaml_and_lua_load_to_same_config() {
    let yaml_cfg = Config::load_from_yaml_str(YAML_CONFIG).unwrap();
    let lua_cfg = Config::load_from_lua_str(LUA_CONFIG).unwrap();
    assert_eq!(yaml_cfg, lua_cfg);
}

#[test]
fn lua_sandbox_blocks_os_io_package_debug() {
    for raw in [
        "return { username = os.getenv(\"HOME\") }",
        "os.execute(\"echo hi\") return {}",
        "return { username = io.open(\"/etc/passwd\"):read() }",
        "require(\"os\") return {}",
        "return { username = debug.getinfo(1).source }",
        "return { username = package.path }",
    ] {
        assert!(
            Config::load_from_lua_str(raw).is_err(),
            "sandbox should reject: {raw}"
        );
    }
}

#[test]
fn lua_infinite_loop_is_stopped() {
    let raw = "while true do end return {}";
    let err = Config::load_from_lua_str(raw).unwrap_err();
    assert!(err.to_string().contains("limit"), "unexpected error: {err}");
}

#[test]
fn lua_must_return_table() {
    assert!(Config::load_from_lua_str("return 42").is_err());
    assert!(Config::load_from_lua_str("").is_err());
}

#[test]
fn yaml_and_lua_coexistence_is_error() {
    let dir = temp_dir("coexist");
    fs::write(dir.join("config.yml"), YAML_CONFIG).unwrap();
    fs::write(dir.join("config.lua"), LUA_CONFIG).unwrap();
    let err = resolve_config_path(&dir.join("config.yml")).unwrap_err();
    assert!(matches!(err, ConfigError::MultipleConfigFiles(_)));
    assert!(Config::load_from_path(dir.join("config.lua")).is_err());
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn resolve_finds_lua_when_yaml_missing() {
    let dir = temp_dir("resolve-lua");
    fs::write(dir.join("config.lua"), LUA_CONFIG).unwrap();
    let resolved = resolve_config_path(&dir.join("config.yml")).unwrap();
    assert_eq!(resolved, dir.join("config.lua"));
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn online_save_converts_lua_to_yaml_with_backup() {
    let dir = temp_dir("convert");
    let lua_path = dir.join("config.lua");
    fs::write(&lua_path, LUA_CONFIG).unwrap();
    fs::write(dir.join("config.lua.backup"), "old backup").unwrap();

    let edited = LUA_CONFIG.replace("admin888", "newpass");
    let saved = save_online_config(&lua_path, &edited, ConfigFormat::Lua).unwrap();

    assert!(saved.converted_from_lua);
    assert_eq!(saved.path, dir.join("config.yml"));
    assert_eq!(saved.config.password, "newpass");
    assert!(!lua_path.exists());
    assert_eq!(
        fs::read_to_string(dir.join("config.lua.backup")).unwrap(),
        LUA_CONFIG
    );
    let yaml_text = fs::read_to_string(dir.join("config.yml")).unwrap();
    assert!(yaml_text.contains("extra-field: keep-me"));
    let reloaded = Config::load_from_path(dir.join("config.yml")).unwrap();
    assert_eq!(reloaded.password, "newpass");
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn online_save_visual_yaml_over_lua_converts() {
    let dir = temp_dir("convert-visual");
    let lua_path = dir.join("config.lua");
    fs::write(&lua_path, LUA_CONFIG).unwrap();

    let saved = save_online_config(&lua_path, YAML_CONFIG, ConfigFormat::Yaml).unwrap();

    assert!(saved.converted_from_lua);
    assert_eq!(saved.path, dir.join("config.yml"));
    assert!(dir.join("config.lua.backup").is_file());
    assert!(
        fs::read_to_string(dir.join("config.yml"))
            .unwrap()
            .contains("extra-field: keep-me")
    );
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn online_save_yaml_keeps_file_and_makes_backup() {
    let dir = temp_dir("save-yaml");
    let yaml_path = dir.join("config.yml");
    fs::write(&yaml_path, YAML_CONFIG).unwrap();

    let edited = YAML_CONFIG.replace("admin888", "newpass");
    let saved = save_online_config(&yaml_path, &edited, ConfigFormat::Yaml).unwrap();

    assert!(!saved.converted_from_lua);
    assert_eq!(saved.path, yaml_path);
    assert_eq!(fs::read_to_string(&yaml_path).unwrap(), edited);
    assert_eq!(
        fs::read_to_string(dir.join("config.yml.bak")).unwrap(),
        YAML_CONFIG
    );
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn online_save_invalid_text_writes_nothing() {
    let dir = temp_dir("save-invalid");
    let lua_path = dir.join("config.lua");
    fs::write(&lua_path, LUA_CONFIG).unwrap();

    assert!(save_online_config(&lua_path, "return {", ConfigFormat::Lua).is_err());
    assert_eq!(fs::read_to_string(&lua_path).unwrap(), LUA_CONFIG);
    assert!(!dir.join("config.yml").exists());
    assert!(!dir.join("config.lua.backup").exists());
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn parse_config_text_reports_explicit_mode() {
    assert!(
        parse_config_text(YAML_CONFIG, ConfigFormat::Yaml)
            .unwrap()
            .explicit_mode
    );
    assert!(
        parse_config_text(LUA_CONFIG, ConfigFormat::Lua)
            .unwrap()
            .explicit_mode
    );
    let no_mode = "ikuai-url: http://192.168.9.1\nusername: a\npassword: b\ncron: \"\"\n";
    assert!(
        !parse_config_text(no_mode, ConfigFormat::Yaml)
            .unwrap()
            .explicit_mode
    );
}
