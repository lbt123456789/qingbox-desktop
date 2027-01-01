use serde::Serialize;
use std::path::PathBuf;
use std::process::Command;

use crate::paths::{codex_dir, dsh_home};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolDetection {
    pub platform: String,
    pub node_installed: bool,
    pub node_version: Option<String>,
    pub npm_installed: bool,
    pub npm_version: Option<String>,
    pub codex_cli_installed: bool,
    pub codex_cli_path: Option<String>,
    pub codex_cli_version: Option<String>,
    pub codex_desktop_installed: bool,
    pub codex_desktop_path: Option<String>,
    pub codex_configured: bool,
    pub dsh_installed: bool,
    pub dsh_path: Option<String>,
    pub dsh_desktop_installed: bool,
    pub dsh_desktop_path: Option<String>,
    pub dsh_configured: bool,
}

pub fn current_platform() -> String {
    std::env::consts::OS.to_string()
}

pub fn detect_all() -> ToolDetection {
    let node_version = command_version("node", &["-v"]);
    let npm_version = command_version("npm", &["-v"]);
    let (codex_cli_path, codex_cli_version) = detect_codex_cli();
    let codex_desktop_path = detect_codex_desktop();
    let dsh_path = find_binary("dsh");
    let dsh_desktop_path = detect_dsh_desktop();

    ToolDetection {
        platform: current_platform(),
        node_installed: node_version.is_some(),
        node_version,
        npm_installed: npm_version.is_some(),
        npm_version,
        codex_cli_installed: codex_cli_path.is_some(),
        codex_cli_path,
        codex_cli_version,
        codex_desktop_installed: codex_desktop_path.is_some(),
        codex_desktop_path,
        codex_configured: is_codex_configured(),
        dsh_installed: dsh_path.is_some() || npm_package_present("@deepseek-ai/dsh"),
        dsh_path,
        dsh_desktop_installed: dsh_desktop_path.is_some(),
        dsh_desktop_path,
        dsh_configured: is_dsh_configured(),
    }
}

fn command_output(program: &str, args: &[&str]) -> Option<String> {
    let mut cmd = Command::new(program);
    cmd.args(args);
    hide_window(&mut cmd);
    let output = cmd.output().ok()?;
    if !output.status.success() && output.stdout.is_empty() {
        return None;
    }
    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if text.is_empty() {
        let err = String::from_utf8_lossy(&output.stderr).trim().to_string();
        if err.is_empty() {
            None
        } else {
            Some(err)
        }
    } else {
        Some(text)
    }
}

fn command_version(program: &str, args: &[&str]) -> Option<String> {
    command_output(program, args).map(|s| s.lines().next().unwrap_or(&s).trim().to_string())
}

pub fn find_binary(name: &str) -> Option<String> {
    #[cfg(windows)]
    {
        if let Some(found) = command_output("where", &[name]) {
            return found.lines().next().map(|s| s.trim().to_string());
        }
        let exe = format!("{name}.exe");
        if let Some(found) = command_output("where", &[&exe]) {
            return found.lines().next().map(|s| s.trim().to_string());
        }
        None
    }
    #[cfg(not(windows))]
    {
        command_output("which", &[name]).map(|s| s.lines().next().unwrap_or(&s).trim().to_string())
    }
}

fn detect_codex_cli() -> (Option<String>, Option<String>) {
    let path = find_binary("codex");
    let version = command_version("codex", &["--version"]);
    (path, version)
}

fn detect_codex_desktop() -> Option<String> {
    for candidate in codex_desktop_candidates() {
        if candidate.exists() {
            return Some(candidate.to_string_lossy().to_string());
        }
    }
    None
}

fn detect_dsh_desktop() -> Option<String> {
    for candidate in dsh_desktop_candidates() {
        if candidate.exists() {
            return Some(candidate.to_string_lossy().to_string());
        }
    }
    None
}

fn codex_desktop_candidates() -> Vec<PathBuf> {
    let mut paths = Vec::new();
    #[cfg(target_os = "macos")]
    {
        paths.push(PathBuf::from("/Applications/ChatGPT.app"));
        paths.push(PathBuf::from("/Applications/Codex.app"));
        if let Ok(home) = crate::paths::home_dir() {
            paths.push(home.join("Applications/ChatGPT.app"));
            paths.push(home.join("Applications/Codex.app"));
        }
    }
    #[cfg(windows)]
    {
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            let local = PathBuf::from(local);
            paths.push(local.join("Programs/ChatGPT/ChatGPT.exe"));
            paths.push(local.join("Programs/Codex/Codex.exe"));
            paths.push(local.join("OpenAI/Codex/ChatGPT.exe"));
        }
        if let Ok(pf) = std::env::var("ProgramFiles") {
            paths.push(PathBuf::from(pf).join("ChatGPT/ChatGPT.exe"));
        }
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        paths.push(PathBuf::from("/usr/bin/chatgpt"));
        paths.push(PathBuf::from("/opt/ChatGPT/chatgpt"));
    }
    paths
}

fn dsh_desktop_candidates() -> Vec<PathBuf> {
    #[allow(unused_mut)]
    let mut paths = Vec::new();
    #[cfg(target_os = "macos")]
    {
        paths.push(PathBuf::from("/Applications/DeepSeek Harness.app"));
        paths.push(PathBuf::from("/Applications/DeepSeek.app"));
        if let Ok(home) = crate::paths::home_dir() {
            paths.push(home.join("Applications/DeepSeek Harness.app"));
        }
    }
    #[cfg(windows)]
    {
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            let local = PathBuf::from(local);
            paths.push(local.join("Programs/DeepSeek Harness/DeepSeek Harness.exe"));
            paths.push(local.join("Programs/deepseek-harness/DeepSeek Harness.exe"));
        }
        if let Ok(pf) = std::env::var("ProgramFiles") {
            paths.push(PathBuf::from(pf).join("DeepSeek Harness/DeepSeek Harness.exe"));
        }
    }
    paths
}

fn npm_package_present(package: &str) -> bool {
    command_output("npm", &["list", "-g", package, "--depth=0"])
        .map(|text| text.contains(package))
        .unwrap_or(false)
}

fn is_codex_configured() -> bool {
    let Ok(dir) = codex_dir() else {
        return false;
    };
    let config = dir.join("config.toml");
    let auth = dir.join("auth.json");
    if !config.exists() || !auth.exists() {
        return false;
    }
    let Ok(text) = std::fs::read_to_string(config) else {
        return false;
    };
    text.contains("qingbox") || text.contains("model_provider")
}

fn is_dsh_configured() -> bool {
    let Ok(home) = dsh_home() else {
        return false;
    };
    let creds = home.join(".credentials.yaml");
    let patch = home.join("profiles/web/cordis.patch.yml");
    let settings = home.join("settings.yaml");
    let creds_ok = creds.exists()
        && std::fs::read_to_string(&creds)
            .map(|t| t.contains("QINGBOX_API_KEY"))
            .unwrap_or(false);
    let patch_ok = [patch, settings].iter().any(|p| {
        p.exists()
            && std::fs::read_to_string(p)
                .map(|t| t.contains("qingbox") || t.contains("QINGBOX_API_KEY"))
                .unwrap_or(false)
    });
    creds_ok && patch_ok
}

pub fn hide_window(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(windows))]
    {
        let _ = cmd;
    }
}
