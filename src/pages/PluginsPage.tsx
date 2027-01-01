import { useEffect, useMemo, useState } from 'react';
import {
  BookOpenText,
  FileSpreadsheet,
  Globe,
  MessageSquare,
  MonitorSmartphone,
  MousePointerClick,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { PluginConfigModal } from '../components/PluginConfigModal';
import { RuntimeHealthBar } from '../components/RuntimeHealthBar';
import { useApp } from '../context/AppContext';
import {
  CAPABILITY_PLUGINS,
  PLUGIN_FILTERS,
  RECOMMENDED_PLUGIN_IDS,
  isPluginConfigured,
  pluginToml,
  type CapabilityPlugin,
  type PluginFilter,
} from '../data/pluginRegistry';
import { listPluginState, savePluginEnv, togglePlugin } from '../lib/plugins';
import { runtimeReady, type RuntimeStatus } from '../lib/runtimes';
import { isTauriRuntime, restartToolNative } from '../lib/tauri';

const ICONS = {
  'desktop-control': MonitorSmartphone,
  'browser-playwright': MousePointerClick,
  'web-search': Search,
  'office-files': FileSpreadsheet,
  'context7-docs': BookOpenText,
  'im-connector': MessageSquare,
} as const;

const COVERS: Record<string, string> = {
  'desktop-control': 'from-[#f6e4d4] via-[#f3d5d0] to-[#efc9c4] dark:from-[#3a2a24] dark:via-[#3a2728] dark:to-[#322428]',
  'browser-playwright': 'from-[#d9f3ea] via-[#d4efe8] to-[#cfe8e4] dark:from-[#1b3330] dark:via-[#1a302e] dark:to-[#18302c]',
  'web-search': 'from-[#dceaf8] via-[#d5e4f6] to-[#cddcf3] dark:from-[#1c2a3c] dark:via-[#1b293a] dark:to-[#1a2738]',
  'office-files': 'from-[#e4e7f2] via-[#dde2ef] to-[#d5dced] dark:from-[#232838] dark:via-[#222736] dark:to-[#1f2534]',
  'context7-docs': 'from-[#ece4f6] via-[#e6ddf3] to-[#ddd4ef] dark:from-[#2c2438] dark:via-[#2a2336] dark:to-[#272033]',
  'im-connector': 'from-[#d7f1f2] via-[#d3efea] to-[#ccebe4] dark:from-[#1a3032] dark:via-[#1a302e] dark:to-[#18302c]',
};

export function PluginsPage() {
  const {
    session,
    showToast,
    enabledPluginIds,
    refreshPlugins,
    setEnabledPluginIds,
    focusPluginId,
    clearFocus,
  } = useApp();
  const demo = !isTauriRuntime() || session?.mode === 'demo';
  const [filter, setFilter] = useState<PluginFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CapabilityPlugin | null>(null);
  const [configPlugin, setConfigPlugin] = useState<CapabilityPlugin | null>(null);
  const [configEnabling, setConfigEnabling] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [needsRestart, setNeedsRestart] = useState(false);
  const [envMap, setEnvMap] = useState<Record<string, Record<string, string>>>({});
  const [runtimes, setRuntimes] = useState<RuntimeStatus[]>([]);

  useEffect(() => {
    void refreshPlugins();
    void listPluginState(demo).then((state) => {
      setEnvMap(state.env);
      setEnabledPluginIds(state.enabledIds);
    });
  }, [demo, refreshPlugins, setEnabledPluginIds]);

  useEffect(() => {
    if (!focusPluginId) return;
    const plugin = CAPABILITY_PLUGINS.find((item) => item.id === focusPluginId) ?? null;
    setDetail(plugin);
    clearFocus();
  }, [clearFocus, focusPluginId]);

  const visible = useMemo(() => {
    return CAPABILITY_PLUGINS.filter((plugin) => {
      if (filter === 'enabled') return enabledPluginIds.includes(plugin.id);
      if (filter === 'system' || filter === 'office') return plugin.filterGroup === filter;
      return true;
    });
  }, [enabledPluginIds, filter]);

  function openConfig(plugin: CapabilityPlugin, enabling: boolean) {
    setConfigPlugin(plugin);
    setConfigEnabling(enabling);
  }

  async function applyToggle(plugin: CapabilityPlugin, enabled: boolean) {
    const env = envMap[plugin.id] ?? {};
    if (enabled && plugin.configFields?.length && !isPluginConfigured(plugin, env)) {
      openConfig(plugin, true);
      return;
    }
    setBusyId(plugin.id);
    try {
      await togglePlugin(plugin, enabled, env, demo);
      const next = enabled
        ? Array.from(new Set([...enabledPluginIds, plugin.id]))
        : enabledPluginIds.filter((id) => id !== plugin.id);
      setEnabledPluginIds(next);
      setNeedsRestart(true);
      setBanner(
        enabled
          ? `已开启「${plugin.name}」并自动备份原配置`
          : `已关闭「${plugin.name}」并自动备份原配置`,
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : '插件配置失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function saveConfig(plugin: CapabilityPlugin, env: Record<string, string>, enableAfter: boolean) {
    setBusyId(plugin.id);
    try {
      savePluginEnv(plugin.id, env);
      setEnvMap((current) => ({ ...current, [plugin.id]: env }));
      const shouldEnable = enableAfter || enabledPluginIds.includes(plugin.id);
      if (shouldEnable) {
        await togglePlugin(plugin, true, env, demo);
        setEnabledPluginIds(Array.from(new Set([...enabledPluginIds, plugin.id])));
        setNeedsRestart(true);
        setBanner(`已保存「${plugin.name}」配置并开启插件，原配置已自动备份`);
      } else {
        showToast('插件参数已保存', 'success');
      }
      setConfigPlugin(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : '保存插件配置失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function enableRecommended() {
    setBusyId('recommended');
    try {
      for (const id of RECOMMENDED_PLUGIN_IDS) {
        const plugin = CAPABILITY_PLUGINS.find((item) => item.id === id);
        if (!plugin || enabledPluginIds.includes(id)) continue;
        const env = envMap[id] ?? {};
        if (plugin.configFields?.length && !isPluginConfigured(plugin, env)) {
          openConfig(plugin, true);
          continue;
        }
        await togglePlugin(plugin, true, env, demo);
      }
      await refreshPlugins();
      const state = await listPluginState(demo);
      setEnabledPluginIds(state.enabledIds);
      setNeedsRestart(true);
      setBanner('已开启推荐插件，并自动备份原配置');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '一键满配失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function restartCodex() {
    if (demo) {
      showToast('演示预览已模拟重启 Codex，插件将在重启后生效。', 'success');
      setNeedsRestart(false);
      return;
    }
    try {
      const result = await restartToolNative('codex');
      showToast(result.message, 'success');
      setNeedsRestart(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : '重启 Codex 失败', 'error');
    }
  }

  return (
    <div>
      <PageHeader
        title="能力插件"
        subtitle="打开开关即可自动写入 Codex 配置，零命令行折腾，给你的 AI 装上真正能干活的外挂。"
        action={
          <div className="flex items-center gap-2">
            {needsRestart ? (
              <button type="button" className="btn-secondary" onClick={() => void restartCodex()}>
                <RefreshCw size={14} />
                重启 Codex 生效
              </button>
            ) : null}
            <button type="button" className="btn-primary" disabled={busyId !== null} onClick={() => void enableRecommended()}>
              一键满配（开启推荐 3 件套）
            </button>
          </div>
        }
      />

      <RuntimeHealthBar onStatus={setRuntimes} />

      {banner ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3">
          <div className="text-[13px] text-ink">{banner}</div>
          <button type="button" className="btn-primary h-8" onClick={() => void restartCodex()}>
            立即重启 Codex
          </button>
        </div>
      ) : null}

      <div className="mb-5 inline-flex rounded-xl border border-line bg-sidebar p-1">
        {PLUGIN_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`h-8 rounded-lg px-3 text-[13px] transition ${
              filter === item.id ? 'bg-card font-medium text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((plugin) => {
          const Icon = ICONS[plugin.id as keyof typeof ICONS] ?? Globe;
          const enabled = enabledPluginIds.includes(plugin.id);
          const configured = isPluginConfigured(plugin, envMap[plugin.id] ?? {});
          const runtimeMissing = runtimes.length > 0 && !runtimeReady(runtimes, plugin.requiredRuntime);
          return (
            <article key={plugin.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
              <div className={`relative h-24 overflow-hidden bg-gradient-to-br ${COVERS[plugin.id]}`}>
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.2),transparent_55%)] dark:bg-[linear-gradient(180deg,rgba(255,255,255,0.04),transparent_55%)]" />
                <div className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/70 bg-white/90 text-slate-700 shadow-sm dark:border-white/10 dark:bg-[#1c2430] dark:text-slate-100">
                  <Icon size={18} strokeWidth={1.8} />
                </div>
                {plugin.badge ? (
                  <span className="absolute left-16 top-5 rounded-full border border-white/60 bg-white/75 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-white/10 dark:bg-black/25 dark:text-slate-200">
                    {plugin.badge}
                  </span>
                ) : null}
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  disabled={busyId !== null}
                  onClick={() => void applyToggle(plugin, !enabled)}
                  className={`absolute right-3 top-4 h-6 w-11 rounded-full transition ${enabled ? 'bg-accent' : 'bg-black/15 dark:bg-white/20'}`}
                  title={enabled ? '关闭插件' : '开启插件'}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${enabled ? 'left-[22px]' : 'left-0.5'}`}
                  />
                </button>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-semibold text-ink">{plugin.name}</h2>
                  <span className="text-[11px] text-faint">{plugin.category}</span>
                </div>
                <p className="mt-2 text-[13px] leading-6 text-muted">{plugin.benefit}</p>
                {runtimeMissing ? (
                  <div className="mt-2 inline-flex w-fit rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                    需先安装 {plugin.requiredRuntime === 'uv' ? 'uv' : 'Node.js / npx'}
                  </div>
                ) : null}
                <div className="mt-3 rounded-xl bg-canvas px-3 py-2 text-[12px] leading-5 text-muted">
                  开启后试试问：{plugin.examples[0]}
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {plugin.tools.includes('codex') ? <ToolBadge label="Codex" /> : null}
                    {plugin.tools.includes('deepseek-harness') ? <ToolBadge label="DeepSeek" /> : null}
                    {plugin.configFields?.length && configured ? (
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-accent">已配置</span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1">
                    {plugin.configFields?.length ? (
                      <button type="button" className="btn-ghost" onClick={() => openConfig(plugin, !enabled)}>
                        配置
                      </button>
                    ) : null}
                    <button type="button" className="btn-ghost" onClick={() => setDetail(plugin)}>
                      {plugin.configFields?.length ? '详情' : '配置 / 详情'}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {detail ? (
        <PluginDetail
          plugin={detail}
          env={envMap[detail.id] ?? {}}
          onClose={() => setDetail(null)}
          onSave={(env) => {
            savePluginEnv(detail.id, env);
            setEnvMap((current) => ({ ...current, [detail.id]: env }));
            showToast('插件参数已保存，重新开启后写入配置。', 'success');
          }}
        />
      ) : null}

      {configPlugin ? (
        <PluginConfigModal
          plugin={configPlugin}
          env={envMap[configPlugin.id] ?? {}}
          enabling={configEnabling}
          busy={busyId !== null}
          onClose={() => setConfigPlugin(null)}
          onSave={(env) => void saveConfig(configPlugin, env, configEnabling)}
        />
      ) : null}
    </div>
  );
}

function ToolBadge({ label }: { label: string }) {
  return <span className="rounded-full bg-pill px-2 py-0.5 text-[11px] text-muted">{label}</span>;
}

function PluginDetail({
  plugin,
  env,
  onClose,
  onSave,
}: {
  plugin: CapabilityPlugin;
  env: Record<string, string>;
  onClose: () => void;
  onSave: (env: Record<string, string>) => void;
}) {
  const [draft, setDraft] = useState(env);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 px-4 py-6">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <div className="text-[12px] text-muted">{plugin.category}</div>
            <h2 className="mt-1 text-[18px] font-semibold text-ink">{plugin.name}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="关闭">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-4 overflow-auto px-5 py-5">
          <p className="text-[13px] leading-6 text-muted">{plugin.summary}</p>
          <ul className="space-y-1.5">
            {plugin.capabilities.map((item) => (
              <li key={item} className="text-[13px] leading-6 text-ink">
                {item}
              </li>
            ))}
          </ul>
          <div>
            <div className="text-[12px] font-medium text-ink">开启后你可以直接这样说</div>
            <div className="mt-2 space-y-2">
              {plugin.examples.map((example) => (
                <div key={example} className="rounded-xl bg-canvas px-3 py-2 text-[12px] leading-5 text-muted">
                  {example}
                </div>
              ))}
            </div>
          </div>
          {plugin.envFields?.length ? (
            <div className="space-y-3">
              {plugin.envFields.map((field) => (
                <label key={field.key} className="block text-[12px] text-muted">
                  {field.label}
                  <input
                    className="input mt-1.5"
                    type={field.secret ? 'password' : 'text'}
                    placeholder={field.placeholder}
                    value={draft[field.key] ?? ''}
                    onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                  />
                </label>
              ))}
              <button type="button" className="btn-secondary" onClick={() => onSave(draft)}>
                保存参数
              </button>
            </div>
          ) : null}
          <div>
            <div className="mb-2 text-[12px] font-medium text-ink">将写入 ~/.codex/config.toml</div>
            <pre className="overflow-auto rounded-xl bg-canvas px-3 py-3 text-[12px] leading-6 text-ink">{pluginToml(plugin, draft)}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
