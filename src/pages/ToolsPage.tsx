import { useEffect, useState, type ReactNode } from 'react';
import { Activity, Download, RefreshCw, Settings2 } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { ClaudeBadge, CodexBadge, DshBadge } from '../components/ToolIcons';
import { useApp } from '../context/AppContext';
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
  } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const activeRoute = routes.find((route) => route.id === activeRouteId) ?? routes[0];
  const endpoint = activeRoute?.url || serverUrl;

  async function withBusy(key: string, task: () => Promise<void>) {
    setBusy(key);
    try {
      await task();
    } catch (error) {
      showToast(error instanceof Error ? error.message : '操作失败', 'error');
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
  const codexInstalled = Boolean(tools?.codexCliInstalled || tools?.codexDesktopInstalled);
  const dshInstalled = Boolean(tools?.dshInstalled || tools?.dshDesktopInstalled);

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
        title="工具中心"
        subtitle="选择服务线路，安装官方工具，写入 QingBox 配置，并打开或重启。"
        action={
          <button type="button" className="btn-secondary" onClick={() => void refreshTools()}>
            <RefreshCw size={14} />
            重新检测
          </button>
        }
      />

      <RouteSwitcher
        routes={routes}
        activeRoute={activeRoute}
        demo={demo}
        onSelect={(route) => {
          if (route.id === activeRouteId) return;
          setActiveRoute(route.id);
          showToast(`已切换至 ${route.name}，重新写入配置即可生效`, 'success');
        }}
        onSaveUrl={(routeId, url) => {
          saveRouteUrl(routeId, url);
          showToast('线路地址已保存', 'success');
        }}
      />

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ToolCard
          icon={<CodexBadge />}
          title="Codex"
          desc="官方 CLI 与桌面版，接入后自动备份并写入本机配置。"
          status={tools?.codexConfigured ? 'green' : codexInstalled ? 'yellow' : 'slate'}
          statusLabel={tools?.codexConfigured ? '已接入' : codexInstalled ? '已安装' : '未安装'}
          meta={`${tools?.codexCliInstalled ? tools.codexCliVersion || 'CLI 已安装' : 'CLI 未检测到'} · ${
            tools?.codexDesktopInstalled ? '桌面版已安装' : '桌面版未检测到'
          }`}
          primaryLabel={tools?.codexConfigured ? '打开 Codex' : codexInstalled ? '一键接入' : '一键安装'}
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
                  showToast('演示预览已模拟完成 Codex 接入', 'success');
                  return;
                }
                const result = await writeCodexConfigNative(endpoint, key, appConfig.tools.defaultModel);
                markToolConfigured('codex');
                showToast(result.message, 'success');
                await refreshTools();
                return;
              }
              if (demo) {
                await openExternal(appConfig.tools.codex.desktopDownloadUrl);
                previewOnly('一键安装');
                return;
              }
              const result = await installToolNative('codex-cli');
              showToast(result.message, 'success');
              await refreshTools();
            })
          }
          onConfigure={() =>
            void withBusy('codex-setup', async () => {
              const key = await ensureKey();
              if (demo) {
                markToolConfigured('codex');
                showToast('演示预览已模拟完成 Codex 接入', 'success');
                return;
              }
              const result = await writeCodexConfigNative(endpoint, key, appConfig.tools.defaultModel);
              markToolConfigured('codex');
              showToast(result.message, 'success');
              await refreshTools();
            })
          }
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
          icon={<DshBadge />}
          title="DeepSeek Harness"
          desc="官方 Harness 工具，支持桌面版、Web 界面与自动备份配置。"
          status={tools?.dshConfigured ? 'green' : dshInstalled ? 'yellow' : 'slate'}
          statusLabel={tools?.dshConfigured ? '已接入' : dshInstalled ? '已安装' : '未安装'}
          meta={`${tools?.nodeInstalled ? tools.nodeVersion || 'Node.js 已安装' : 'Node.js 未检测到'} · ${
            dshInstalled ? 'Harness 已安装' : 'Harness 未检测到'
          }`}
          primaryLabel={tools?.dshConfigured ? '打开 DeepSeek Harness' : dshInstalled ? '一键接入' : '一键安装'}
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
                  showToast('演示预览已模拟完成 DeepSeek Harness 配置写入', 'success');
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
                previewOnly('一键安装');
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
                showToast('演示预览已模拟完成 DeepSeek Harness 配置写入', 'success');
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

      <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-sidebar px-4 py-3">
        <ClaudeBadge size={36} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium text-ink">Claude Code</div>
          <div className="text-[12px] text-muted">后续版本将提供官方安装指引与一键接入。</div>
        </div>
        <StatusBadge status="slate" label="即将支持" />
      </div>
    </div>
  );
}

function RouteSwitcher({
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
  const [editing, setEditing] = useState(false);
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
    void refreshLatency();
    // Probe once when the tool center opens, and again after route URLs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, routes.map((route) => `${route.id}:${route.url}`).join('|')]);

  return (
    <section className="rounded-2xl border border-line bg-card px-4 py-3 shadow-card">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[148px]">
          <div className="text-[12px] text-muted">当前接入线路</div>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[12px] font-medium text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            {activeRoute?.name ?? '线路 1'}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {routes.map((route) => {
            const active = route.id === activeRoute?.id;
            const probe = latency[route.id];
            const ms = probe?.latencyMs;
            const tone = !probe ? 'bg-faint' : !probe.ok || ms == null ? 'bg-rose-500' : ms >= 80 ? 'bg-amber-500' : 'bg-emerald-500';
            return (
              <button
                key={route.id}
                type="button"
                onClick={() => onSelect(route)}
                className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[12px] transition ${
                  active ? 'border-accent bg-emerald-500/10 font-medium text-ink' : 'border-line bg-canvas text-muted hover:bg-hover hover:text-ink'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${tone}`} />
                <span>{route.name}</span>
                <span className="text-muted">
                  {route.label} · {probing ? '测速中' : ms == null ? '--' : `${ms}ms`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="btn-ghost" onClick={() => {
            setDrafts(Object.fromEntries(routes.map((route) => [route.id, route.url])));
            setEditing((open) => !open);
          }}>
            编辑地址
          </button>
          <button type="button" className="btn-secondary h-8" disabled={probing} onClick={() => void refreshLatency()}>
            <Activity size={14} />
            {probing ? '测速中' : '测速'}
          </button>
        </div>
      </div>

      {editing ? (
        <div className="mt-3 grid gap-2 border-t border-line pt-3 md:grid-cols-2">
          {routes.map((route) => (
            <label key={route.id} className="block text-[12px] text-muted">
              {route.name} · {route.label}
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
              <div className="mt-1 text-[11px] text-faint">{route.description}</div>
            </label>
          ))}
        </div>
      ) : null}
    </section>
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
  onPrimary,
  onConfigure,
  onRestart,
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
  onPrimary: () => void;
  onConfigure: () => void;
  onRestart: () => void;
  downloadUrl: string;
}) {
  return (
    <article className="card flex flex-col p-5">
      <div className="flex items-start gap-3">
        {icon}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
            <StatusBadge status={status} label={statusLabel} />
          </div>
          <p className="mt-1 text-[13px] leading-5 text-muted">{desc}</p>
        </div>
      </div>
      <div className="mt-4 text-[12px] text-faint">{meta}</div>
      <div className="mt-5 flex items-center gap-2">
        <button type="button" className="btn-primary" disabled={busy} onClick={onPrimary}>
          {primaryLabel}
        </button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={onConfigure}>
          <Settings2 size={14} />
          配置
        </button>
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
