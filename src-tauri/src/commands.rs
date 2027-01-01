use crate::config_files::{self, WriteResult};
use crate::detect::{self, ToolDetection};
use crate::diagnostics::{self, DiagnosticItem};
use crate::http_client::{self, HttpRequest, HttpResponse};
use crate::launch::{self, ActionResult};

#[tauri::command]
pub fn get_platform() -> String {
    detect::current_platform()
}

#[tauri::command]
pub fn detect_tools() -> ToolDetection {
    detect::detect_all()
}

#[tauri::command]
pub fn write_codex_config(endpoint: String, api_key: String, model: String) -> Result<WriteResult, String> {
    config_files::write_codex(&endpoint, &api_key, &model)
}

#[tauri::command]
pub fn write_dsh_config(endpoint: String, api_key: String, model: String) -> Result<WriteResult, String> {
    config_files::write_dsh(&endpoint, &api_key, &model)
}

#[tauri::command]
pub fn launch_tool(tool: String) -> Result<ActionResult, String> {
    launch::launch(&tool)
}

#[tauri::command]
pub fn restart_tool(tool: String) -> Result<ActionResult, String> {
    launch::restart(&tool)
}

#[tauri::command]
pub fn install_tool(tool: String) -> Result<ActionResult, String> {
    launch::install(&tool)
}

#[tauri::command]
pub fn start_dsh_web() -> Result<ActionResult, String> {
    launch::start_dsh_web()
}

#[tauri::command]
pub async fn run_diagnostics(server_url: String, quota: Option<i64>) -> Vec<DiagnosticItem> {
    diagnostics::run(&server_url, quota).await
}

#[tauri::command]
pub async fn check_backend(server_url: String) -> Result<HttpResponse, String> {
    let base = server_url.trim().trim_end_matches('/');
    http_client::ping(&format!("{base}/api/status")).await
}

#[tauri::command]
pub async fn http_request(request: HttpRequest) -> Result<HttpResponse, String> {
    http_client::send(request).await
}
