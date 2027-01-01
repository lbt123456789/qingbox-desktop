import { CAPABILITY_PLUGINS, pluginToml, type CapabilityPlugin } from '../data/pluginRegistry';
import { invokeCommand, isTauriRuntime } from './tauri';

const ENABLED_KEY = 'qingbox.enabledPlugins';
const ENV_KEY = 'qingbox.pluginEnv';
const DEMO_DEFAULT = ['browser-playwright', 'web-search'];

export function loadDemoEnabledPlugins(): string[] {
  const raw = localStorage.getItem(ENABLED_KEY);
  if (!raw) {
    localStorage.setItem(ENABLED_KEY, JSON.stringify(DEMO_DEFAULT));
    return [...DEMO_DEFAULT];
  }
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [...DEMO_DEFAULT];
  } catch {
    return [...DEMO_DEFAULT];
  }
}

export function saveDemoEnabledPlugins(ids: string[]): void {
  localStorage.setItem(ENABLED_KEY, JSON.stringify(ids));
}

export function loadPluginEnv(): Record<string, Record<string, string>> {
  const raw = localStorage.getItem(ENV_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, Record<string, string>>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function savePluginEnv(pluginId: string, env: Record<string, string>): void {
  const current = loadPluginEnv();
  current[pluginId] = env;
  localStorage.setItem(ENV_KEY, JSON.stringify(current));
}

export function resolvePluginLaunch(plugin: CapabilityPlugin, env: Record<string, string>) {
  const args = [...plugin.args];
  const envOut: Record<string, string> = {};
  for (const field of plugin.envFields ?? []) {
    const value = env[field.key]?.trim();
    if (!value) continue;
    if (field.asArg) args.push(value);
    else envOut[field.key] = value;
  }
  return { command: plugin.command, args, env: envOut, toml: pluginToml(plugin, env) };
}

export async function listEnabledPlugins(demo: boolean): Promise<string[]> {
  if (demo || !isTauriRuntime()) return loadDemoEnabledPlugins();
  return invokeCommand<string[]>('list_codex_mcp_plugins');
}

export async function togglePlugin(
  plugin: CapabilityPlugin,
  enabled: boolean,
  env: Record<string, string>,
  demo: boolean,
): Promise<{ backup?: string }> {
  const launch = resolvePluginLaunch(plugin, env);
  if (demo || !isTauriRuntime()) {
    const current = new Set(loadDemoEnabledPlugins());
    if (enabled) current.add(plugin.id);
    else current.delete(plugin.id);
    saveDemoEnabledPlugins([...current]);
    savePluginEnv(plugin.id, env);
    return {};
  }
  const result = await invokeCommand<{ ok: boolean; backup: string | null }>('toggle_codex_mcp_plugin', {
    pluginId: plugin.id,
    enabled,
    command: launch.command,
    args: launch.args,
    env: launch.env,
  });
  return { backup: result.backup ?? undefined };
}

export function knownPluginIds(): string[] {
  return CAPABILITY_PLUGINS.map((plugin) => plugin.id);
}
