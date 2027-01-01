import { useState, type ReactNode } from 'react';
import { Download, RefreshCw, Settings2 } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { ClaudeBadge, CodexBadge, DshBadge } from '../components/ToolIcons';
import { useApp } from '../context/AppContext';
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
  const { tools, apiKey, serverUrl, session, showToast, refreshTools, markToolConfigured, syncKey } = useApp();
  const [busy, setBusy] = useState<string | null>(null);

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

  return (
    <div>
      <PageHeader
        title="工具中心"
        subtitle="安装官方工具，写入 QingBox 配置，并打开或重启。"
        action={
          <button type="button" className="btn-secondary" onClick={() => void refreshTools()}>
            <RefreshCw size={14} />
            重新检测
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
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
                const result = await writeCodexConfigNative(serverUrl, key, appConfig.tools.defaultModel);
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
              const result = await writeCodexConfigNative(serverUrl, key, appConfig.tools.defaultModel);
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
                const result = await writeDshConfigNative(serverUrl, key, appConfig.tools.dshDefaultModel);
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
              const result = await writeDshConfigNative(serverUrl, key, appConfig.tools.dshDefaultModel);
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
