import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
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

function toolStatus(connected: boolean, installed: boolean): { label: string; tone: string } {
  if (connected) return { label: '可用', tone: 'bg-emerald-500' };
  if (installed) return { label: '已安装未连接', tone: 'bg-amber-500' };
  return { label: '暂不可用', tone: 'bg-faint' };
}

export function DashboardPage() {
  const { user, todayUsage, tools, session, logs, setPage, showToast, authIssue, reconnectAccount, refreshAccount } = useApp();
  const readiness = resolveReadiness(tools);
  const demo = session?.mode === 'demo' || !isTauriRuntime();
  const displayName = user?.displayName || user?.username || '朋友';
  const hasUsage = logs.length > 0 || todayUsage > 0;
  const needsReconnect = Boolean(authIssue);
  const statusLabel = needsReconnect ? '需要重新连接账户' : readiness.connected ? '可用' : '尚未连接工具';
  const statusTone = needsReconnect ? 'warn' : readiness.connected ? 'ok' : 'warn';
  const primaryLabel = needsReconnect ? '重新连接' : readiness.primaryLabel;
  const subtitle = needsReconnect
    ? `${greetingPrefix()}，${displayName}。请先重新连接账户，再继续使用。`
    : readiness.connected
      ? `${greetingPrefix()}，${displayName}。工具已可用，可以直接打开。`
      : `${greetingPrefix()}，${displayName}。先连接工具，再开始使用。`;

  const weekUsage = useMemo<DayUsage[]>(() => buildWeekUsage(logs, todayUsage), [logs, todayUsage]);
  const weekTotal = weekTotalUsd(weekUsage);
  const codex = toolStatus(Boolean(tools?.codexConfigured), Boolean(tools?.codexCliInstalled || tools?.codexDesktopInstalled));
  const dsh = toolStatus(Boolean(tools?.dshConfigured), Boolean(tools?.dshInstalled || tools?.dshDesktopInstalled));

  async function runPrimaryAction() {
    if (needsReconnect) {
      reconnectAccount();
      return;
    }
    if (!readiness.connected || readiness.primaryTool === 'tools') {
      setPage('tools');
      return;
    }
    if (demo) {
      showToast(`演示预览无法打开 ${readiness.primaryTool === 'codex' ? 'Codex' : 'DeepSeek Harness'}，请在桌面端使用。`, 'info');
      return;
    }
    try {
      const result =
        readiness.primaryTool === 'codex'
          ? await launchToolNative('codex')
          : tools?.dshDesktopInstalled
            ? await launchToolNative('dsh')
            : await startDshWebNative();
      showToast(result.message, 'success');
    } catch (error) {
      showToast(toFriendlyError(error, '打开工具失败，请稍后重试。').message, 'error');
    }
  }

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div className="min-w-0">
          <div className="text-[12px] text-muted">工作台</div>
          <h1 className="mt-1 text-[22px] font-semibold tracking-tight text-ink">{primaryLabel}</h1>
          <p className="mt-1.5 text-[13px] leading-6 text-muted">{subtitle}</p>
          <div className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink">
            <span className={`h-1.5 w-1.5 rounded-full ${statusTone === 'ok' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {statusLabel}
          </div>
        </div>
        <button type="button" className="btn-primary h-10 px-4" onClick={() => void runPrimaryAction()}>
          {primaryLabel}
          <ArrowRight size={15} />
        </button>
      </div>

      {authIssue ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-y border-amber-500/25 bg-amber-500/10 px-0 py-3">
          <p className="text-[13px] text-ink">{authIssue}</p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary h-8" onClick={() => void refreshAccount()}>
              重试
            </button>
            <button type="button" className="btn-secondary h-8" onClick={reconnectAccount}>
              重新连接
            </button>
          </div>
        </div>
      ) : null}

      <section className="border-t border-line py-5">
        <div className="flex flex-wrap items-end gap-8">
          <div>
            <div className="text-[12px] text-muted">余额</div>
            <div className="tabular mt-1 text-[28px] font-semibold tracking-tight text-ink">
              {user ? formatQuota(user.quota) : '--'}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-muted">今日用量</div>
            <div className="tabular mt-1 text-[20px] font-semibold tracking-tight text-ink">{formatQuota(todayUsage)}</div>
          </div>
          <button type="button" className="btn-ghost ml-auto" onClick={() => setPage('account')}>
            账户与充值
          </button>
        </div>
      </section>

      {hasUsage ? (
        <section className="border-t border-line py-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-medium text-ink">近 7 天用量</h2>
            <div className="tabular text-[13px] font-medium text-ink">{formatUsd(weekTotal)}</div>
          </div>
          <UsageBars days={weekUsage} />
        </section>
      ) : (
        <section className="border-t border-line py-5">
          <h2 className="text-[13px] font-medium text-ink">近 7 天用量</h2>
          <p className="mt-2 text-[13px] text-muted">还没有用量记录。完成第一次调用后，这里会显示每日消耗。</p>
        </section>
      )}

      <section className="border-t border-line py-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[13px] font-medium text-ink">工具状态</h2>
          <button type="button" className="btn-ghost" onClick={() => setPage('tools')}>
            管理工具
          </button>
        </div>
        <div className="divide-y divide-line">
          <ToolStatusRow title="Codex" status={codex} />
          <ToolStatusRow title="DeepSeek Harness" status={dsh} />
        </div>
      </section>
    </div>
  );
}

function ToolStatusRow({ title, status }: { title: string; status: { label: string; tone: string } }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="text-[13px] text-ink">{title}</div>
      <div className="inline-flex items-center gap-1.5 text-[12px] text-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${status.tone}`} />
        {status.label}
      </div>
    </div>
  );
}

function UsageBars({ days }: { days: DayUsage[] }) {
  const max = Math.max(...days.map((day) => day.amountUsd), 0.01);
  return (
    <div className="flex h-[88px] items-end gap-2">
      {days.map((day) => {
        const height = Math.max(6, Math.round((day.amountUsd / max) * 68));
        return (
          <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center justify-end">
            <div
              className={`w-full max-w-[22px] rounded-t-sm ${day.isToday ? 'bg-accent' : 'bg-slate-300 dark:bg-white/20'}`}
              style={{ height }}
              title={`${day.label}`}
            />
            <div className={`mt-2 text-[11px] ${day.isToday ? 'font-medium text-accent' : 'text-muted'}`}>
              {day.isToday ? '今天' : day.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}
