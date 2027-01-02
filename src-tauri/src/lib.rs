mod codex_manager;
mod commands;
mod config_files;
mod detect;
mod diagnostics;
mod http_client;
mod launch;
mod mcp_plugins;
mod paths;
mod runtimes;
mod scenario;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::get_platform,
            commands::detect_tools,
            commands::write_codex_config,
            commands::write_dsh_config,
            commands::launch_tool,
            commands::restart_tool,
            commands::install_tool,
            commands::get_codex_manager_state,
            commands::install_codex,
            commands::uninstall_codex,
            commands::apply_codex_account,
            commands::reset_codex,
            commands::reveal_codex_dir,
            commands::open_codex_terminal,
            commands::start_dsh_web,
            commands::run_diagnostics,
            commands::check_backend,
            commands::probe_route_latency,
            commands::http_request,
            commands::fetch_available_models,
            commands::pick_work_folder,
            commands::prepare_sample_workspace,
            commands::export_markdown_file,
            commands::run_scenario_task,
            commands::check_plugin_runtimes,
            commands::list_codex_mcp_plugins,
            commands::toggle_codex_mcp_plugin,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Lumi");
}
