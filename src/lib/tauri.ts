import { invoke } from '@tauri-apps/api/core';
import type {
  ActionResult,
  CodexManagerState,
  DiagnosticItem,
  ToolDetection,
  WriteResult,
} from '../types';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

export async function invokeCommand<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauriRuntime()) {
    throw new Error('当前为浏览器预览，系统操作仅在桌面端可用。');
  }
  return invoke<T>(command, args);
}

export async function detectToolsNative(): Promise<ToolDetection> {
  return invokeCommand<ToolDetection>('detect_tools');
}

export async function writeCodexConfigNative(
  endpoint: string,
  apiKey: string,
  model: string,
): Promise<WriteResult> {
  return invokeCommand<WriteResult>('write_codex_config', { endpoint, apiKey, model });
}

export async function writeDshConfigNative(
  endpoint: string,
  apiKey: string,
  model: string,
): Promise<WriteResult> {
  return invokeCommand<WriteResult>('write_dsh_config', { endpoint, apiKey, model });
}

export async function launchToolNative(tool: string): Promise<ActionResult> {
  return invokeCommand<ActionResult>('launch_tool', { tool });
}

export async function restartToolNative(tool: string): Promise<ActionResult> {
  return invokeCommand<ActionResult>('restart_tool', { tool });
}

export async function installToolNative(tool: string): Promise<ActionResult> {
  return invokeCommand<ActionResult>('install_tool', { tool });
}

export async function getCodexManagerStateNative(): Promise<CodexManagerState> {
  return invokeCommand<CodexManagerState>('get_codex_manager_state');
}

export async function installCodexNative(reinstall = false): Promise<ActionResult> {
  return invokeCommand<ActionResult>('install_codex', { reinstall });
}

export async function listenCodexInstallProgress(
  onProgress: (progress: { step: number; total: number; message: string }) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  const { listen } = await import('@tauri-apps/api/event');
  const unlisten = await listen<{ step: number; total: number; message: string }>(
    'codex-install-progress',
    (event) => onProgress(event.payload),
  );
  return unlisten;
}

export async function uninstallCodexNative(): Promise<ActionResult> {
  return invokeCommand<ActionResult>('uninstall_codex');
}

export async function applyCodexAccountNative(payload: {
  source: string;
  endpoint: string;
  apiKey: string;
  customBaseUrl: string;
  model: string;
}): Promise<WriteResult> {
  return invokeCommand<WriteResult>('apply_codex_account', payload);
}

export async function resetCodexNative(clearPlugins: boolean): Promise<WriteResult> {
  return invokeCommand<WriteResult>('reset_codex', { clearPlugins });
}

export async function revealCodexDirNative(): Promise<ActionResult> {
  return invokeCommand<ActionResult>('reveal_codex_dir');
}

export async function openCodexTerminalNative(): Promise<ActionResult> {
  return invokeCommand<ActionResult>('open_codex_terminal');
}

export async function fetchAvailableModelsNative(baseUrl: string, apiKey: string): Promise<string[]> {
  return invokeCommand<string[]>('fetch_available_models', { baseUrl, apiKey });
}

export async function startDshWebNative(): Promise<ActionResult> {
  return invokeCommand<ActionResult>('start_dsh_web');
}

export async function runDiagnosticsNative(quota: number | null): Promise<DiagnosticItem[]> {
  return invokeCommand<DiagnosticItem[]>('run_diagnostics', { quota });
}

export async function checkBackendNative(serverUrl: string): Promise<{ ok: boolean; status: number }> {
  return invokeCommand('check_backend', { serverUrl });
}

export async function httpRequestNative(request: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: string;
}): Promise<{ status: number; ok: boolean; body: string }> {
  return invokeCommand('http_request', { request });
}

export async function pickWorkFolderNative(): Promise<string | null> {
  return invokeCommand<string | null>('pick_work_folder');
}

export async function prepareSampleWorkspaceNative(
  scenarioId: string,
  files: { name: string; content: string }[],
): Promise<string> {
  return invokeCommand<string>('prepare_sample_workspace', { scenarioId, files });
}

export async function exportMarkdownFileNative(filename: string, content: string): Promise<string> {
  return invokeCommand<string>('export_markdown_file', { filename, content });
}

export async function runScenarioTaskNative(
  folder: string,
  engine: string,
  prompt: string,
): Promise<{ ok: boolean; message: string; taskFile: string }> {
  return invokeCommand('run_scenario_task', { folder, engine, prompt });
}

export async function checkPluginRuntimesNative(): Promise<
  Array<{
    id: string;
    label: string;
    installed: boolean;
    version: string | null;
    installCommand: string;
    downloadUrl: string;
  }>
> {
  return invokeCommand('check_plugin_runtimes');
}

export async function listCodexMcpPluginsNative(): Promise<{
  enabledIds: string[];
  configuredFields: Record<string, string[]>;
  env: Record<string, Record<string, string>>;
}> {
  return invokeCommand('list_codex_mcp_plugins');
}

export async function toggleCodexMcpPluginNative(
  pluginId: string,
  enabled: boolean,
  command: string,
  args: string[],
  env: Record<string, string>,
): Promise<{ ok: boolean; backup: string | null; message: string; configuredFields: string[] }> {
  return invokeCommand('toggle_codex_mcp_plugin', { pluginId, enabled, command, args, env });
}

export async function openExternal(url: string): Promise<void> {
  if (isTauriRuntime()) {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
