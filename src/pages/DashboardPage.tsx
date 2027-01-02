import { useMemo, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { CodexBadge, DshBadge } from '../components/ToolIcons';
import { accountSourceLabel } from '../components/CodexManagerModal';
import { useApp } from '../context/AppContext';
import { toFriendlyError } from '../lib/errors';
import { formatQuota, formatUsd } from '../lib/format';
import { resolveReadiness } from '../lib/readiness';
import { isTauriRuntime, launchToolNative, startDshWebNative } from '../lib/tauri';
import { buildWeekUsage, weekTotalUsd, type DayUsage } from '../lib/usage';

function greetingPrefix(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 13) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

type ToolTone = 'green' | 'yellow' | 'slate';

function toolStatus(connected: boolean, installed: boolean): { label: string; tone: ToolTone } {
  if (connected) return { label: '可用', tone: 'green' };
  if (installed) return { label: '已安装未连接', tone: 'yellow' };
  return { label: '暂不可用', tone: 'slate' };
}

export function DashboardPage() {
  const { user, todayUsage, tools, session, logs, setPage, showToast, authIssue, reconnectAccount, refreshAccount, openCodexManager } = useApp();
  const readiness = resolveReadiness(tools);
  const demo = session?.mode === 'demo' || !isTauriRuntime();
  const displayName = user?.displayName || user?.username || '朋友';
  const hasUsage = logs.length > 0 || todayUsage > 0;
  const needsReconnect = Boolean(authIssue);
  const weekUsage = useMemo<DayUsage[]>(() => buildWeekUsage(logs, todayUsage), [logs, todayUsage]);
  const weekTotal = weekTotalUsd(weekUsage);
  const codexInstalled = Boolean(tools?.codexCliInstalled);
  const dshInstalled = Boolean(tools?.dshInstalled || tools?.dshDesktopInstalled);
  const codex = needsReconnect
    ? { label: '需重新连接', tone: 'yellow' as const }
    : toolStatus(Boolean(tools?.codexConfigured), codexInstalled);
  const dsh = needsReconnect
    ? { label: '需重新连接', tone: 'yellow' as const }
    : toolStatus(Boolean(tools?.dshConfigured), dshInstalled);

  const heroTitle = needsReconnect
    ? '需要重新连接账户'
    : readiness.primaryTool === 'codex'
      ? 'Codex 已就绪'
      : readiness.primaryTool === 'dsh'
        ? 'DeepSeek Harness 已就绪'
        : '连接你的 AI 工具';
  const heroStatus = needsReconnect ? '需重新连接' : readiness.connected ? '可用' : '尚未连接';
  const heroTone: ToolTone = needsReconnect || !readiness.connected ? 'yellow' : 'green';
  const primaryLabel = needsReconnect ? '重新连接' : readiness.primaryLabel;
  const subtitle = needsReconnect
    ? `${greetingPrefix()}，${displayName}。请先重新连接账户，再继续使用。`
    : readiness.connected
      ? `${greetingPrefix()}，${displayName}。工具已可用，可以直接打开。`
      : `${greetingPrefix()}，${displayName}。先连接工具，再开始使用。`;

  async function launchReadyTool(tool: 'codex' | 'dsh') {
    if (demo) {
      showToast(`演示预览无法打开 ${tool === 'codex' ? 'Codex' : 'DeepSeek Harness'}，请在桌面端使用。`, 'info');
      return;
    }
    try {
      const result =
        tool === 'codex'
          ? await launchToolNative('codex')
          : tools?.dshDesktopInstalled
            ? await launchToolNative('dsh')
            : await startDshWebNative();
      showToast(result.message, 'success');
    } catch (error) {
      showToast(toFriendlyError(error, '打开工具失败，请稍后重试。').message, 'error');
    }
  }

  async function runPrimaryAction() {
    if (needsReconnect) {
      reconnectAccount();
      return;
    }
    if (!readiness.connected || readiness.primaryTool === 'tools') {
      setPage('tools');
      return;
    }
    await launchReadyTool(readiness.primaryTool);
  }

  async function runToolAction(tool: 'codex' | 'dsh', connected: boolean) {
    if (needsReconnect) {
      reconnectAccount();
      return;
    }
    if (!connected) {
      setPage('tools');
      return;
    }
    await launchReadyTool(tool);
  }

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5">
      <section className="surface flex flex-wrap items-center gap-4 px-6 py-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-canvas">
          {readiness.primaryTool === 'dsh' ? <DshBadge size={40} /> : <CodexBadge size={40} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] font-semibold tracking-tight text-ink">{heroTitle}</h1>
            <StatusBadge status={heroTone} label={heroStatus} />
          </div>
          <p className="mt-1.5 text-[13px] leading-6 text-muted">{subtitle}</p>
        </div>
        <button type="button" className="btn-primary h-10 px-4" onClick={() => void runPrimaryAction()}>
          {primaryLabel}
          <ArrowRight size={15} />
        </button>
      </section>

      {authIssue ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3">
          <p className="text-[13px] text-ink">{authIssue}</p>
          <button type="button" className="btn-secondary h-8" onClick={() => void refreshAccount()}>
            重试
          </button>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,0.62fr)]">
        <section className="surface flex flex-col px-6 py-5">
          <div className="text-[12px] font-medium text-muted">账户余额</div>
          <div className="tabular mt-2 text-[32px] font-semibold tracking-tight text-ink">
            {user ? formatQuota(user.quota) : '--'}
          </div>
          <div className="mt-4 border-t border-line pt-4">
            <div className="text-[12px] text-muted">今日用量</div>
            <div className="tabular mt-1 text-[18px] font-semibold tracking-tight text-ink">{formatQuota(todayUsage)}</div>
          </div>
          <button
            type="button"
            className="mt-auto inline-flex items-center gap-1 pt-5 text-[13px] font-medium text-accent hover:text-emerald-700 dark:hover:text-emerald-300"
            onClick={() => setPage('account')}
          >
            充值 / 查看明细
            <ArrowRight size={14} />
          </button>
        </section>

        <section className="surface px-6 py-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-medium text-ink">近 7 天用量</h2>
            {hasUsage ? <div className="tabular text-[13px] font-medium text-ink">{formatUsd(weekTotal)}</div> : null}
          </div>
          {hasUsage ? (
            <UsageBars days={weekUsage} />
          ) : (
            <div className="flex h-[148px] items-center rounded-xl bg-canvas px-4">
              <p className="text-[13px] leading-6 text-muted">还没有用量记录。完成第一次调用后，这里会显示每日消耗。</p>
            </div>
          )}
        </section>
      </div>

      <section className="grid gap-5 md:grid-cols-2">
        <ToolTile
          icon={<CodexBadge size={36} />}
          title="Codex"
          status={codex}
          detail={accountSourceLabel(tools?.codexAccountSource)}
          actionLabel={needsReconnect ? '重新连接' : codex.tone === 'green' ? '打开' : codex.tone === 'yellow' ? '去连接' : '去安装'}
          onAction={() => void runToolAction('codex', Boolean(tools?.codexConfigured))}
          secondaryLabel="管理"
          onSecondary={() => openCodexManager()}
        />
        <ToolTile
          icon={<DshBadge size={36} />}
          title="DeepSeek Harness"
          status={dsh}
          actionLabel={needsReconnect ? '重新连接' : dsh.tone === 'green' ? '打开' : dsh.tone === 'yellow' ? '去连接' : '去安装'}
          onAction={() => void runToolAction('dsh', Boolean(tools?.dshConfigured))}
        />
      </section>
    </div>
  );
}

function ToolTile({
  icon,
  title,
  status,
  detail,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  icon: ReactNode;
  title: string;
  status: { label: string; tone: ToolTone };
  detail?: string;
  actionLabel: string;
  onAction: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const muted = status.tone === 'slate';
  return (
    <div className={`surface flex items-center gap-3 px-4 py-3.5 ${muted ? 'opacity-70' : ''}`}>
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-canvas">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-medium text-ink">{title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <StatusBadge status={status.tone} label={status.label} />
          {detail ? <span className="text-[12px] text-muted">{detail}</span> : null}
        </div>
      </div>
      {secondaryLabel && onSecondary ? (
        <button type="button" className="btn-ghost shrink-0" onClick={onSecondary}>
          {secondaryLabel}
        </button>
      ) : null}
      <button type="button" className="btn-ghost shrink-0" onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  );
}

function UsageBars({ days }: { days: DayUsage[] }) {
  const max = Math.max(...days.map((day) => day.amountUsd), 0.01);
  return (
    <div className="relative h-[148px]">
      <div className="pointer-events-none absolute inset-x-0 top-1 bottom-7 flex flex-col justify-between">
        <div className="border-t border-line" />
        <div className="border-t border-line" />
        <div className="border-t border-line" />
      </div>
      <div className="relative flex h-full items-end gap-2.5">
        {days.map((day) => {
          const height = Math.max(8, Math.round((day.amountUsd / max) * 104));
          return (
            <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center justify-end">
              <div
                className={`w-full max-w-[28px] rounded-md ${
                  day.isToday ? 'bg-accent shadow-[0_6px_16px_rgba(5,150,105,0.22)]' : 'bg-emerald-500/30 dark:bg-emerald-400/25'
                }`}
                style={{ height }}
                title={`${day.label} ${formatUsd(day.amountUsd)}`}
              />
              <div className={`mt-2 text-[11px] ${day.isToday ? 'font-medium text-emerald-800 dark:text-emerald-300' : 'text-muted'}`}>
                {day.isToday ? '今天' : day.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
