use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use crate::detect::{find_binary, hide_window};
use crate::launch;
use crate::paths::home_dir;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SampleFile {
    pub name: String,
    pub content: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScenarioRunResult {
    pub ok: bool,
    pub message: String,
    pub task_file: String,
}

pub fn pick_work_folder() -> Result<Option<String>, String> {
    #[cfg(target_os = "macos")]
    {
        let output = Command::new("osascript")
            .args([
                "-e",
                "POSIX path of (choose folder with prompt \"选择工作文件夹\")",
            ])
            .output()
            .map_err(|e| format!("无法打开文件夹选择窗口：{e}"))?;
        if !output.status.success() {
            return Ok(None);
        }
        let path = String::from_utf8_lossy(&output.stdout).trim().trim_end_matches('/').to_string();
        if path.is_empty() {
            return Ok(None);
        }
        return Ok(Some(path));
    }

    #[cfg(windows)]
    {
        let script = "Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = '选择工作文件夹'; if ($d.ShowDialog() -eq 'OK') { $d.SelectedPath }";
        let output = Command::new("powershell")
            .args(["-NoProfile", "-Command", script])
            .output()
            .map_err(|e| format!("无法打开文件夹选择窗口：{e}"))?;
        let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if path.is_empty() {
            return Ok(None);
        }
        return Ok(Some(path));
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        if find_binary("zenity").is_some() {
            let output = Command::new("zenity")
                .args(["--file-selection", "--directory", "--title=选择工作文件夹"])
                .output()
                .map_err(|e| format!("无法打开文件夹选择窗口：{e}"))?;
            if !output.status.success() {
                return Ok(None);
            }
            let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if path.is_empty() {
                return Ok(None);
            }
            return Ok(Some(path));
        }
        Err("当前系统未提供图形文件夹选择，请直接粘贴文件夹路径。".into())
    }
}

pub fn prepare_sample_workspace(scenario_id: &str, files: &[SampleFile]) -> Result<String, String> {
    let safe_id = sanitize_segment(scenario_id)?;
    let root = branded_user_dir(home_dir()?)?.join("samples").join(safe_id);
    if root.exists() {
        fs::remove_dir_all(&root).map_err(|e| format!("无法刷新示例文件夹：{e}"))?;
    }
    fs::create_dir_all(&root).map_err(|e| format!("无法创建示例文件夹：{e}"))?;
    for file in files {
        let name = sanitize_filename(&file.name)?;
        fs::write(root.join(name), &file.content).map_err(|e| format!("无法写入示例文件：{e}"))?;
    }
    Ok(root.to_string_lossy().to_string())
}

pub fn export_markdown_file(filename: &str, content: &str) -> Result<String, String> {
    let name = sanitize_filename(filename)?;
    let dir = branded_user_dir(
        dirs::download_dir()
            .or_else(|| home_dir().ok())
            .ok_or_else(|| "无法定位下载目录".to_string())?,
    )?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建导出目录：{e}"))?;
    let path = dir.join(name);
    fs::write(&path, content).map_err(|e| format!("无法写入文件：{e}"))?;
    Ok(path.to_string_lossy().to_string())
}

pub fn run_scenario_task(folder: &str, engine: &str, prompt: &str) -> Result<ScenarioRunResult, String> {
    let folder_path = PathBuf::from(folder.trim());
    if !folder_path.is_dir() {
        return Err("工作文件夹不存在，请重新选择。".into());
    }
    let task_file = folder_path.join("lumi-task.md");
    fs::write(&task_file, prompt).map_err(|e| format!("无法写入任务说明：{e}"))?;
    let task_path = task_file.to_string_lossy().to_string();

    match engine {
        "codex" => launch_codex_in_folder(&folder_path, prompt, &task_path),
        "dsh" => launch_dsh_in_folder(&folder_path, &task_path),
        other => Err(format!("暂不支持该执行引擎：{other}")),
    }
}

fn launch_codex_in_folder(folder: &Path, prompt: &str, task_path: &str) -> Result<ScenarioRunResult, String> {
    if let Some(bin) = find_binary("codex") {
        let mut cmd = Command::new(bin);
        cmd.current_dir(folder)
            .args(["exec", prompt])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        hide_window(&mut cmd);
        cmd.spawn()
            .map_err(|e| format!("无法在工作文件夹中启动 Codex：{e}"))?;
        return Ok(ScenarioRunResult {
            ok: true,
            message: "已在所选文件夹中启动 Codex，并写入任务说明 lumi-task.md。".into(),
            task_file: task_path.to_string(),
        });
    }

    let opened = launch::launch("codex");
    match opened {
        Ok(result) => Ok(ScenarioRunResult {
            ok: true,
            message: format!(
                "{} 任务说明已写入 {}，请在 Codex 中打开该文件夹继续。",
                result.message, task_path
            ),
            task_file: task_path.to_string(),
        }),
        Err(_) => Err("未检测到 Codex。请先在「工具」中完成安装，或改用 DeepSeek Harness。".into()),
    }
}

fn launch_dsh_in_folder(folder: &Path, task_path: &str) -> Result<ScenarioRunResult, String> {
    if let Some(bin) = find_binary("dsh") {
        let mut cmd = Command::new(bin);
        cmd.current_dir(folder)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        hide_window(&mut cmd);
        if cmd.spawn().is_ok() {
            return Ok(ScenarioRunResult {
                ok: true,
                message: "已在所选文件夹中启动 DeepSeek Harness，并写入任务说明 lumi-task.md。".into(),
                task_file: task_path.to_string(),
            });
        }
    }

    let started = launch::start_dsh_web()?;
    Ok(ScenarioRunResult {
        ok: true,
        message: format!(
            "{} 任务说明已写入 {}，请在 Harness 中打开该文件夹继续。",
            started.message, task_path
        ),
        task_file: task_path.to_string(),
    })
}

fn branded_user_dir(base: PathBuf) -> Result<PathBuf, String> {
    let next = base.join("Lumi");
    let legacy = base.join("QingBox");
    if !next.exists() && legacy.exists() {
        Ok(legacy)
    } else {
        Ok(next)
    }
}

fn sanitize_segment(value: &str) -> Result<String, String> {
    let cleaned: String = value
        .chars()
        .filter(|ch| ch.is_ascii_alphanumeric() || *ch == '-' || *ch == '_')
        .collect();
    if cleaned.is_empty() {
        Err("场景标识无效。".into())
    } else {
        Ok(cleaned)
    }
}

fn sanitize_filename(value: &str) -> Result<String, String> {
    let name = Path::new(value)
        .file_name()
        .and_then(|item| item.to_str())
        .unwrap_or("")
        .trim();
    if name.is_empty() || name.contains("..") {
        return Err("文件名无效。".into());
    }
    let cleaned: String = name
        .chars()
        .map(|ch| if ch == '/' || ch == '\\' { '_' } else { ch })
        .collect();
    Ok(cleaned)
}
