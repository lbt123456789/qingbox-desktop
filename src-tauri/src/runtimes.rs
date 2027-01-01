use serde::Serialize;
use std::env;
use std::path::PathBuf;
use std::process::Command;

use crate::detect::hide_window;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeStatus {
    pub id: String,
    pub label: String,
    pub installed: bool,
    pub version: Option<String>,
    pub install_command: String,
    pub download_url: String,
}

pub fn check_plugin_runtimes() -> Vec<RuntimeStatus> {
    let node = probe("node", &["-v"]);
    let npx = probe("npx", &["-v"]);
    let uv = probe("uv", &["--version"]);
    let uvx = probe("uvx", &["--version"]);

    vec![
        status(
            "node",
            "Node.js",
            node,
            node_install_command(),
            "https://nodejs.org/zh-cn/download",
        ),
        status(
            "npx",
            "npx",
            npx,
            node_install_command(),
            "https://nodejs.org/zh-cn/download",
        ),
        status(
            "uv",
            "uv",
            uv,
            uv_install_command(),
            "https://docs.astral.sh/uv/getting-started/installation/",
        ),
        status(
            "uvx",
            "uvx",
            uvx,
            uv_install_command(),
            "https://docs.astral.sh/uv/getting-started/installation/",
        ),
    ]
}

fn status(
    id: &str,
    label: &str,
    version: Option<String>,
    install_command: String,
    download_url: &str,
) -> RuntimeStatus {
    RuntimeStatus {
        id: id.into(),
        label: label.into(),
        installed: version.is_some(),
        version,
        install_command,
        download_url: download_url.into(),
    }
}

fn probe(program: &str, args: &[&str]) -> Option<String> {
    if let Some(version) = run_version(program, args) {
        return Some(version);
    }
    for candidate in candidate_paths(program) {
        if candidate.exists() {
            if let Some(version) = run_version(&candidate.to_string_lossy(), args) {
                return Some(version);
            }
        }
    }
    None
}

fn run_version(program: &str, args: &[&str]) -> Option<String> {
    let mut cmd = Command::new(program);
    cmd.args(args);
    cmd.env("PATH", augmented_path());
    hide_window(&mut cmd);
    let output = cmd.output().ok()?;
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    let text = if !stdout.is_empty() { stdout } else { stderr };
    if text.is_empty() {
        return None;
    }
    if !output.status.success() && !looks_like_version(&text) {
        return None;
    }
    Some(text.lines().next().unwrap_or(&text).trim().to_string())
}

fn looks_like_version(text: &str) -> bool {
    text.chars().any(|ch| ch.is_ascii_digit())
}

fn candidate_paths(program: &str) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    let names = executable_names(program);
    for dir in extra_bin_dirs() {
        for name in &names {
            paths.push(dir.join(name));
        }
    }
    paths
}

fn executable_names(program: &str) -> Vec<String> {
    #[cfg(windows)]
    {
        vec![
            format!("{program}.exe"),
            format!("{program}.cmd"),
            program.to_string(),
        ]
    }
    #[cfg(not(windows))]
    {
        vec![program.to_string()]
    }
}

fn extra_bin_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    if let Some(home) = home_dir() {
        dirs.push(home.join(".local/bin"));
        dirs.push(home.join(".cargo/bin"));
        dirs.push(home.join(".volta/bin"));
        dirs.push(home.join(".fnm/current/bin"));
        dirs.push(home.join("AppData/Roaming/npm"));
        dirs.push(home.join("scoop/shims"));
    }
    dirs.push(PathBuf::from("/opt/homebrew/bin"));
    dirs.push(PathBuf::from("/usr/local/bin"));
    dirs.push(PathBuf::from("/usr/bin"));
    dirs
}

fn home_dir() -> Option<PathBuf> {
    env::var_os("HOME")
        .or_else(|| env::var_os("USERPROFILE"))
        .map(PathBuf::from)
}

fn augmented_path() -> String {
    let separator = if cfg!(windows) { ";" } else { ":" };
    let mut parts: Vec<String> = extra_bin_dirs()
        .into_iter()
        .map(|path| path.to_string_lossy().to_string())
        .collect();
    if let Ok(existing) = env::var("PATH") {
        parts.push(existing);
    }
    parts.join(separator)
}

fn node_install_command() -> String {
    #[cfg(windows)]
    {
        "winget install OpenJS.NodeJS.LTS".into()
    }
    #[cfg(target_os = "macos")]
    {
        "brew install node".into()
    }
    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        "curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs".into()
    }
}

fn uv_install_command() -> String {
    #[cfg(windows)]
    {
        "powershell -ExecutionPolicy ByPass -c \"irm https://astral.sh/uv/install.ps1 | iex\"".into()
    }
    #[cfg(not(windows))]
    {
        "curl -LsSf https://astral.sh/uv/install.sh | sh".into()
    }
}
