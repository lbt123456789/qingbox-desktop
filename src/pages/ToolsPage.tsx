import { useState } from 'react';
import { appConfig } from '../config/appConfig';
import { StatusBadge } from '../components/StatusBadge';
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

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">工具中心</h1>
          <p className="mt-1 text-sm text-slate-500">安装官方工具，写入 QingBox 配置，并一键打开或重启。</p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => void refreshTools()}>
          重新检测
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <article className="card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">Codex（CLI + 桌面版）</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                官方编程与日常助手工具。接入后会写入本机 Codex 配置，并自动备份原文件。
              </p>
            </div>
            <StatusBadge
              status={tools?.codexConfigured ? 'green' : tools?.codexCliInstalled || tools?.codexDesktopInstalled ? 'yellow' : 'slate'}
              label={tools?.codexConfigured ? '已接入' : tools?.codexCliInstalled || tools?.codexDesktopInstalled ? '已安装' : '未安装'}
            />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <Info label="CLI" value={tools?.codexCliInstalled ? tools.codexCliVersion || '已安装' : '未检测到'} />
            <Info label="桌面版" value={tools?.codexDesktopInstalled ? '已安装' : '未检测到'} />
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              disabled={busy !== null}
              onClick={() =>
                void withBusy('codex-install', async () => {
                  if (!isTauriRuntime() || session?.mode === 'demo') {
                    await openExternal(appConfig.tools.codex.desktopDownloadUrl);
                    previewOnly('一键安装');
                    return;
                  }
                  const result = await installToolNative('codex-cli');
                  showToast(result.message, 'success');
                  await refreshTools();
                })
              }
            >
              一键安装 / 前往官方下载
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy !== null}
              onClick={() =>
                void withBusy('codex-setup', async () => {
                  const key = await ensureKey();
                  if (!isTauriRuntime() || session?.mode === 'demo') {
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
            >
              一键接入 QingBox
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy !== null}
              onClick={() =>
                void withBusy('codex-restart', async () => {
                  if (!isTauriRuntime() || session?.mode === 'demo') {
                    previewOnly('一键重启软件');
                    return;
                  }
                  const result = await restartToolNative('codex');
                  showToast(result.message, 'success');
                })
              }
            >
              一键重启软件
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy !== null}
              onClick={() =>
                void withBusy('codex-open', async () => {
                  if (!isTauriRuntime() || session?.mode === 'demo') {
                    previewOnly('打开工具');
                    return;
                  }
                  const result = await launchToolNative('codex');
                  showToast(result.message, 'success');
                })
              }
            >
              打开工具
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => void openExternal(appConfig.tools.codex.desktopDownloadUrl)}
            >
              官方下载页
            </button>
          </div>
        </article>

        <article className="card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">DeepSeek Harness</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                官方 Harness 工具。支持桌面版下载、Web 界面启动，以及自动备份后的配置写入。
              </p>
            </div>
            <StatusBadge
              status={tools?.dshConfigured ? 'green' : tools?.dshInstalled || tools?.dshDesktopInstalled ? 'yellow' : 'slate'}
              label={tools?.dshConfigured ? '已接入' : tools?.dshInstalled || tools?.dshDesktopInstalled ? '已安装' : '未安装'}
            />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <Info label="Node.js" value={tools?.nodeInstalled ? tools.nodeVersion || '已安装' : '未检测到'} />
            <Info label="Harness" value={tools?.dshInstalled || tools?.dshDesktopInstalled ? '已安装' : '未检测到'} />
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              disabled={busy !== null}
              onClick={() =>
                void withBusy('dsh-install', async () => {
                  if (!isTauriRuntime() || session?.mode === 'demo') {
                    await openExternal(appConfig.tools.dsh.desktopDownloadUrl);
                    previewOnly('一键安装');
                    return;
                  }
                  const result = await installToolNative('dsh');
                  showToast(result.message, 'success');
                  await refreshTools();
                })
              }
            >
              一键安装 / 官方桌面版下载
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy !== null}
              onClick={() =>
                void withBusy('dsh-web', async () => {
                  if (!isTauriRuntime() || session?.mode === 'demo') {
                    await openExternal(appConfig.tools.dsh.webUrl);
                    previewOnly('启动 Web 界面');
                    return;
                  }
                  const result = await startDshWebNative();
                  showToast(result.message, 'success');
                })
              }
            >
              启动 Web 界面
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy !== null}
              onClick={() =>
                void withBusy('dsh-setup', async () => {
                  const key = await ensureKey();
                  if (!isTauriRuntime() || session?.mode === 'demo') {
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
            >
              一键写入配置（自动备份）
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy !== null}
              onClick={() =>
                void withBusy('dsh-open', async () => {
                  if (!isTauriRuntime() || session?.mode === 'demo') {
                    previewOnly('一键重启 / 打开');
                    return;
                  }
                  const result = tools?.dshDesktopInstalled
                    ? await restartToolNative('dsh')
                    : await launchToolNative('dsh');
                  showToast(result.message, 'success');
                })
              }
            >
              一键重启 / 打开
            </button>
          </div>
        </article>
      </div>

      <article className="card opacity-90">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Claude Code（即将支持）</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              后续版本将提供官方安装指引与一键接入。当前版本先保证 Codex 与 DeepSeek Harness 的稳定体验。
            </p>
          </div>
          <StatusBadge status="slate" label="即将支持" />
        </div>
        <button type="button" className="btn-secondary mt-5" disabled>
          即将支持
        </button>
      </article>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="mt-1 font-medium text-slate-700">{value}</div>
    </div>
  );
}
