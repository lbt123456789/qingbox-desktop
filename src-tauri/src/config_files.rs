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

pub fn write_codex(endpoint: &str, api_key: &str, model: &str) -> Result<WriteResult, String> {
    if api_key.trim().is_empty() {
        return Err("尚未获取到可用的 API Key，请先在账户页同步令牌".into());
    }
    let dir = codex_dir()?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建 Codex 配置目录：{e}"))?;

    let config_path = dir.join("config.toml");
    let auth_path = dir.join("auth.json");
    let mut backups = Vec::new();
    backup_if_exists(&config_path, &mut backups)?;
    backup_if_exists(&auth_path, &mut backups)?;

    let base_url = normalize_openai_base(endpoint);
    let existing = if config_path.exists() {
        fs::read_to_string(&config_path).map_err(|e| format!("读取 config.toml 失败：{e}"))?
    } else {
        String::new()
    };
    let mut config = format!(
        r#"# QingBox 官方接入配置
model_provider = "qingbox"
model = "{}"
cli_auth_credentials_store = "file"

[model_providers.qingbox]
name = "QingBox"
base_url = "{}"
wire_api = "responses"
requires_openai_auth = true
"#,
        escape_toml(model),
        escape_toml(&base_url)
    );
    let preserved = extract_mcp_sections(&existing);
    if !preserved.trim().is_empty() {
        config.push('\n');
        config.push_str(preserved.trim());
        config.push('\n');
    }
    fs::write(&config_path, config).map_err(|e| format!("写入 config.toml 失败：{e}"))?;

    let auth = serde_json::json!({
        "auth_mode": "apikey",
        "OPENAI_API_KEY": api_key.trim(),
    });
    fs::write(
        &auth_path,
        serde_json::to_string_pretty(&auth).map_err(|e| e.to_string())?,
    )
    .map_err(|e| format!("写入 auth.json 失败：{e}"))?;
    restrict_file(&auth_path);

    Ok(WriteResult {
        ok: true,
        message: "已写入 Codex 配置，并在覆盖前自动备份原文件。请重启 Codex 使配置生效。".into(),
        backups,
        written: vec![
            config_path.to_string_lossy().to_string(),
            auth_path.to_string_lossy().to_string(),
        ],
    })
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
        displayName: QingBox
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
      displayName: QingBox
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

fn extract_mcp_sections(content: &str) -> String {
    let mut kept = Vec::new();
    let mut keeping = false;
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') && trimmed.ends_with(']') {
            keeping = trimmed.starts_with("[mcp_servers.");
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
