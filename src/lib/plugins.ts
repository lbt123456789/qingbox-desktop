import {
  CAPABILITY_PLUGINS,
  isPluginConfigured,
  mappedPluginEnv,
  pluginLaunchFields,
  pluginToml,
  resolvePluginCommand,
  type CapabilityPlugin,
} from '../data/pluginRegistry';
import { invokeCommand, isTauriRuntime } from './tauri';

const ENABLED_KEY = 'qingbox.enabledPlugins';
const ENV_KEY = 'qingbox.pluginEnv';
const DEMO_DEFAULT = ['browser-playwright'];

export interface PluginListState {
  enabledIds: string[];
  configuredFields: Record<string, string[]>;
  env: Record<string, Record<string, string>>;
}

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

export function configuredFieldsFromEnv(
  envMap: Record<string, Record<string, string>>,
): Record<string, string[]> {
  const configured: Record<string, string[]> = {};
  for (const plugin of CAPABILITY_PLUGINS) {
    const env = envMap[plugin.id] ?? {};
    const keys = pluginLaunchFields(plugin)
      .map((field) => field.key)
      .filter((key) => Boolean(env[key]?.trim()));
    if (keys.length > 0) configured[plugin.id] = keys;
  }
  return configured;
}

export function resolvePluginLaunch(plugin: CapabilityPlugin, env: Record<string, string>) {
  const launch = resolvePluginCommand(plugin, env);
  const args = [...launch.args];
  const envOut: Record<string, string> = {};
  for (const field of pluginLaunchFields(plugin)) {
    const value = env[field.key]?.trim();
    if (!value) continue;
    if ('asArg' in field && field.asArg) args.push(value);
    else envOut[field.key] = value;
  }
  Object.assign(envOut, mappedPluginEnv(plugin, env));
  return { command: launch.command, args, env: envOut, toml: pluginToml(plugin, env) };
}

export async function listPluginState(demo: boolean): Promise<PluginListState> {
  if (demo || !isTauriRuntime()) {
    const env = loadPluginEnv();
    const enabledIds = loadDemoEnabledPlugins().filter((id) => {
      const plugin = CAPABILITY_PLUGINS.find((item) => item.id === id);
      return !plugin || isPluginConfigured(plugin, env[id] ?? {});
    });
    saveDemoEnabledPlugins(enabledIds);
    return {
      enabledIds,
      configuredFields: configuredFieldsFromEnv(env),
      env,
    };
  }
  const result = await invokeCommand<PluginListState>('list_codex_mcp_plugins');
  const local = loadPluginEnv();
  return {
    enabledIds: result.enabledIds ?? [],
    configuredFields: result.configuredFields ?? {},
    env: { ...local, ...(result.env ?? {}) },
  };
}

export async function listEnabledPlugins(demo: boolean): Promise<string[]> {
  const state = await listPluginState(demo);
  return state.enabledIds;
}

export async function togglePlugin(
  plugin: CapabilityPlugin,
  enabled: boolean,
  env: Record<string, string>,
  demo: boolean,
): Promise<{ backup?: string; configuredFields: string[] }> {
  if (enabled && !isPluginConfigured(plugin, env)) {
    throw new Error(`请先完成「${plugin.name}」的参数配置`);
  }
  const launch = resolvePluginLaunch(plugin, env);
  savePluginEnv(plugin.id, env);
  if (demo || !isTauriRuntime()) {
    const current = new Set(loadDemoEnabledPlugins());
    if (enabled) current.add(plugin.id);
    else current.delete(plugin.id);
    saveDemoEnabledPlugins([...current]);
    return {
      configuredFields: Object.keys(env).filter((key) => Boolean(env[key]?.trim())),
    };
  }
  const result = await invokeCommand<{
    ok: boolean;
    backup: string | null;
    configuredFields?: string[];
  }>('toggle_codex_mcp_plugin', {
    pluginId: plugin.id,
    enabled,
    command: launch.command,
    args: launch.args,
    env: launch.env,
  });
  return {
    backup: result.backup ?? undefined,
    configuredFields: result.configuredFields ?? [],
  };
}

export function knownPluginIds(): string[] {
  return CAPABILITY_PLUGINS.map((plugin) => plugin.id);
}
