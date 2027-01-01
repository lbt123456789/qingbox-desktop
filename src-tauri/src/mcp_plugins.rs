use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

use crate::paths::{codex_dir, timestamp};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TogglePluginResult {
    pub ok: bool,
    pub backup: Option<String>,
    pub message: String,
    pub configured_fields: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginListResult {
    pub enabled_ids: Vec<String>,
    pub configured_fields: HashMap<String, Vec<String>>,
    pub env: HashMap<String, HashMap<String, String>>,
}

pub fn list_plugins() -> Result<PluginListResult, String> {
    let path = config_path()?;
    if !path.exists() {
        return Ok(PluginListResult {
            enabled_ids: Vec::new(),
            configured_fields: HashMap::new(),
            env: HashMap::new(),
        });
    }
    let content = fs::read_to_string(&path).map_err(|e| format!("读取 Codex 配置失败：{e}"))?;
    let enabled_ids = enabled_ids(&content);
    let env = read_plugin_envs(&content);
    let mut configured_fields = HashMap::new();
    for (plugin_id, values) in &env {
        let mut keys: Vec<String> = values
            .iter()
            .filter(|(_, value)| !value.trim().is_empty())
            .map(|(key, _)| key.clone())
            .collect();
        keys.sort();
        configured_fields.insert(plugin_id.clone(), keys);
    }
    Ok(PluginListResult {
        enabled_ids,
        configured_fields,
        env,
    })
}

pub fn toggle(
    plugin_id: &str,
    enabled: bool,
    command: &str,
    args: &[String],
    env: &HashMap<String, String>,
) -> Result<TogglePluginResult, String> {
    let id = sanitize_id(plugin_id)?;
    if command.trim().is_empty() {
        return Err("插件启动命令不能为空。".into());
    }
    for key in env.keys() {
        if key.is_empty() || !key.chars().all(|ch| ch.is_ascii_alphanumeric() || ch == '_') {
            return Err("插件参数名无效。".into());
        }
    }

    let dir = codex_dir()?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建 Codex 配置目录：{e}"))?;
    let path = dir.join("config.toml");
    let existing = if path.exists() {
        fs::read_to_string(&path).map_err(|e| format!("读取 Codex 配置失败：{e}"))?
    } else {
        String::new()
    };

    let mut backup = None;
    if path.exists() {
        let backup_path = PathBuf::from(format!("{}.bak.{}", path.to_string_lossy(), timestamp()));
        fs::copy(&path, &backup_path).map_err(|e| format!("备份 Codex 配置失败：{e}"))?;
        backup = Some(backup_path.to_string_lossy().to_string());
    }

    let stripped = remove_plugin_sections(&existing, &id);
    let next = if enabled {
        let mut content = stripped.trim_end().to_string();
        if !content.is_empty() {
            content.push_str("\n\n");
        }
        content.push_str(&render_section(&id, command, args, env));
        content.push('\n');
        content
    } else if stripped.trim().is_empty() {
        String::new()
    } else {
        let mut content = stripped.trim_end().to_string();
        content.push('\n');
        content
    };

    fs::write(&path, next).map_err(|e| format!("写入 Codex 配置失败：{e}"))?;
    let mut configured_fields: Vec<String> = if enabled {
        env.iter()
            .filter(|(_, value)| !value.trim().is_empty())
            .map(|(key, _)| key.clone())
            .collect()
    } else {
        Vec::new()
    };
    configured_fields.sort();
    Ok(TogglePluginResult {
        ok: true,
        backup,
        message: if enabled {
            "已写入插件配置，并自动备份原配置。".into()
        } else {
            "已关闭插件，并自动备份原配置。".into()
        },
        configured_fields,
    })
}

fn config_path() -> Result<PathBuf, String> {
    Ok(codex_dir()?.join("config.toml"))
}

fn sanitize_id(plugin_id: &str) -> Result<String, String> {
    let id = plugin_id.trim();
    if id.is_empty()
        || !id
            .chars()
            .all(|ch| ch.is_ascii_lowercase() || ch.is_ascii_digit() || ch == '-')
    {
        return Err("插件标识无效。".into());
    }
    Ok(id.to_string())
}

fn read_plugin_envs(content: &str) -> HashMap<String, HashMap<String, String>> {
    let mut envs: HashMap<String, HashMap<String, String>> = HashMap::new();
    let mut current: Option<String> = None;

    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') && trimmed.ends_with(']') {
            current = trimmed
                .strip_prefix("[mcp_servers.")
                .and_then(|rest| rest.strip_suffix(".env]"))
                .filter(|id| !id.is_empty() && !id.contains('.'))
                .map(|id| id.to_string());
            continue;
        }
        let Some(plugin_id) = current.as_ref() else {
            continue;
        };
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let Some((key, raw)) = trimmed.split_once('=') else {
            continue;
        };
        let key = key.trim();
        if key.is_empty() || !key.chars().all(|ch| ch.is_ascii_alphanumeric() || ch == '_') {
            continue;
        }
        envs.entry(plugin_id.clone())
            .or_default()
            .insert(key.to_string(), unquote_toml(raw.trim()));
    }

    envs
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

fn enabled_ids(content: &str) -> Vec<String> {
    let mut ids = Vec::new();
    for line in content.lines() {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("[mcp_servers.") {
            if let Some(id) = rest.strip_suffix(']') {
                if !id.contains('.') && !ids.iter().any(|item| item == id) {
                    ids.push(id.to_string());
                }
            }
        }
    }
    ids
}

fn remove_plugin_sections(content: &str, plugin_id: &str) -> String {
    let header = format!("[mcp_servers.{plugin_id}]");
    let env_header = format!("[mcp_servers.{plugin_id}.env]");
    let mut kept = Vec::new();
    let mut skipping = false;

    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') && trimmed.ends_with(']') {
            skipping = trimmed == header || trimmed == env_header || trimmed.starts_with(&format!("[mcp_servers.{plugin_id}."));
        }
        if !skipping {
            kept.push(line);
        }
    }

    kept.join("\n")
}

fn render_section(plugin_id: &str, command: &str, args: &[String], env: &HashMap<String, String>) -> String {
    let rendered_args = args
        .iter()
        .map(|item| format!("\"{}\"", escape_toml(item)))
        .collect::<Vec<_>>()
        .join(", ");
    let mut lines = vec![
        format!("[mcp_servers.{plugin_id}]"),
        format!("command = \"{}\"", escape_toml(command)),
        format!("args = [{rendered_args}]"),
        "startup_timeout_sec = 60".into(),
    ];
    if !env.is_empty() {
        lines.push(String::new());
        lines.push(format!("[mcp_servers.{plugin_id}.env]"));
        let mut keys: Vec<_> = env.keys().cloned().collect();
        keys.sort();
        for key in keys {
            if let Some(value) = env.get(&key) {
                lines.push(format!("{key} = \"{}\"", escape_toml(value)));
            }
        }
    }
    lines.join("\n")
}

fn escape_toml(value: &str) -> String {
    value.replace('\\', "\\\\").replace('"', "\\\"")
}
