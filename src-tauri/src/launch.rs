use serde::Serialize;
use std::process::{Command, Stdio};
use std::thread;
use std::time::Duration;

use crate::detect::{find_binary, hide_window};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionResult {
    pub ok: bool,
    pub message: String,
}

pub fn launch(tool: &str) -> Result<ActionResult, String> {
    match tool {
        "codex" => launch_codex(),
        "dsh" | "dsh-desktop" => launch_dsh_desktop_or_web(),
        "dsh-web" => start_dsh_web(),
        other => Err(format!("暂不支持打开该工具：{other}")),
    }
}

pub fn restart(tool: &str) -> Result<ActionResult, String> {
    match tool {
        "codex" => {
            let _ = quit_codex();
            thread::sleep(Duration::from_millis(900));
            launch_codex()
        }
        "dsh" | "dsh-desktop" => {
            let _ = quit_dsh();
            thread::sleep(Duration::from_millis(900));
            launch_dsh_desktop_or_web()
        }
        other => Err(format!("暂不支持重启该工具：{other}")),
    }
}

pub fn install(tool: &str) -> Result<ActionResult, String> {
    match tool {
        "codex-cli" => install_codex_cli(),
        "dsh" => install_dsh(),
        other => Err(format!("暂不支持自动安装：{other}")),
    }
}

pub fn start_dsh_web() -> Result<ActionResult, String> {
    if find_binary("npx").is_none() && find_binary("npm").is_none() {
        return Err("未检测到 npm / npx，请先安装 Node.js。".into());
    }

    let mut cmd = if cfg!(windows) {
        let mut c = Command::new("cmd");
        c.args(["/C", "npx", "-y", "@deepseek-ai/dsh", "web"]);
        c
    } else {
        let mut c = Command::new("npx");
        c.args(["-y", "@deepseek-ai/dsh", "web"]);
        c
    };
    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    hide_window(&mut cmd);
    cmd.spawn()
        .map_err(|e| format!("启动 DeepSeek Harness Web 界面失败：{e}"))?;

    thread::sleep(Duration::from_millis(1800));
    let _ = open_url_internal("http://127.0.0.1:3080");

    Ok(ActionResult {
        ok: true,
        message: "已启动 DeepSeek Harness Web 界面，默认地址为 http://127.0.0.1:3080。首次启动可能需要稍等片刻。".into(),
    })
}

fn launch_codex() -> Result<ActionResult, String> {
    #[cfg(target_os = "macos")]
    {
        if open_macos_app(&["ChatGPT", "Codex"]).is_ok() {
            return Ok(ActionResult {
                ok: true,
                message: "已打开 Codex 桌面版。".into(),
            });
        }
    }
    #[cfg(windows)]
    {
        if open_windows_app(&[
            "ChatGPT.exe",
            "Codex.exe",
        ])
        .is_ok()
        {
            return Ok(ActionResult {
                ok: true,
                message: "已打开 Codex 桌面版。".into(),
            });
        }
    }
    if find_binary("codex").is_some() {
        return Ok(ActionResult {
            ok: true,
            message: "已检测到 Codex CLI。请在终端运行 `codex`，或先安装官方桌面版后再打开。".into(),
        });
    }
    Err("未检测到 Codex 桌面版或 CLI，请先完成安装。".into())
}

fn launch_dsh_desktop_or_web() -> Result<ActionResult, String> {
    #[cfg(target_os = "macos")]
    {
        if open_macos_app(&["DeepSeek Harness", "DeepSeek"]).is_ok() {
            return Ok(ActionResult {
                ok: true,
                message: "已打开 DeepSeek Harness 桌面版。".into(),
            });
        }
    }
    #[cfg(windows)]
    {
        if open_windows_app(&["DeepSeek Harness.exe"]).is_ok() {
            return Ok(ActionResult {
                ok: true,
                message: "已打开 DeepSeek Harness 桌面版。".into(),
            });
        }
    }
    start_dsh_web()
}

fn install_codex_cli() -> Result<ActionResult, String> {
    if find_binary("npm").is_none() {
        return Err("未检测到 npm。请先安装 Node.js，或改用官方安装脚本。".into());
    }
    run_long_command("npm", &["install", "-g", "@openai/codex"])?;
    Ok(ActionResult {
        ok: true,
        message: "Codex CLI 安装完成。可继续点击「一键接入 QingBox」。".into(),
    })
}

fn install_dsh() -> Result<ActionResult, String> {
    if find_binary("npm").is_none() {
        return Err("未检测到 npm。请先安装 Node.js 后再安装 DeepSeek Harness。".into());
    }
    run_long_command("npm", &["install", "-g", "@deepseek-ai/dsh"])?;
    Ok(ActionResult {
        ok: true,
        message: "DeepSeek Harness 安装完成。可继续写入配置或启动 Web 界面。".into(),
    })
}

fn run_long_command(program: &str, args: &[&str]) -> Result<(), String> {
    let mut cmd = Command::new(program);
    cmd.args(args);
    hide_window(&mut cmd);
    let output = cmd
        .output()
        .map_err(|e| format!("无法执行 {program}：{e}"))?;
    if output.status.success() {
        Ok(())
    } else {
        let err = String::from_utf8_lossy(&output.stderr);
        let out = String::from_utf8_lossy(&output.stdout);
        Err(format!(
            "安装未成功：{}",
            if err.trim().is_empty() {
                out.trim()
            } else {
                err.trim()
            }
        ))
    }
}

fn quit_codex() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("osascript")
            .args(["-e", "tell application \"ChatGPT\" to quit"])
            .status();
        let _ = Command::new("osascript")
            .args(["-e", "tell application \"Codex\" to quit"])
            .status();
    }
    #[cfg(windows)]
    {
        let _ = Command::new("taskkill").args(["/IM", "ChatGPT.exe", "/F"]).status();
        let _ = Command::new("taskkill").args(["/IM", "Codex.exe", "/F"]).status();
    }
    Ok(())
}

fn quit_dsh() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("osascript")
            .args(["-e", "tell application \"DeepSeek Harness\" to quit"])
            .status();
    }
    #[cfg(windows)]
    {
        let _ = Command::new("taskkill")
            .args(["/IM", "DeepSeek Harness.exe", "/F"])
            .status();
    }
    Ok(())
}

#[cfg(target_os = "macos")]
fn open_macos_app(names: &[&str]) -> Result<(), String> {
    for name in names {
        let status = Command::new("open").args(["-a", name]).status();
        if matches!(status, Ok(s) if s.success()) {
            return Ok(());
        }
    }
    Err("未找到可打开的桌面应用".into())
}

#[cfg(windows)]
fn open_windows_app(exes: &[&str]) -> Result<(), String> {
    for exe in exes {
        if let Some(path) = find_binary(exe.trim_end_matches(".exe")) {
            let mut cmd = Command::new(path);
            hide_window(&mut cmd);
            if cmd.spawn().is_ok() {
                return Ok(());
            }
        }
        let mut cmd = Command::new("cmd");
        cmd.args(["/C", "start", "", exe]);
        hide_window(&mut cmd);
        if cmd.spawn().is_ok() {
            return Ok(());
        }
    }
    Err("未找到可打开的桌面应用".into())
}

fn open_url_internal(url: &str) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(url)
            .status()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(windows)]
    {
        Command::new("cmd")
            .args(["/C", "start", "", url])
            .status()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(url)
            .status()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}
