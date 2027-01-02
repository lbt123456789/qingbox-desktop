import { useEffect, useState, type ReactNode } from 'react';
import { Activity, Download, RefreshCw, Settings2 } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { accountSourceLabel } from '../components/CodexManagerModal';
import { ClaudeBadge, CodexBadge, DshBadge } from '../components/ToolIcons';
import { useApp } from '../context/AppContext';
import { toFriendlyError } from '../lib/errors';
import { probeRouteLatency, type RouteLatency, type ServiceRoute } from '../lib/routes';
import {
  installToolNative,
  isTauriRuntime,
  launchToolNative,
  openExternal,
  restartToolNative,
  startDshWebNative,
  writeCodexConfigNative,
  writeDshConfigNative,
} from '../lib/tauri';
import { PluginsPanel } from './PluginsPage';

export function ToolsPage() {
  const {
    tools,
    apiKey,
    serverUrl,
    routes,
    activeRouteId,
    session,
    showToast,
    refreshTools,
    markToolConfigured,
    syncKey,
    setActiveRoute,
    saveRouteUrl,
    toolsSection,
    setToolsSection,
    openCodexManager,
  } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const activeRoute = routes.find((route) => route.id === activeRouteId) ?? routes[0];
  const endpoint = activeRoute?.url || serverUrl;

  async function withBusy(key: string, task: () => Promise<void>) {
    setBusy(key);
    try {
      await task();
    } catch (error) {
      showToast(toFriendlyError(error, '操作没有完成，请稍后重试。').message, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function ensureKey(): Promise<string> {
    if (apiKey) return apiKey;
    return syncKey();
  }

  function previewOnly(action: string) {
    showToast(`浏览器预览无法执行「${action}」，请在桌面端使用。演示模式仅展示界面。`, 'info');
  }

  const demo = !isTauriRuntime() || session?.mode === 'demo';
  const codexInstalled = Boolean(tools?.codexCliInstalled);
  const dshInstalled = Boolean(tools?.dshInstalled || tools?.dshDesktopInstalled);

  async function redetectTools() {
    setDetecting(true);
    try {
      await refreshTools();
      showToast('已重新检测工具状态', 'success');
    } finally {
      setDetecting(false);
    }
  }

  async function applyActiveRoute(tool: 'codex' | 'dsh') {
    const key = await ensureKey();
    if (demo) return;
    if (tool === 'codex') {
      await writeCodexConfigNative(endpoint, key, appConfig.tools.defaultModel);
    } else {
      await writeDshConfigNative(endpoint, key, appConfig.tools.dshDefaultModel);
    }
    markToolConfigured(tool);
  }

  return (
    <div>
      <PageHeader
        title="工具"
        subtitle="连接官方工具，并按需开启能力插件。"
        action={
          toolsSection === 'connect' ? (
            <button
              type="button"
              className="btn-secondary"
              disabled={detecting}
              onClick={() => void redetectTools()}
            >
              <RefreshCw size={14} className={detecting ? 'animate-spin' : ''} />
              {detecting ? '检测中…' : '重新检测'}
            </button>
          ) : null
        }
      />

      <div className="mb-4 inline-flex rounded-lg border border-line bg-sidebar p-1">
        {(
          [
            ['connect', '工具连接'],
            ['plugins', '能力插件'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setToolsSection(id)}
            className={`h-8 rounded-md px-3 text-[13px] transition ${
              toolsSection === id ? 'bg-card font-medium text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {toolsSection === 'plugins' ? (
        <PluginsPanel />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ToolCard
              icon={<CodexBadge size={36} />}
              title="Codex"
              primary
              desc="官方 CLI 与桌面版。连接后会写入本机配置，并保留原文件备份。"
              status={tools?.codexConfigured ? 'green' : codexInstalled ? 'yellow' : 'slate'}
              statusLabel={tools?.codexConfigured ? '可用' : codexInstalled ? '已安装未连接' : '暂不可用'}
              meta={`${tools?.codexCliInstalled ? tools.codexCliVersion || 'CLI 已安装' : 'CLI 未检测到'} · ${
                tools?.codexDesktopInstalled ? '桌面版已安装' : '桌面版未检测到'
              } · ${accountSourceLabel(tools?.codexAccountSource)}`}
              primaryLabel={tools?.codexConfigured ? '打开 Codex' : codexInstalled ? '连接 Codex' : '安装 Codex'}
              busy={busy !== null}
              onPrimary={() =>
                void withBusy('codex-primary', async () => {
                  if (tools?.codexConfigured) {
                    if (demo) {
                      previewOnly('打开 Codex');
                      return;
                    }
                    await applyActiveRoute('codex');
                    const result = await launchToolNative('codex');
                    showToast(result.message, 'success');
                    return;
                  }
                  if (codexInstalled) {
                    const key = await ensureKey();
                    if (demo) {
                      markToolConfigured('codex');
                      showToast('演示预览已模拟完成 Codex 连接', 'success');
                      return;
                    }
                    const result = await writeCodexConfigNative(endpoint, key, appConfig.tools.defaultModel);
                    markToolConfigured('codex');
                    showToast(result.message, 'success');
                    await refreshTools();
                    return;
                  }
                  openCodexManager();
                })
              }
              onConfigure={() => openCodexManager()}
              onManage={() => openCodexManager()}
              onRedetect={() => void redetectTools()}
              detecting={detecting}
              onRestart={() =>
                void withBusy('codex-restart', async () => {
                  if (demo) {
                    previewOnly('重启');
                    return;
                  }
                  await applyActiveRoute('codex');
                  const result = await restartToolNative('codex');
                  showToast(result.message, 'success');
                })
              }
              downloadUrl={appConfig.tools.codex.desktopDownloadUrl}
            />

            <ToolCard
              icon={<DshBadge size={36} />}
              title="DeepSeek Harness"
              desc="官方 Harness 工具，支持桌面版与本地网页界面。"
              status={tools?.dshConfigured ? 'green' : dshInstalled ? 'yellow' : 'slate'}
              statusLabel={tools?.dshConfigured ? '可用' : dshInstalled ? '已安装未连接' : '暂不可用'}
              meta={`${tools?.nodeInstalled ? tools.nodeVersion || 'Node.js 已安装' : 'Node.js 未检测到'} · ${
                dshInstalled ? 'Harness 已安装' : 'Harness 未检测到'
              }`}
              primaryLabel={tools?.dshConfigured ? '打开 DeepSeek Harness' : dshInstalled ? '连接 DeepSeek Harness' : '安装 DeepSeek Harness'}
              busy={busy !== null}
              onPrimary={() =>
                void withBusy('dsh-primary', async () => {
                  if (tools?.dshConfigured) {
                    if (demo) {
                      await openExternal(appConfig.tools.dsh.webUrl);
                      previewOnly('打开 DeepSeek Harness');
                      return;
                    }
                    await applyActiveRoute('dsh');
                    const result = tools?.dshDesktopInstalled
                      ? await launchToolNative('dsh')
                      : await startDshWebNative();
                    showToast(result.message, 'success');
                    return;
                  }
                  if (dshInstalled) {
                    const key = await ensureKey();
                    if (demo) {
                      markToolConfigured('dsh');
                      showToast('演示预览已模拟完成 DeepSeek Harness 连接', 'success');
                      return;
                    }
                    const result = await writeDshConfigNative(endpoint, key, appConfig.tools.dshDefaultModel);
                    markToolConfigured('dsh');
                    showToast(result.message, 'success');
                    await refreshTools();
                    return;
                  }
                  if (demo) {
                    await openExternal(appConfig.tools.dsh.desktopDownloadUrl);
                    previewOnly('安装 DeepSeek Harness');
                    return;
                  }
                  const result = await installToolNative('dsh');
                  showToast(result.message, 'success');
                  await refreshTools();
                })
              }
              onConfigure={() =>
                void withBusy('dsh-setup', async () => {
                  const key = await ensureKey();
                  if (demo) {
                    markToolConfigured('dsh');
                    showToast('演示预览已模拟完成 DeepSeek Harness 连接', 'success');
                    return;
                  }
                  const result = await writeDshConfigNative(endpoint, key, appConfig.tools.dshDefaultModel);
                  markToolConfigured('dsh');
                  showToast(result.message, 'success');
                  await refreshTools();
                })
              }
              onRestart={() =>
                void withBusy('dsh-restart', async () => {
                  if (demo) {
                    previewOnly('重启');
                    return;
                  }
                  await applyActiveRoute('dsh');
                  const result = tools?.dshDesktopInstalled
                    ? await restartToolNative('dsh')
                    : await startDshWebNative();
                  showToast(result.message, 'success');
                })
              }
              downloadUrl={appConfig.tools.dsh.desktopDownloadUrl}
            />
          </div>

          <div className="surface mt-4 flex items-center gap-3 px-4 py-3">
            <ClaudeBadge size={28} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-muted">Claude Code</div>
              <div className="text-[12px] text-muted">当前版本暂不可用。</div>
            </div>
            <StatusBadge status="slate" label="暂不可用" />
          </div>

          <details className="surface mt-4 px-4 py-3">
            <summary className="cursor-pointer text-[13px] font-medium text-ink">高级设置</summary>
            <p className="mt-2 text-[12px] leading-5 text-muted">
              这里可以切换工具使用的账户服务地址，并检查当前地址是否可用。日常使用保持默认即可。
            </p>
            <div className="mt-3">
              <ConnectionSettings
                routes={routes}
                activeRoute={activeRoute}
                demo={demo}
                onSelect={(route) => {
                  if (route.id === activeRouteId) return;
                  setActiveRoute(route.id);
                  showToast(`已切换至 ${route.name}，重新连接工具后生效`, 'success');
                }}
                onSaveUrl={(routeId, url) => {
                  if (!saveRouteUrl(routeId, url)) {
                    showToast('请填写以 http:// 或 https:// 开头的完整地址', 'error');
                    return;
                  }
                  showToast('连接地址已保存', 'success');
                }}
              />
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function ConnectionSettings({
  routes,
  activeRoute,
  demo,
  onSelect,
  onSaveUrl,
}: {
  routes: ServiceRoute[];
  activeRoute?: ServiceRoute;
  demo: boolean;
  onSelect: (route: ServiceRoute) => void;
  onSaveUrl: (routeId: string, url: string) => void;
}) {
  const [latency, setLatency] = useState<Record<string, RouteLatency>>({});
  const [probing, setProbing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  async function refreshLatency() {
    setProbing(true);
    try {
      const entries = await Promise.all(
        routes.map(async (route) => [route.id, await probeRouteLatency(route, demo)] as const),
      );
      setLatency(Object.fromEntries(entries));
    } finally {
      setProbing(false);
    }
  }

  useEffect(() => {
    setDrafts(Object.fromEntries(routes.map((route) => [route.id, route.url])));
  }, [routes]);

  return (
    <div className="space-y-3">
      <div className="text-[12px] text-muted">当前连接：{activeRoute?.name ?? '默认连接'}</div>
      <div className="flex flex-wrap gap-2">
        {routes.map((route) => {
          const active = route.id === activeRoute?.id;
          const probe = latency[route.id];
          const ms = probe?.latencyMs;
          return (
            <button
              key={route.id}
              type="button"
              onClick={() => onSelect(route)}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[12px] transition ${
                active ? 'border-accent bg-emerald-500/10 font-medium text-ink' : 'border-line bg-canvas text-muted hover:text-ink'
              }`}
            >
              <span>{route.name}</span>
              <span className="text-muted">{probing ? '检查中' : ms == null ? '未检查' : `${ms}ms`}</span>
            </button>
          );
        })}
        <button type="button" className="btn-secondary h-8" disabled={probing} onClick={() => void refreshLatency()}>
          <Activity size={14} />
          {probing ? '检查中' : '检查可用性'}
        </button>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {routes.map((route) => (
          <label key={route.id} className="block text-[12px] text-muted">
            {route.name}地址
            <div className="mt-1.5 flex gap-2">
              <input
                className="input"
                value={drafts[route.id] ?? route.url}
                onChange={(event) => setDrafts((current) => ({ ...current, [route.id]: event.target.value }))}
              />
              <button
                type="button"
                className="btn-secondary shrink-0"
                onClick={() => onSaveUrl(route.id, drafts[route.id] ?? route.url)}
              >
                保存
              </button>
            </div>
            <div className="mt-1 text-[11px] text-muted">{route.description}</div>
          </label>
        ))}
      </div>
    </div>
  );
}

function ToolCard({
  icon,
  title,
  desc,
  status,
  statusLabel,
  meta,
  primaryLabel,
  busy,
  primary = false,
  onPrimary,
  onConfigure,
  onRestart,
  onManage,
  onRedetect,
  detecting = false,
  downloadUrl,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  status: 'green' | 'yellow' | 'slate';
  statusLabel: string;
  meta: string;
  primaryLabel: string;
  busy: boolean;
  primary?: boolean;
  onPrimary: () => void;
  onConfigure: () => void;
  onRestart: () => void;
  onManage?: () => void;
  onRedetect?: () => void;
  detecting?: boolean;
  downloadUrl: string;
}) {
  return (
    <article className={`surface p-4 ${status === 'slate' ? 'opacity-75' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-canvas">{icon}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
            <StatusBadge status={status} label={statusLabel} />
          </div>
          <p className="mt-1 text-[13px] leading-5 text-muted">{desc}</p>
        </div>
      </div>
      <div className="mt-3 text-[12px] text-muted">{meta}</div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className={primary ? 'btn-primary' : 'btn-secondary'} disabled={busy} onClick={onPrimary}>
          {primaryLabel}
        </button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={onManage ?? onConfigure}>
          <Settings2 size={14} />
          {onManage ? '管理' : '连接管理'}
        </button>
        {onRedetect ? (
          <button type="button" className="btn-secondary" disabled={busy || detecting} onClick={onRedetect}>
            <RefreshCw size={14} className={detecting ? 'animate-spin' : ''} />
            {detecting ? '检测中…' : '重新检测'}
          </button>
        ) : null}
        <button type="button" className="btn-secondary" disabled={busy} onClick={onRestart}>
          <RefreshCw size={14} />
          重启
        </button>
        <button
          type="button"
          className="ml-auto inline-flex items-center gap-1 text-[12px] text-muted hover:text-ink"
          onClick={() => void openExternal(downloadUrl)}
        >
          <Download size={13} />
          官方下载
        </button>
      </div>
    </article>
  );
}
