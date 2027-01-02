use crate::codex_manager::{self, CodexManagerState};
use crate::config_files::{self, WriteResult};
use crate::detect::{self, ToolDetection};
use crate::diagnostics::{self, DiagnosticItem};
use crate::http_client::{self, HttpRequest, HttpResponse};
use crate::launch::{self, ActionResult};
use crate::mcp_plugins::{self, PluginListResult, TogglePluginResult};
use crate::runtimes::{self, RuntimeStatus};
use std::collections::HashMap;
use crate::scenario::{self, SampleFile, ScenarioRunResult};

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
pub fn install_tool(app: tauri::AppHandle, tool: String) -> Result<ActionResult, String> {
    if tool == "codex-cli" {
        return codex_manager::install_with_app(&app, false);
    }
    launch::install(&tool)
}

#[tauri::command]
pub fn get_codex_manager_state() -> Result<CodexManagerState, String> {
    codex_manager::get_state()
}

#[tauri::command]
pub fn install_codex(app: tauri::AppHandle, reinstall: bool) -> Result<ActionResult, String> {
    codex_manager::install_with_app(&app, reinstall)
}

#[tauri::command]
pub fn uninstall_codex() -> Result<ActionResult, String> {
    codex_manager::uninstall()
}

#[tauri::command]
pub fn apply_codex_account(
    source: String,
    endpoint: String,
    api_key: String,
    custom_base_url: String,
    model: String,
) -> Result<WriteResult, String> {
    codex_manager::apply_account(source, endpoint, api_key, custom_base_url, model)
}

#[tauri::command]
pub fn reset_codex(clear_plugins: bool) -> Result<WriteResult, String> {
    codex_manager::reset(clear_plugins)
}

#[tauri::command]
pub fn reveal_codex_dir() -> Result<ActionResult, String> {
    codex_manager::reveal_dir()
}

#[tauri::command]
pub fn open_codex_terminal() -> Result<ActionResult, String> {
    codex_manager::open_terminal()
}

#[tauri::command]
pub fn start_dsh_web() -> Result<ActionResult, String> {
    launch::start_dsh_web()
}

#[tauri::command]
pub async fn run_diagnostics(quota: Option<i64>) -> Vec<DiagnosticItem> {
    diagnostics::run(quota).await
}

#[tauri::command]
pub async fn check_backend(server_url: String) -> Result<HttpResponse, String> {
    let base = server_url.trim().trim_end_matches('/');
    http_client::ping(&format!("{base}/api/status")).await
}

#[tauri::command]
pub async fn probe_route_latency(url: String) -> http_client::RouteLatency {
    http_client::probe_route_latency(&url).await
}

#[tauri::command]
pub async fn http_request(request: HttpRequest) -> Result<HttpResponse, String> {
    http_client::send(request).await
}

#[tauri::command]
pub async fn fetch_available_models(base_url: String, api_key: String) -> Result<Vec<String>, String> {
    http_client::fetch_available_models(&base_url, &api_key).await
}

#[tauri::command]
pub fn pick_work_folder() -> Result<Option<String>, String> {
    scenario::pick_work_folder()
}

#[tauri::command]
pub fn prepare_sample_workspace(scenario_id: String, files: Vec<SampleFile>) -> Result<String, String> {
    scenario::prepare_sample_workspace(&scenario_id, &files)
}

#[tauri::command]
pub fn export_markdown_file(filename: String, content: String) -> Result<String, String> {
    scenario::export_markdown_file(&filename, &content)
}

#[tauri::command]
pub fn run_scenario_task(folder: String, engine: String, prompt: String) -> Result<ScenarioRunResult, String> {
    scenario::run_scenario_task(&folder, &engine, &prompt)
}

#[tauri::command]
pub fn check_plugin_runtimes() -> Vec<RuntimeStatus> {
    runtimes::check_plugin_runtimes()
}

#[tauri::command]
pub fn list_codex_mcp_plugins() -> Result<PluginListResult, String> {
    mcp_plugins::list_plugins()
}

#[tauri::command]
pub fn toggle_codex_mcp_plugin(
    plugin_id: String,
    enabled: bool,
    command: String,
    args: Vec<String>,
    env: HashMap<String, String>,
) -> Result<TogglePluginResult, String> {
    mcp_plugins::toggle(&plugin_id, enabled, &command, &args, &env)
}
