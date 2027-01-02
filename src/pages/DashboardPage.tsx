import { useMemo, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { CodexBadge, DshBadge } from '../components/ToolIcons';
import { useApp } from '../context/AppContext';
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

export function DashboardPage() {
  const { user, todayUsage, tools, session, logs, setPage, showToast, authIssue, reconnectAccount, refreshAccount } = useApp();
  const readiness = resolveReadiness(tools);
  const demo = session?.mode === 'demo' || !isTauriRuntime();
  const displayName = user?.displayName || user?.username || '朋友';
  const hasUsage = logs.length > 0 || todayUsage > 0;
  const needsReconnect = Boolean(authIssue);
  const statusLabel = needsReconnect ? '需要重新连接账户' : readiness.statusLabel;
  const statusTone = needsReconnect ? 'warn' : readiness.statusTone;
  const primaryLabel = needsReconnect ? '重新连接' : readiness.primaryLabel;
  const subtitle = needsReconnect
    ? `${greetingPrefix()}，${displayName}。请先重新连接账户，再继续使用。`
    : readiness.connected
      ? `${greetingPrefix()}，${displayName}。工具已连接，可以直接打开使用。`
      : `${greetingPrefix()}，${displayName}。先连接工具，再开始使用。`;

  const weekUsage = useMemo<DayUsage[]>(() => buildWeekUsage(logs, todayUsage), [logs, todayUsage]);
  const weekTotal = weekTotalUsd(weekUsage);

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
      showToast(error instanceof Error ? error.message : '打开工具失败', 'error');
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">工作台</h1>
          <p className="mt-1 text-[13px] text-muted">{subtitle}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              statusTone === 'ok' ? 'bg-emerald-500' : statusTone === 'warn' ? 'bg-amber-500' : 'bg-faint'
            }`}
          />
          {statusLabel}
        </span>
      </div>

      {authIssue ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3">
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

      <section className="rounded-xl border border-line bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-[12px] text-muted">余额</div>
            <div className="tabular mt-1 text-[28px] font-semibold tracking-tight text-ink">
              {user ? formatQuota(user.quota) : '--'}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-muted">今日用量</div>
            <div className="tabular mt-1 text-[28px] font-semibold tracking-tight text-ink">{formatQuota(todayUsage)}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary h-10 px-4" onClick={() => void runPrimaryAction()}>
            {primaryLabel}
            <ArrowRight size={15} />
          </button>
          <button type="button" className="btn-secondary h-10" onClick={() => setPage('tools')}>
            管理工具
          </button>
          <button type="button" className="btn-secondary h-10" onClick={() => setPage('account')}>
            账户与用量
          </button>
        </div>
      </section>

      <section className="mt-4 rounded-xl border border-line bg-card p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[14px] font-medium text-ink">近 7 天用量</h2>
          {hasUsage ? <div className="tabular text-[13px] font-medium text-ink">{formatUsd(weekTotal)}</div> : null}
        </div>
        {hasUsage ? (
          <UsageBars days={weekUsage} />
        ) : (
          <div className="rounded-lg border border-dashed border-line bg-canvas px-4 py-8 text-center text-[13px] text-muted">
            还没有用量记录。完成第一次调用后，这里会显示每日消耗。
          </div>
        )}
      </section>

      <section className="mt-4 rounded-xl border border-line bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[14px] font-medium text-ink">工具连接</h2>
          <button type="button" className="btn-ghost" onClick={() => setPage('tools')}>
            查看全部
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <ToolStatusRow
            icon={<CodexBadge size={36} />}
            title="Codex"
            connected={Boolean(tools?.codexConfigured)}
            installed={Boolean(tools?.codexCliInstalled || tools?.codexDesktopInstalled)}
          />
          <ToolStatusRow
            icon={<DshBadge size={36} />}
            title="DeepSeek Harness"
            connected={Boolean(tools?.dshConfigured)}
            installed={Boolean(tools?.dshInstalled || tools?.dshDesktopInstalled)}
          />
        </div>
      </section>
    </div>
  );
}

function ToolStatusRow({
  icon,
  title,
  connected,
  installed,
}: {
  icon: ReactNode;
  title: string;
  connected: boolean;
  installed: boolean;
}) {
  const label = connected ? '已连接' : installed ? '已安装，待连接' : '未安装';
  const tone = connected ? 'bg-emerald-500' : installed ? 'bg-amber-500' : 'bg-faint';
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-canvas px-3 py-3">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-ink">{title}</div>
        <div className="mt-0.5 inline-flex items-center gap-1.5 text-[12px] text-muted">
          <span className={`h-1.5 w-1.5 rounded-full ${tone}`} />
          {label}
        </div>
      </div>
    </div>
  );
}

function UsageBars({ days }: { days: DayUsage[] }) {
  const max = Math.max(...days.map((day) => day.amountUsd), 0.01);
  return (
    <div className="flex h-[120px] items-end gap-2">
      {days.map((day) => {
        const height = Math.max(8, Math.round((day.amountUsd / max) * 96));
        return (
          <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center justify-end">
            <div
              className={`w-full max-w-[28px] rounded-t-md ${day.isToday ? 'bg-accent' : 'bg-slate-300 dark:bg-white/20'}`}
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
