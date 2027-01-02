use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

use crate::paths::{codex_dir, dsh_home, timestamp};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WriteResult {
    pub ok: bool,
    pub message: String,
    pub backups: Vec<String>,
    pub written: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CodexAccountSource {
    Lumi,
    Official,
    Custom,
}

impl CodexAccountSource {
    pub fn parse(value: &str) -> Result<Self, String> {
        match value.trim() {
            "lumi" => Ok(Self::Lumi),
            "official" => Ok(Self::Official),
            "custom" => Ok(Self::Custom),
            other => Err(format!("不支持的账号来源：{other}")),
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Lumi => "lumi",
            Self::Official => "official",
            Self::Custom => "custom",
        }
    }
}

pub fn write_codex(endpoint: &str, api_key: &str, model: &str) -> Result<WriteResult, String> {
    apply_codex_account("lumi", endpoint, api_key, "", model)
}

pub fn apply_codex_account(
    source: &str,
    endpoint: &str,
    api_key: &str,
    custom_base_url: &str,
    model: &str,
) -> Result<WriteResult, String> {
    let source = CodexAccountSource::parse(source)?;
    let model = normalize_model(model);
    let dir = codex_dir()?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建 Codex 配置目录：{e}"))?;

    let config_path = dir.join("config.toml");
    let auth_path = dir.join("auth.json");
    let env_path = qingbox_env_path(&dir);
    let mut backups = Vec::new();
    backup_if_exists(&config_path, &mut backups)?;
    backup_if_exists(&auth_path, &mut backups)?;

    let existing = read_optional(&config_path)?;
    let preserved = extract_plugin_sections(&existing);
    let mut written = Vec::new();

    match source {
        CodexAccountSource::Lumi => {
            if api_key.trim().is_empty() {
                return Err("尚未获取到可用的 API Key，请先在账户页同步令牌".into());
            }
            let base_url = normalize_openai_base(endpoint);
            let config = render_lumi_config(&model, &base_url, &preserved);
            atomic_write(&config_path, &config)?;
            write_api_key_auth(&auth_path, api_key.trim())?;
            write_qingbox_env(&env_path, api_key.trim())?;
            written.push(config_path.to_string_lossy().to_string());
            written.push(auth_path.to_string_lossy().to_string());
            written.push(env_path.to_string_lossy().to_string());
        }
        CodexAccountSource::Official => {
            let config = render_official_config(&model, &preserved);
            atomic_write(&config_path, &config)?;
            if auth_path.exists() {
                fs::remove_file(&auth_path).map_err(|e| format!("清除 Codex 登录缓存失败：{e}"))?;
            }
            if env_path.exists() {
                let _ = fs::remove_file(&env_path);
            }
            written.push(config_path.to_string_lossy().to_string());
        }
        CodexAccountSource::Custom => {
            if api_key.trim().is_empty() {
                return Err("请填写自有 API Key".into());
            }
            let base_url = if custom_base_url.trim().is_empty() {
                "https://api.openai.com/v1".to_string()
            } else {
                normalize_openai_base(custom_base_url)
            };
            let config = render_custom_config(&model, &base_url, &preserved);
            atomic_write(&config_path, &config)?;
            write_api_key_auth(&auth_path, api_key.trim())?;
            if env_path.exists() {
                let _ = fs::remove_file(&env_path);
            }
            written.push(config_path.to_string_lossy().to_string());
            written.push(auth_path.to_string_lossy().to_string());
        }
    }

    Ok(WriteResult {
        ok: true,
        message: match source {
            CodexAccountSource::Lumi => {
                "已切换为 Lumi 账号，并写入本机 Codex 配置。已启用插件已保留。".into()
            }
            CodexAccountSource::Official => {
                "已切换为官方账号。请在终端打开 Codex，使用 ChatGPT 会员账号登录。已启用插件已保留。"
                    .into()
            }
            CodexAccountSource::Custom => {
                "已切换为自有 API Key，并写入本机 Codex 配置。已启用插件已保留。".into()
            }
        },
        backups,
        written,
    })
}

pub fn reset_codex(clear_plugins: bool) -> Result<WriteResult, String> {
    let dir = codex_dir()?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建 Codex 配置目录：{e}"))?;
    let config_path = dir.join("config.toml");
    let auth_path = dir.join("auth.json");
    let env_path = qingbox_env_path(&dir);
    let mut backups = Vec::new();

    if config_path.exists() {
        let backup = PathBuf::from(format!(
            "{}.bak.{}",
            config_path.to_string_lossy(),
            timestamp()
        ));
        fs::copy(&config_path, &backup).map_err(|e| format!("备份 config.toml 失败：{e}"))?;
        backups.push(backup.to_string_lossy().to_string());
    }
    backup_if_exists(&auth_path, &mut backups)?;

    let existing = read_optional(&config_path)?;
    let preserved = if clear_plugins {
        String::new()
    } else {
        extract_plugin_sections(&existing)
    };
    let model = read_model(&existing).unwrap_or_else(|| "gpt-5-codex".into());
    let config = render_official_config(&model, &preserved);
    atomic_write(&config_path, &config)?;

    if auth_path.exists() {
        fs::remove_file(&auth_path).map_err(|e| format!("清除登录缓存失败：{e}"))?;
    }
    if env_path.exists() {
        let _ = fs::remove_file(&env_path);
    }

    let backup_hint = backups
        .iter()
        .find(|path| path.contains("config.toml.bak."))
        .cloned()
        .unwrap_or_else(|| "无（原先没有配置文件）".into());

    Ok(WriteResult {
        ok: true,
        message: format!(
            "Codex 已重置。原配置已备份到：{backup_hint}。{}",
            if clear_plugins {
                "插件配置已一并清空。"
            } else {
                "已启用插件配置已保留。"
            }
        ),
        backups,
        written: vec![config_path.to_string_lossy().to_string()],
    })
}

pub fn read_codex_account_source() -> Option<String> {
    let dir = codex_dir().ok()?;
    let config_path = dir.join("config.toml");
    if !config_path.exists() {
        return None;
    }
    let text = fs::read_to_string(config_path).ok()?;
    Some(detect_account_source(&text).as_str().to_string())
}

pub fn read_codex_model() -> Option<String> {
    let dir = codex_dir().ok()?;
    let text = fs::read_to_string(dir.join("config.toml")).ok()?;
    read_model(&text)
}

pub fn read_codex_custom_base_url() -> Option<String> {
    let dir = codex_dir().ok()?;
    let text = fs::read_to_string(dir.join("config.toml")).ok()?;
    if detect_account_source(&text) != CodexAccountSource::Custom {
        return None;
    }
    read_provider_base_url(&text, "custom")
}

pub fn write_dsh(endpoint: &str, api_key: &str, model: &str) -> Result<WriteResult, String> {
    if api_key.trim().is_empty() {
        return Err("尚未获取到可用的 API Key，请先在账户页同步令牌".into());
    }
    let home = dsh_home()?;
    fs::create_dir_all(&home).map_err(|e| format!("无法创建 DeepSeek Harness 目录：{e}"))?;
    restrict_dir(&home);

    let profile_dir = home.join("profiles/web");
    fs::create_dir_all(&profile_dir).map_err(|e| format!("无法创建配置目录：{e}"))?;

    let creds_path = home.join(".credentials.yaml");
    let patch_path = profile_dir.join("cordis.patch.yml");
    let settings_path = home.join("settings.yaml");
    let mut backups = Vec::new();
    backup_if_exists(&creds_path, &mut backups)?;
    backup_if_exists(&patch_path, &mut backups)?;
    backup_if_exists(&settings_path, &mut backups)?;

    upsert_credential(&creds_path, "QINGBOX_API_KEY", api_key.trim())?;
    restrict_file(&creds_path);

    let base_url = normalize_openai_base(endpoint);
    let patch = format!(
        r#"# BEGIN QINGBOX
- id: llm-pi-ai
  config:
    providers:
      qingbox:
        displayName: Lumi
        apiKeyEnv: QINGBOX_API_KEY
        api: openai-completions
        baseURL: {base_url}
        models:
          - id: {model}
            name: {model}
- id: agent-default-model
  config:
    provider: qingbox
    model: {model}
# END QINGBOX
"#
    );
    upsert_marked_block(&patch_path, &patch)?;

    let settings = format!(
        r#"# BEGIN QINGBOX
llm-pi-ai:
  providers:
    qingbox:
      displayName: Lumi
      apiKeyEnv: QINGBOX_API_KEY
      api: openai-completions
      baseURL: {base_url}
      models:
        - id: {model}
          name: {model}
agent-default-model:
  provider: qingbox
  model: {model}
# END QINGBOX
"#
    );
    upsert_marked_block(&settings_path, &settings)?;

    Ok(WriteResult {
        ok: true,
        message: "已写入 DeepSeek Harness 配置，并在覆盖前自动备份原文件。如界面未刷新，请重启工具。".into(),
        backups,
        written: vec![
            creds_path.to_string_lossy().to_string(),
            patch_path.to_string_lossy().to_string(),
            settings_path.to_string_lossy().to_string(),
        ],
    })
}

fn render_lumi_config(model: &str, base_url: &str, preserved: &str) -> String {
    let mut config = format!(
        r#"# Lumi 官方接入配置
model_provider = "qingbox"
model = "{}"
cli_auth_credentials_store = "file"

[model_providers.qingbox]
name = "Lumi"
base_url = "{}"
wire_api = "responses"
requires_openai_auth = true
env_key = "QINGBOX_API_KEY"
"#,
        escape_toml(model),
        escape_toml(base_url)
    );
    append_preserved(&mut config, preserved);
    config
}

fn render_custom_config(model: &str, base_url: &str, preserved: &str) -> String {
    let mut config = format!(
        r#"# Codex 自有 API Key
model_provider = "custom"
model = "{}"
cli_auth_credentials_store = "file"
forced_login_method = "api"

[model_providers.custom]
name = "Custom"
base_url = "{}"
wire_api = "responses"
requires_openai_auth = true
env_key = "OPENAI_API_KEY"
"#,
        escape_toml(model),
        escape_toml(base_url)
    );
    append_preserved(&mut config, preserved);
    config
}

fn render_official_config(model: &str, preserved: &str) -> String {
    let mut config = format!(
        r#"# Codex 官方账号
model = "{}"
cli_auth_credentials_store = "file"
forced_login_method = "chatgpt"
"#,
        escape_toml(model)
    );
    append_preserved(&mut config, preserved);
    config
}

fn append_preserved(config: &mut String, preserved: &str) {
    if !preserved.trim().is_empty() {
        config.push('\n');
        config.push_str(preserved.trim());
        config.push('\n');
    }
}

fn detect_account_source(content: &str) -> CodexAccountSource {
    let provider = read_root_value(content, "model_provider").unwrap_or_default();
    if provider == "qingbox" || content.contains("[model_providers.qingbox]") {
        CodexAccountSource::Lumi
    } else if provider == "custom" || content.contains("[model_providers.custom]") {
        CodexAccountSource::Custom
    } else {
        CodexAccountSource::Official
    }
}

fn read_model(content: &str) -> Option<String> {
    read_root_value(content, "model")
}

fn read_provider_base_url(content: &str, provider: &str) -> Option<String> {
    let header = format!("[model_providers.{provider}]");
    let mut in_section = false;
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') && trimmed.ends_with(']') {
            in_section = trimmed == header;
            continue;
        }
        if in_section {
            if let Some(value) = trimmed.strip_prefix("base_url") {
                if let Some(raw) = value.trim().strip_prefix('=') {
                    return Some(unquote_toml(raw.trim()));
                }
            }
        }
    }
    None
}

fn read_root_value(content: &str, key: &str) -> Option<String> {
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') {
            break;
        }
        if trimmed.starts_with('#') || trimmed.is_empty() {
            continue;
        }
        if let Some(rest) = trimmed.strip_prefix(key) {
            let rest = rest.trim();
            if let Some(raw) = rest.strip_prefix('=') {
                return Some(unquote_toml(raw.trim()));
            }
        }
    }
    None
}

fn write_api_key_auth(path: &Path, api_key: &str) -> Result<(), String> {
    let auth = serde_json::json!({
        "auth_mode": "apikey",
        "OPENAI_API_KEY": api_key,
    });
    atomic_write(
        path,
        &serde_json::to_string_pretty(&auth).map_err(|e| e.to_string())?,
    )?;
    restrict_file(path);
    Ok(())
}

fn qingbox_env_path(dir: &Path) -> PathBuf {
    dir.join(".qingbox-env")
}

fn write_qingbox_env(path: &Path, api_key: &str) -> Result<(), String> {
    let content = format!("QINGBOX_API_KEY={api_key}\nOPENAI_API_KEY={api_key}\n");
    atomic_write(path, &content)?;
    restrict_file(path);
    Ok(())
}

pub fn load_qingbox_env() -> Option<(String, String)> {
    let dir = codex_dir().ok()?;
    let text = fs::read_to_string(qingbox_env_path(&dir)).ok()?;
    let mut qingbox = String::new();
    let mut openai = String::new();
    for line in text.lines() {
        if let Some(value) = line.strip_prefix("QINGBOX_API_KEY=") {
            qingbox = value.trim().to_string();
        }
        if let Some(value) = line.strip_prefix("OPENAI_API_KEY=") {
            openai = value.trim().to_string();
        }
    }
    if qingbox.is_empty() && openai.is_empty() {
        None
    } else {
        Some((qingbox, openai))
    }
}

fn normalize_model(model: &str) -> String {
    let trimmed = model.trim();
    if trimmed.is_empty() {
        "gpt-5-codex".into()
    } else {
        trimmed.to_string()
    }
}

fn normalize_openai_base(endpoint: &str) -> String {
    let trimmed = endpoint.trim().trim_end_matches('/');
    if trimmed.ends_with("/v1") {
        trimmed.to_string()
    } else {
        format!("{trimmed}/v1")
    }
}

fn backup_if_exists(path: &Path, backups: &mut Vec<String>) -> Result<(), String> {
    if path.exists() {
        let backup = PathBuf::from(format!("{}.bak.{}", path.to_string_lossy(), timestamp()));
        fs::copy(path, &backup).map_err(|e| format!("备份 {} 失败：{e}", path.display()))?;
        backups.push(backup.to_string_lossy().to_string());
    }
    Ok(())
}

fn read_optional(path: &Path) -> Result<String, String> {
    if path.exists() {
        fs::read_to_string(path).map_err(|e| format!("读取 {} 失败：{e}", path.display()))
    } else {
        Ok(String::new())
    }
}

fn atomic_write(path: &Path, content: &str) -> Result<(), String> {
    let tmp = PathBuf::from(format!("{}.tmp.{}", path.to_string_lossy(), timestamp()));
    fs::write(&tmp, content).map_err(|e| format!("写入临时文件失败：{e}"))?;
    if path.exists() {
        fs::remove_file(path).map_err(|e| format!("替换 {} 失败：{e}", path.display()))?;
    }
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("写入 {} 失败：{e}", path.display())
    })?;
    Ok(())
}

fn upsert_credential(path: &Path, key: &str, value: &str) -> Result<(), String> {
    let mut lines: Vec<String> = if path.exists() {
        fs::read_to_string(path)
            .map_err(|e| format!("读取凭据文件失败：{e}"))?
            .lines()
            .map(|s| s.to_string())
            .collect()
    } else {
        Vec::new()
    };
    let prefix = format!("{key}:");
    let mut replaced = false;
    for line in &mut lines {
        if line.trim_start().starts_with(&prefix) {
            *line = format!("{key}: {value}");
            replaced = true;
            break;
        }
    }
    if !replaced {
        lines.push(format!("{key}: {value}"));
    }
    let mut content = lines.join("\n");
    if !content.ends_with('\n') {
        content.push('\n');
    }
    fs::write(path, content).map_err(|e| format!("写入凭据文件失败：{e}"))
}

fn upsert_marked_block(path: &Path, block: &str) -> Result<(), String> {
    let existing = if path.exists() {
        fs::read_to_string(path).map_err(|e| format!("读取 {} 失败：{e}", path.display()))?
    } else {
        String::new()
    };
    let begin = "# BEGIN QINGBOX";
    let end = "# END QINGBOX";
    let next = if let (Some(start), Some(stop)) = (existing.find(begin), existing.find(end)) {
        let after = stop + end.len();
        format!(
            "{}{}{}",
            &existing[..start],
            block.trim_end(),
            existing[after..].trim_start_matches('\n')
        )
    } else if existing.trim().is_empty() {
        block.to_string()
    } else {
        format!("{}\n\n{}", existing.trim_end(), block)
    };
    fs::write(path, next).map_err(|e| format!("写入 {} 失败：{e}", path.display()))
}

fn escape_toml(value: &str) -> String {
    value.replace('\\', "\\\\").replace('"', "\\\"")
}

fn unquote_toml(value: &str) -> String {
    let trimmed = value.trim();
    if trimmed.len() >= 2 && trimmed.starts_with('"') && trimmed.ends_with('"') {
        trimmed[1..trimmed.len() - 1]
            .replace("\\\"", "\"")
            .replace("\\\\", "\\")
    } else {
        trimmed.to_string()
    }
}

pub fn extract_plugin_sections(content: &str) -> String {
    let mut kept = Vec::new();
    let mut keeping = false;
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') && trimmed.ends_with(']') {
            keeping = trimmed.starts_with("[mcp_servers.")
                || trimmed == "[mcp_servers]"
                || trimmed.starts_with("[plugins.")
                || trimmed == "[plugins]";
        }
        if keeping {
            kept.push(line);
        }
    }
    kept.join("\n")
}

fn restrict_file(path: &Path) {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(path, fs::Permissions::from_mode(0o600));
    }
    #[cfg(not(unix))]
    {
        let _ = path;
    }
}

fn restrict_dir(path: &Path) {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(path, fs::Permissions::from_mode(0o700));
    }
    #[cfg(not(unix))]
    {
        let _ = path;
    }
}
