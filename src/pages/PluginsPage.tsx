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
import { PluginConfigModal } from '../components/PluginConfigModal';
import { RuntimeHealthBar } from '../components/RuntimeHealthBar';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import {
  CAPABILITY_PLUGINS,
  PLUGIN_FILTERS,
  isPluginConfigured,
  type CapabilityPlugin,
  type PluginFilter,
} from '../data/pluginRegistry';
import { toFriendlyError } from '../lib/errors';
import { listPluginState, savePluginEnv, togglePlugin } from '../lib/plugins';
import { groupRuntimeStatus, runtimeReady, type RuntimeStatus } from '../lib/runtimes';
import { isTauriRuntime, restartToolNative } from '../lib/tauri';

const ENABLE_CONFIRM: Record<string, { title: string; body: string }> = {
  'desktop-control': {
    title: '确认开启桌面操控助手',
    body: '开启后，该能力可以读取并整理你指定的本机文件夹，并在你确认后执行本机命令。',
  },
  'browser-playwright': {
    title: '确认开启浏览器自动操作',
    body: '开启后，该能力可以打开公开网页、填写表单、点击按钮，并截取页面截图。',
  },
};

const ICONS = {
  'desktop-control': MonitorSmartphone,
  'browser-playwright': MousePointerClick,
  'web-search': Search,
  'office-files': FileSpreadsheet,
  'context7-docs': BookOpenText,
  'im-connector': MessageSquare,
} as const;

export function PluginsPanel() {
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
  const [confirmPlugin, setConfirmPlugin] = useState<CapabilityPlugin | null>(null);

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

  function missingRuntime(plugin: CapabilityPlugin) {
    if (runtimes.length === 0 || runtimeReady(runtimes, plugin.requiredRuntime)) return null;
    return (
      groupRuntimeStatus(runtimes).find((item) => (plugin.requiredRuntime === 'uv' ? item.id === 'uv' : item.id === 'node')) ??
      null
    );
  }

  function missingRuntimeLabel(plugin: CapabilityPlugin): string | null {
    const group = missingRuntime(plugin);
    if (!group && (runtimes.length === 0 || runtimeReady(runtimes, plugin.requiredRuntime))) return null;
    return group ? `缺少 ${group.label}` : '缺少运行环境';
  }

  function openConfig(plugin: CapabilityPlugin, enabling: boolean) {
    setConfigPlugin(plugin);
    setConfigEnabling(enabling);
  }

  function requestToggle(plugin: CapabilityPlugin, enabled: boolean) {
    const missing = missingRuntimeLabel(plugin);
    if (enabled && missing) {
      showToast(`${missing}，请先安装后再开启。`, 'error');
      return;
    }
    const env = envMap[plugin.id] ?? {};
    if (enabled && !isPluginConfigured(plugin, env)) {
      if (plugin.configFields?.length) openConfig(plugin, true);
      else setDetail(plugin);
      showToast(`请先完成「${plugin.name}」的必要配置`, 'error');
      return;
    }
    if (enabled && ENABLE_CONFIRM[plugin.id]) {
      setConfirmPlugin(plugin);
      return;
    }
    void applyToggle(plugin, enabled);
  }

  async function applyToggle(plugin: CapabilityPlugin, enabled: boolean) {
    const missing = missingRuntimeLabel(plugin);
    if (enabled && missing) {
      showToast(`${missing}，请先安装后再开启。`, 'error');
      return;
    }
    const env = envMap[plugin.id] ?? {};
    if (enabled && !isPluginConfigured(plugin, env)) {
      if (plugin.configFields?.length) openConfig(plugin, true);
      else setDetail(plugin);
      showToast(`请先完成「${plugin.name}」的必要配置`, 'error');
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
      setBanner(enabled ? `已开启「${plugin.name}」，重启 Codex 后生效` : `已关闭「${plugin.name}」，重启 Codex 后生效`);
    } catch (error) {
      showToast(toFriendlyError(error, '插件配置失败，请稍后重试。').message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function saveConfig(plugin: CapabilityPlugin, env: Record<string, string>, enableAfter: boolean) {
    const missing = missingRuntimeLabel(plugin);
    if (enableAfter && missing) {
      showToast(missing, 'error');
      return;
    }
    setBusyId(plugin.id);
    try {
      savePluginEnv(plugin.id, env);
      setEnvMap((current) => ({ ...current, [plugin.id]: env }));
      const shouldEnable = enableAfter || enabledPluginIds.includes(plugin.id);
      setConfigPlugin(null);
      if (shouldEnable && ENABLE_CONFIRM[plugin.id] && !enabledPluginIds.includes(plugin.id)) {
        setConfirmPlugin(plugin);
        showToast('插件参数已保存', 'success');
        return;
      }
      if (shouldEnable) {
        await togglePlugin(plugin, true, env, demo);
        setEnabledPluginIds(Array.from(new Set([...enabledPluginIds, plugin.id])));
        setNeedsRestart(true);
        setBanner(`已保存「${plugin.name}」并开启，重启 Codex 后生效`);
      } else {
        showToast('插件参数已保存', 'success');
      }
    } catch (error) {
      showToast(toFriendlyError(error, '保存插件配置失败，请稍后重试。').message, 'error');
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
      showToast(toFriendlyError(error, '重启 Codex 失败，请稍后重试。').message, 'error');
    }
  }

  return (
    <div>
      <RuntimeHealthBar onStatus={setRuntimes} />

      {banner || needsRestart ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3">
          <div className="text-[13px] text-ink">{banner ?? '插件变更需要重启 Codex 后生效'}</div>
          <button type="button" className="btn-secondary h-8" onClick={() => void restartCodex()}>
            <RefreshCw size={14} />
            重启 Codex
          </button>
        </div>
      ) : null}

      <div className="mb-4 inline-flex rounded-lg border border-line bg-sidebar p-1">
        {PLUGIN_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`h-8 rounded-md px-3 text-[13px] transition ${
              filter === item.id ? 'bg-card font-medium text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="surface px-4 py-10 text-center text-[13px] text-muted">
          {filter === 'enabled' ? '还没有开启的插件。打开开关后，这里会显示已开启的能力。' : '没有符合当前筛选的插件。'}
        </div>
      ) : (
      <div className="surface overflow-hidden">
        {visible.map((plugin, index) => {
          const Icon = ICONS[plugin.id as keyof typeof ICONS] ?? Globe;
          const enabled = enabledPluginIds.includes(plugin.id);
          const missing = missingRuntimeLabel(plugin);
          const blocked = Boolean(missing);
          const status = blocked ? 'yellow' : enabled ? 'green' : 'slate';
          const statusLabel = blocked ? missing ?? '缺少运行环境' : enabled ? '已开启' : '未开启';
          return (
            <article key={plugin.id} className={`px-4 py-3.5 ${index < visible.length - 1 ? 'border-b border-line' : ''}`}>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-canvas text-ink">
                  <Icon size={18} strokeWidth={1.8} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-ink">{plugin.name}</h2>
                    <StatusBadge status={status} label={statusLabel} />
                  </div>
                  <p className="mt-1 truncate text-[13px] text-muted">{plugin.purpose}</p>
                </div>
                <button type="button" className="btn-ghost shrink-0" onClick={() => setDetail(plugin)}>
                  查看详情
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled && !blocked}
                  disabled={busyId !== null || blocked}
                  onClick={() => requestToggle(plugin, !enabled)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    enabled && !blocked ? 'bg-accent' : 'bg-black/15 dark:bg-white/20'
                  }`}
                  title={blocked ? missing ?? '暂不可开启' : enabled ? '关闭插件' : '开启插件'}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${
                      enabled && !blocked ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      )}

      {detail ? (
        <PluginDetail
          plugin={detail}
          env={envMap[detail.id] ?? {}}
          missing={missingRuntimeLabel(detail)}
          installCommand={missingRuntime(detail)?.installCommand ?? null}
          onClose={() => setDetail(null)}
          onSave={(env) => {
            savePluginEnv(detail.id, env);
            setEnvMap((current) => ({ ...current, [detail.id]: env }));
            showToast('插件参数已保存，重新开启后写入配置。', 'success');
          }}
        />
      ) : null}

      {confirmPlugin ? (
        <EnableConfirmModal
          plugin={confirmPlugin}
          busy={busyId !== null}
          onClose={() => setConfirmPlugin(null)}
          onConfirm={() => {
            const plugin = confirmPlugin;
            setConfirmPlugin(null);
            void applyToggle(plugin, true);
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

function EnableConfirmModal({
  plugin,
  busy,
  onClose,
  onConfirm,
}: {
  plugin: CapabilityPlugin;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const copy = ENABLE_CONFIRM[plugin.id];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  return (
    <div className="modal-backdrop z-50" onClick={() => !busy && onClose()}>
      <div className="surface w-full max-w-[440px] p-5 shadow-pop" onClick={(event) => event.stopPropagation()}>
        <h2 className="text-[16px] font-semibold text-ink">{copy?.title ?? `确认开启${plugin.name}`}</h2>
        <p className="mt-2 text-[13px] leading-6 text-muted">{copy?.body ?? plugin.purpose}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button type="button" className="btn-primary" onClick={onConfirm} disabled={busy}>
            确认开启
          </button>
        </div>
      </div>
    </div>
  );
}

function PluginDetail({
  plugin,
  env,
  missing,
  installCommand,
  onClose,
  onSave,
}: {
  plugin: CapabilityPlugin;
  env: Record<string, string>;
  missing: string | null;
  installCommand: string | null;
  onClose: () => void;
  onSave: (env: Record<string, string>) => void;
}) {
  const { showToast } = useApp();
  const [draft, setDraft] = useState(env);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop z-40" onClick={onClose}>
      <div className="surface flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden" onClick={(event) => event.stopPropagation()}>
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
          <div className="text-[13px] leading-6 text-ink">用途：{plugin.purpose}</div>
          <div className="text-[13px] leading-6 text-ink">所需环境：{plugin.environment}</div>
          <div>
            <div className="text-[12px] font-medium text-ink">权限范围</div>
            <ul className="mt-1 space-y-1">
              {plugin.permissions.map((item) => (
                <li key={item} className="text-[13px] leading-6 text-muted">
                  {item}
                </li>
              ))}
            </ul>
          </div>
          {missing ? (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-3 text-[12px] leading-5 text-ink">
              <div>{missing}。请先安装后再开启。</div>
              {installCommand ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-md bg-card px-2 py-1 text-[11px] text-ink">{installCommand}</code>
                  <button
                    type="button"
                    className="btn-secondary h-8"
                    onClick={() => {
                      void navigator.clipboard.writeText(installCommand).then(
                        () => showToast('安装命令已复制', 'success'),
                        () => showToast('复制失败，请手动选择命令', 'error'),
                      );
                    }}
                  >
                    复制安装命令
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
          {plugin.envFields?.length ? (
            <div className="space-y-3">
              {plugin.envFields.map((field) => (
                <label key={field.key} className="block text-[12px] font-medium text-ink">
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
              <button type="button" className="btn-primary" onClick={() => onSave(draft)}>
                保存参数
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
