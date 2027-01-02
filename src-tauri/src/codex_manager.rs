use serde::Serialize;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Emitter};

use crate::config_files::{self, WriteResult};
use crate::detect::{find_binary, hide_window};
use crate::launch::ActionResult;
use crate::paths::{codex_dir, home_dir};

// ActionResult lives in launch.rs. launch.rs must not import this module.

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodexManagerState {
    pub installed: bool,
    pub version: Option<String>,
    pub binary_path: Option<String>,
    pub desktop_installed: bool,
    pub desktop_path: Option<String>,
    pub config_dir: String,
    pub config_path: String,
    pub account_source: Option<String>,
    pub model: Option<String>,
    pub custom_base_url: Option<String>,
    pub npm_available: bool,
    pub node_available: bool,
}

pub fn get_state() -> Result<CodexManagerState, String> {
    let detection = crate::detect::detect_all();
    let dir = codex_dir()?;
    Ok(CodexManagerState {
        installed: detection.codex_cli_installed,
        version: detection.codex_cli_version.clone(),
        binary_path: detection.codex_cli_path.clone(),
        desktop_installed: detection.codex_desktop_installed,
        desktop_path: detection.codex_desktop_path,
        config_dir: dir.to_string_lossy().to_string(),
        config_path: dir.join("config.toml").to_string_lossy().to_string(),
        account_source: config_files::read_codex_account_source(),
        model: config_files::read_codex_model(),
        custom_base_url: config_files::read_codex_custom_base_url(),
        npm_available: detection.npm_installed,
        node_available: detection.node_installed,
    })
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallProgress {
    pub step: u8,
    pub total: u8,
    pub message: String,
}

pub fn install_with_app(app: &AppHandle, reinstall: bool) -> Result<ActionResult, String> {
    install_with_progress(reinstall, |progress| {
        let _ = app.emit("codex-install-progress", progress);
    })
}

fn install_with_progress<F: Fn(InstallProgress)>(reinstall: bool, emit: F) -> Result<ActionResult, String> {
    if reinstall {
        emit_progress(&emit, 1, "正在准备重新安装 Codex…");
        let _ = uninstall_inner(false);
    }

    let mut failures: Vec<String> = Vec::new();

    emit_progress(&emit, 1, "1/3 正在通过国内镜像安装…");
    match try_npm_install("https://registry.npmmirror.com") {
        Ok(()) if codex_detected() => {
            emit_progress(&emit, 1, "已通过国内镜像安装完成");
            return Ok(ActionResult {
                ok: true,
                message: "已通过国内镜像安装完成".into(),
            });
        }
        Ok(()) => failures.push("国内镜像：安装命令已执行，但仍未检测到 Codex。".into()),
        Err(error) => failures.push(format!("国内镜像：{error}")),
    }

    let tier2_name = if cfg!(windows) { "微软商店" } else { "系统备选源" };
    let tier2_hint = if cfg!(windows) {
        "2/3 国内镜像未成功，正在尝试微软商店…"
    } else {
        "2/3 国内镜像未成功，正在尝试系统备选源…"
    };
    emit_progress(&emit, 2, tier2_hint);
    match try_tier2() {
        Ok(message) if codex_detected() => {
            emit_progress(&emit, 2, &message);
            return Ok(ActionResult { ok: true, message });
        }
        Ok(_) => failures.push(format!("{tier2_name}：安装命令已执行，但仍未检测到 Codex。")),
        Err(error) => failures.push(format!("{tier2_name}：{error}")),
    }

    emit_progress(&emit, 3, "3/3 正在从官方渠道下载…");
    match install_official_binary() {
        Ok(result) if codex_detected() => {
            emit_progress(&emit, 3, "已通过官方渠道下载安装完成");
            return Ok(ActionResult {
                ok: true,
                message: format!("已通过官方渠道下载安装完成。{}", result.message),
            });
        }
        Ok(_) => failures.push("官方渠道：下载完成，但仍未检测到 Codex。".into()),
        Err(error) => failures.push(format!("官方渠道：{error}")),
    }

    Err(format!(
        "Codex 安装未成功。{}",
        failures.join(" ")
    ))
}

fn emit_progress<F: Fn(InstallProgress)>(emit: &F, step: u8, message: &str) {
    emit(InstallProgress {
        step,
        total: 3,
        message: message.to_string(),
    });
}

fn codex_detected() -> bool {
    crate::detect::detect_all().codex_cli_installed
}

fn try_npm_install(registry: &str) -> Result<(), String> {
    if find_binary("npm").is_none() {
        return Err("未检测到 npm，已跳过该安装源。".into());
    }
    run_logged(
        "npm",
        &[
            "install",
            "-g",
            "@openai/codex",
            &format!("--registry={registry}"),
        ],
    )
    .map(|_| ())
}

fn try_tier2() -> Result<String, String> {
    #[cfg(windows)]
    {
        return try_windows_store();
    }
    #[cfg(target_os = "macos")]
    {
        return try_macos_fallback();
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        try_npm_install("https://registry.npmjs.org")?;
        Ok("已通过系统备选源安装完成".into())
    }
}

#[cfg(windows)]
fn try_windows_store() -> Result<String, String> {
    if find_binary("winget").is_none() {
        return Err("未检测到 winget，无法通过微软商店安装。".into());
    }
    let first = run_logged(
        "winget",
        &[
            "install",
            "--id",
            "OpenAI.Codex",
            "--source",
            "msstore",
            "--accept-package-agreements",
            "--accept-source-agreements",
        ],
    );
    if first.is_ok() {
        return Ok("已通过微软商店安装完成".into());
    }
    run_logged(
        "winget",
        &[
            "install",
            "OpenAI.Codex",
            "--accept-package-agreements",
            "--accept-source-agreements",
        ],
    )
    .map(|_| "已通过微软商店安装完成".into())
    .map_err(|fallback| {
        format!(
            "微软商店安装失败：{}；备用 winget 也失败：{fallback}",
            first.err().unwrap_or_default()
        )
    })
}

#[cfg(target_os = "macos")]
fn try_macos_fallback() -> Result<String, String> {
    let mut errors = Vec::new();
    match try_npm_install("https://registry.npmjs.org") {
        Ok(()) => return Ok("已通过系统备选源安装完成".into()),
        Err(error) => errors.push(format!("npm 官方源：{error}")),
    }
    if find_binary("brew").is_some() {
        match run_logged("brew", &["install", "codex"]) {
            Ok(_) => return Ok("已通过系统备选源安装完成".into()),
            Err(error) => errors.push(format!("Homebrew：{error}")),
        }
    } else {
        errors.push("未检测到 Homebrew。".into());
    }
    Err(errors.join(" "))
}

pub fn uninstall() -> Result<ActionResult, String> {
    uninstall_inner(true)
}

fn uninstall_inner(require_present: bool) -> Result<ActionResult, String> {
    let mut notes = Vec::new();
    if find_binary("npm").is_some() {
        match run_logged("npm", &["uninstall", "-g", "@openai/codex"]) {
            Ok(_) => notes.push("已通过 npm 卸载 Codex。".to_string()),
            Err(error) => notes.push(format!("npm 卸载未完成：{error}")),
        }
    }
    if let Ok(path) = local_bin_path() {
        if path.exists() {
            fs::remove_file(&path).map_err(|e| format!("无法删除 {}：{e}", path.display()))?;
            notes.push(format!("已删除 {}", path.display()));
        }
    }
    let still_present = crate::detect::detect_all().codex_cli_installed;
    if still_present && require_present {
        return Err(format!(
            "卸载后仍检测到 Codex。{}",
            notes.join(" ")
        ));
    }
    if notes.is_empty() {
        if require_present {
            return Err("未检测到可卸载的 Codex 安装。".into());
        }
        return Ok(ActionResult {
            ok: true,
            message: "未发现需要卸载的 Codex。".into(),
        });
    }
    Ok(ActionResult {
        ok: true,
        message: notes.join(" "),
    })
}

pub fn apply_account(
    source: String,
    endpoint: String,
    api_key: String,
    custom_base_url: String,
    model: String,
) -> Result<WriteResult, String> {
    config_files::apply_codex_account(&source, &endpoint, &api_key, &custom_base_url, &model)
}

pub fn reset(clear_plugins: bool) -> Result<WriteResult, String> {
    config_files::reset_codex(clear_plugins)
}

pub fn reveal_dir() -> Result<ActionResult, String> {
    let dir = codex_dir()?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建 Codex 配置目录：{e}"))?;
    open_in_file_manager(&dir)?;
    Ok(ActionResult {
        ok: true,
        message: format!("已打开 {}", dir.display()),
    })
}

pub fn open_terminal() -> Result<ActionResult, String> {
    let source = config_files::read_codex_account_source().unwrap_or_else(|| "official".into());
    let mut exports = Vec::new();
    if source == "lumi" {
        if let Some((qingbox, openai)) = config_files::load_qingbox_env() {
            if !qingbox.is_empty() {
                exports.push(("QINGBOX_API_KEY", qingbox));
            }
            if !openai.is_empty() {
                exports.push(("OPENAI_API_KEY", openai));
            }
        }
    }
    launch_terminal(&exports)?;
    let hint = match source.as_str() {
        "lumi" => "已打开终端，并准备使用 Lumi 账号运行 Codex。",
        "custom" => "已打开终端，并准备使用自有 API Key 运行 Codex。",
        _ => "已打开终端。运行 codex 后，可使用 ChatGPT 会员账号登录。",
    };
    Ok(ActionResult {
        ok: true,
        message: hint.into(),
    })
}

fn install_official_binary() -> Result<ActionResult, String> {
    if find_binary("curl").is_none() {
        return Err("未检测到 npm，且本机没有 curl，无法下载官方 Codex 安装包。请先安装 Node.js 或检查网络。".into());
    }
    let asset = official_asset()?;
    let tmp_dir = env::temp_dir().join(format!("lumi-codex-{}", crate::paths::timestamp()));
    fs::create_dir_all(&tmp_dir).map_err(|e| format!("无法创建临时目录：{e}"))?;
    let archive = tmp_dir.join(&asset.file_name);
    let url = resolve_official_download_url(&asset.file_name);
    run_logged(
        "curl",
        &[
            "-fL",
            "--retry",
            "2",
            "--connect-timeout",
            "20",
            "-o",
            archive.to_string_lossy().as_ref(),
            &url,
        ],
    )
    .map_err(|e| format!("下载官方 Codex 安装包失败，请检查网络后重试。{e}"))?;

    let binary = if asset.archive {
        extract_archive(&archive, &tmp_dir, &asset.extracted_name)?
    } else {
        archive.clone()
    };

    let dest = local_bin_path()?;
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("无法创建安装目录：{e}"))?;
    }
    fs::copy(&binary, &dest).map_err(|e| format!("无法写入 Codex 程序文件：{e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&dest, fs::Permissions::from_mode(0o755))
            .map_err(|e| format!("无法设置 Codex 可执行权限：{e}"))?;
    }
    let _ = fs::remove_dir_all(&tmp_dir);
    Ok(ActionResult {
        ok: true,
        message: format!(
            "已下载并安装官方 Codex 到 {}。如果终端里还找不到 codex，请把该目录加入 PATH。",
            dest.display()
        ),
    })
}

struct OfficialAsset {
    file_name: String,
    extracted_name: String,
    archive: bool,
}

fn official_asset() -> Result<OfficialAsset, String> {
    let os = env::consts::OS;
    let arch = env::consts::ARCH;
    match (os, arch) {
        ("macos", "aarch64") => Ok(OfficialAsset {
            file_name: "codex-aarch64-apple-darwin.tar.gz".into(),
            extracted_name: "codex-aarch64-apple-darwin".into(),
            archive: true,
        }),
        ("macos", "x86_64") => Ok(OfficialAsset {
            file_name: "codex-x86_64-apple-darwin.tar.gz".into(),
            extracted_name: "codex-x86_64-apple-darwin".into(),
            archive: true,
        }),
        ("linux", "aarch64") => Ok(OfficialAsset {
            file_name: "codex-aarch64-unknown-linux-musl.tar.gz".into(),
            extracted_name: "codex-aarch64-unknown-linux-musl".into(),
            archive: true,
        }),
        ("linux", _) => Ok(OfficialAsset {
            file_name: "codex-x86_64-unknown-linux-musl.tar.gz".into(),
            extracted_name: "codex-x86_64-unknown-linux-musl".into(),
            archive: true,
        }),
        ("windows", "aarch64") => Ok(OfficialAsset {
            file_name: "codex-aarch64-pc-windows-msvc.exe.zip".into(),
            extracted_name: "codex-aarch64-pc-windows-msvc.exe".into(),
            archive: true,
        }),
        ("windows", _) => Ok(OfficialAsset {
            file_name: "codex-x86_64-pc-windows-msvc.exe.zip".into(),
            extracted_name: "codex-x86_64-pc-windows-msvc.exe".into(),
            archive: true,
        }),
        _ => Err(format!("当前系统暂不支持自动安装 Codex：{os}/{arch}")),
    }
}

fn resolve_official_download_url(file_name: &str) -> String {
    if find_binary("curl").is_some() {
        if let Ok(body) = run_logged(
            "curl",
            &[
                "-fsSL",
                "--connect-timeout",
                "15",
                "https://api.github.com/repos/openai/codex/releases/latest",
            ],
        ) {
            if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(&body) {
                if let Some(assets) = parsed.get("assets").and_then(|value| value.as_array()) {
                    for asset in assets {
                        let name = asset.get("name").and_then(|value| value.as_str()).unwrap_or("");
                        let url = asset
                            .get("browser_download_url")
                            .and_then(|value| value.as_str())
                            .unwrap_or("");
                        if name == file_name && !url.is_empty() {
                            return url.to_string();
                        }
                    }
                }
            }
        }
    }
    format!("https://github.com/openai/codex/releases/latest/download/{file_name}")
}

fn extract_archive(archive: &Path, dest_dir: &Path, extracted_name: &str) -> Result<PathBuf, String> {
    let archive_name = archive.to_string_lossy();
    let dest = dest_dir.to_string_lossy();
    let extract = if archive_name.ends_with(".zip") {
        run_logged("tar", &["-xf", archive_name.as_ref(), "-C", dest.as_ref()])
    } else {
        run_logged("tar", &["-xzf", archive_name.as_ref(), "-C", dest.as_ref()])
    };
    extract.map_err(|e| format!("解压官方 Codex 安装包失败：{e}"))?;
    let direct = dest_dir.join(extracted_name);
    if direct.exists() {
        return Ok(direct);
    }
    let fallback = dest_dir.join("codex");
    if fallback.exists() {
        return Ok(fallback);
    }
    let windows_fallback = dest_dir.join("codex.exe");
    if windows_fallback.exists() {
        return Ok(windows_fallback);
    }
    Err("官方安装包中没有找到 Codex 程序文件。".into())
}

fn local_bin_path() -> Result<PathBuf, String> {
    #[cfg(windows)]
    {
        if let Ok(local) = env::var("LOCALAPPDATA") {
            return Ok(PathBuf::from(local).join("Lumi").join("bin").join("codex.exe"));
        }
        Ok(home_dir()?.join("AppData").join("Local").join("Lumi").join("bin").join("codex.exe"))
    }
    #[cfg(not(windows))]
    {
        Ok(home_dir()?.join(".local").join("bin").join("codex"))
    }
}

fn run_logged(program: &str, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new(program);
    cmd.args(args);
    hide_window(&mut cmd);
    let output = cmd
        .output()
        .map_err(|e| format!("无法执行 {program}：{e}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    if output.status.success() {
        Ok(if stdout.is_empty() { stderr } else { stdout })
    } else {
        let detail = if stderr.is_empty() { stdout } else { stderr };
        if looks_like_permission_error(&detail) {
            Err(format!("权限不足，无法完成安装或卸载。{detail}"))
        } else if looks_like_network_error(&detail) {
            Err(format!("网络异常，无法完成下载。{detail}"))
        } else if detail.is_empty() {
            Err(format!("{program} 执行失败"))
        } else {
            Err(detail)
        }
    }
}

fn looks_like_permission_error(text: &str) -> bool {
    let lower = text.to_lowercase();
    lower.contains("eacces")
        || lower.contains("permission denied")
        || lower.contains("operation not permitted")
        || text.contains("权限")
}

fn looks_like_network_error(text: &str) -> bool {
    let lower = text.to_lowercase();
    lower.contains("enotfound")
        || lower.contains("econnrefused")
        || lower.contains("etimedout")
        || lower.contains("network")
        || lower.contains("could not resolve")
        || lower.contains("failed to connect")
}

fn open_in_file_manager(path: &Path) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(path)
            .status()
            .map_err(|e| format!("无法打开文件夹：{e}"))?;
    }
    #[cfg(windows)]
    {
        Command::new("explorer")
            .arg(path)
            .status()
            .map_err(|e| format!("无法打开文件夹：{e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(path)
            .status()
            .map_err(|e| format!("无法打开文件夹：{e}"))?;
    }
    Ok(())
}

fn launch_terminal(exports: &[(&str, String)]) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let command = unix_launch_command(exports);
        let script = format!(
            "tell application \"Terminal\"\nactivate\ndo script \"{}\"\nend tell",
            escape_osascript(&command)
        );
        let status = Command::new("osascript")
            .args(["-e", &script])
            .status()
            .map_err(|e| format!("无法打开终端：{e}"))?;
        if status.success() {
            return Ok(());
        }
        return Err("无法打开终端，请手动打开终端后运行 codex。".into());
    }
    #[cfg(windows)]
    {
        let mut cmdline = String::from("cmd /K ");
        for (key, value) in exports {
            cmdline.push_str(&format!("set {key}={value}&& "));
        }
        cmdline.push_str("echo 已准备运行 Codex。可直接输入 codex。");
        let mut cmd = Command::new("cmd");
        cmd.args(["/C", "start", "Codex", "cmd", "/K", &cmdline[8..]]);
        hide_window(&mut cmd);
        cmd.spawn().map_err(|e| format!("无法打开终端：{e}"))?;
        return Ok(());
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let command = unix_launch_command(exports);
        let candidates: &[(&str, &[&str])] = &[
            ("gnome-terminal", &["--", "bash", "-lc"]),
            ("x-terminal-emulator", &["-e", "bash", "-lc"]),
            ("konsole", &["-e", "bash", "-lc"]),
            ("xfce4-terminal", &["-e", "bash", "-lc"]),
        ];
        for (program, prefix) in candidates {
            if find_binary(program).is_none() {
                continue;
            }
            let mut cmd = Command::new(program);
            cmd.args(*prefix);
            cmd.arg(format!("{command}; exec bash"));
            cmd.stdin(std::process::Stdio::null());
            if cmd.spawn().is_ok() {
                return Ok(());
            }
        }
        return Err("未找到可用的终端程序，请手动打开终端后运行 codex。".into());
    }
    #[allow(unreachable_code)]
    Ok(())
}

fn unix_launch_command(exports: &[(&str, String)]) -> String {
    let mut parts = Vec::new();
    if let Ok(home) = home_dir() {
        let local_bin = home.join(".local").join("bin");
        parts.push(format!(
            "export PATH=\"{}:$PATH\"",
            local_bin.to_string_lossy()
        ));
    }
    for (key, value) in exports {
        parts.push(format!("export {key}={}", shell_quote(value)));
    }
    parts.push("echo 已准备运行 Codex。可直接输入 codex。".into());
    parts.join("; ")
}

fn shell_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\"'\"'"))
}

#[cfg(target_os = "macos")]
fn escape_osascript(value: &str) -> String {
    value.replace('\\', "\\\\").replace('"', "\\\"")
}
