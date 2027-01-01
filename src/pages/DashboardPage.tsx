import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Blocks,
  Check,
  ChevronRight,
  Copy,
  Stethoscope,
  Wrench,
  X,
} from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { DashboardBalanceCard } from '../components/DashboardBalanceCard';
import { CodexBadge, DshBadge } from '../components/ToolIcons';
import { useApp } from '../context/AppContext';
import { demoDailyUsageUsd } from '../lib/demo';
import { formatQuota, formatUsd, quotaFromUsd } from '../lib/format';
import { isTauriRuntime, launchToolNative, openExternal, startDshWebNative } from '../lib/tauri';
import { buildWeekUsage, lastSevenDays, weekTotalUsd, type DayUsage } from '../lib/usage';

function greetingPrefix(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 13) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function toolVersion(raw: string | null | undefined, fallback: string): string {
  const match = raw?.match(/(\d+\.\d+(?:\.\d+)?)/);
  return match ? `CLI ${match[1]}` : fallback;
}

export function DashboardPage() {
  const {
    user,
    todayUsage,
    tools,
    session,
    logs,
    setPage,
    announcementVisible,
    hideAnnouncement,
    showToast,
    backendOnline,
  } = useApp();

  const connectedCount = [tools?.codexConfigured, tools?.dshConfigured].filter(Boolean).length;
  const loggedIn = Boolean(session);
  const toolsReady = Boolean(tools?.codexConfigured || tools?.dshConfigured);
  const displayName = user?.displayName || user?.username || '朋友';
  const demo = session?.mode === 'demo' || !isTauriRuntime();
  const statusLabel = session?.mode === 'demo' ? '演示预览' : backendOnline ? '服务正常' : '服务未连接';
  const statusTone = session?.mode === 'demo' ? 'warn' : backendOnline ? 'ok' : 'muted';

  const weekUsage = useMemo<DayUsage[]>(() => {
    if (session?.mode === 'demo') {
      return lastSevenDays().map((date, index) => {
        const amountUsd = demoDailyUsageUsd[index] ?? 0;
        return {
          key: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
          label: `${date.getMonth() + 1}/${date.getDate()}`,
          quota: quotaFromUsd(amountUsd),
          amountUsd,
          isToday: index === 6,
        };
      });
    }
    return buildWeekUsage(logs, todayUsage);
  }, [logs, session?.mode, todayUsage]);

  const weekTotal = weekTotalUsd(weekUsage);
  const steps = [
    { title: '登录 QingBox 账号', done: loggedIn, page: 'dashboard' as const },
    { title: '安装并接入工具', done: toolsReady, page: 'tools' as const },
    { title: '发出第一条 AI 指令', done: false, page: 'diagnostics' as const },
  ];
  const doneCount = steps.filter((step) => step.done).length;

  const primaryTool = tools?.codexConfigured
    ? { id: 'codex' as const, label: '立即打开 Codex' }
    : tools?.dshConfigured
      ? { id: 'dsh' as const, label: '立即打开 DeepSeek Harness' }
      : { id: 'tools' as const, label: '前往工具中心' };

  async function openPrimaryTool() {
    if (primaryTool.id === 'tools') {
      setPage('tools');
      return;
    }
    if (demo) {
      showToast(`演示预览无法打开 ${primaryTool.id === 'codex' ? 'Codex' : 'DeepSeek Harness'}，请在桌面端使用。`, 'info');
      return;
    }
    try {
      const result =
        primaryTool.id === 'codex'
          ? await launchToolNative('codex')
          : tools?.dshDesktopInstalled
            ? await launchToolNative('dsh')
            : await startDshWebNative();
      showToast(result.message, 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '打开工具失败', 'error');
    }
  }

  async function openTool(tool: 'codex' | 'dsh', configured: boolean) {
    if (!configured) {
      setPage('tools');
      return;
    }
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
      showToast(error instanceof Error ? error.message : '打开工具失败', 'error');
    }
  }

  async function copyStarterPrompt() {
    const text = '请用简洁的中文，帮我整理今天最需要完成的三件事，并给出可执行的下一步。';
    try {
      await navigator.clipboard.writeText(text);
      showToast('新手指令已复制', 'success');
    } catch {
      showToast('复制失败，请前往诊断与帮助查看指令模板', 'error');
    }
    setPage('diagnostics');
  }

  return (
    <div>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-ink">工作台</h1>
          <p className="mt-1 text-[13px] text-muted">查看余额、打开已接入工具，并掌握最近用量。</p>
        </div>
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <section className="relative overflow-hidden rounded-2xl border border-line bg-card p-6 shadow-card">
          <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.20),rgba(100,116,139,0.10)_46%,transparent_72%)] dark:bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.22),rgba(148,163,184,0.08)_48%,transparent_72%)]" />
          <div className="relative flex h-full min-h-[292px] flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[12px] font-medium text-accent">QingBox 工作台</div>
                <h2 className="mt-2 text-[26px] font-semibold tracking-tight text-ink">
                  {greetingPrefix()}，{displayName}
                </h2>
                <p className="mt-2 max-w-md text-[13px] leading-6 text-muted">
                  {connectedCount > 0
                    ? `已接入 ${connectedCount} 款官方工具，随时开始高效工作。`
                    : '完成工具接入后，即可从这里快速开始工作。'}
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ${
                  statusTone === 'ok'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : statusTone === 'warn'
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'bg-pill text-muted'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    statusTone === 'ok' ? 'bg-emerald-500' : statusTone === 'warn' ? 'bg-amber-500' : 'bg-faint'
                  }`}
                />
                {statusLabel}
              </span>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-2.5">
              <HeroStat label="当前余额" value={user ? formatQuota(user.quota) : '--'} />
              <HeroStat label="今日消耗" value={formatQuota(todayUsage)} />
              <HeroStat label="已接入工具" value={`${connectedCount} / 2`} />
            </div>

            <div className="mt-auto flex flex-wrap items-center gap-2 pt-6">
              <button type="button" className="btn-primary h-10 rounded-xl px-4" onClick={() => void openPrimaryTool()}>
                {primaryTool.label}
                <ArrowRight size={15} />
              </button>
              <button type="button" className="btn-secondary h-10 rounded-xl" onClick={() => setPage('plugins')}>
                <Blocks size={14} />
                能力插件
              </button>
              <button type="button" className="btn-secondary h-10 rounded-xl" onClick={() => setPage('tools')}>
                <Wrench size={14} />
                工具中心
              </button>
              <button type="button" className="btn-secondary h-10 rounded-xl" onClick={() => setPage('diagnostics')}>
                <Stethoscope size={14} />
                一键体检
              </button>
            </div>
          </div>
        </section>

        <DashboardBalanceCard
          balanceLabel={user ? formatQuota(user.quota) : '--'}
          todaySpendLabel={formatQuota(todayUsage)}
          onRecharge={() => setPage('account')}
        />
      </div>

      <div className="mt-4 grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.38fr)_minmax(260px,1fr)]">
        <section className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[14px] font-medium text-ink">我的工具</h2>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-muted transition hover:text-ink"
              onClick={() => setPage('tools')}
            >
              管理全部
              <ArrowRight size={13} />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ToolLaunchCard
              icon={<CodexBadge size={44} />}
              title="Codex"
              version={toolVersion(tools?.codexCliVersion, tools?.codexCliInstalled ? 'CLI 已安装' : '官方 CLI 与桌面版')}
              configured={Boolean(tools?.codexConfigured)}
              installed={Boolean(tools?.codexCliInstalled || tools?.codexDesktopInstalled)}
              onAction={() =>
                void openTool('codex', Boolean(tools?.codexConfigured))
              }
            />
            <ToolLaunchCard
              icon={<DshBadge size={44} />}
              title="DeepSeek Harness"
              version={tools?.dshInstalled ? 'Harness 已安装' : '官方桌面版或 Web'}
              configured={Boolean(tools?.dshConfigured)}
              installed={Boolean(tools?.dshInstalled || tools?.dshDesktopInstalled)}
              onAction={() =>
                void openTool('dsh', Boolean(tools?.dshConfigured))
              }
            />
          </div>
        </section>

        <UsageChartCard days={weekUsage} totalUsd={weekTotal} />
      </div>

      <div className="mt-4 grid items-stretch gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-medium text-ink">新手三步上手</h2>
            <span className="tabular rounded-full bg-emerald-500/10 px-2.5 py-1 text-[12px] font-medium text-accent">
              {doneCount} / 3
            </span>
          </div>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-pill">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(doneCount / 3) * 100}%` }} />
          </div>
          <div className="space-y-1.5">
            {steps.map((step, index) => (
              <button
                key={step.title}
                type="button"
                onClick={() => setPage(step.page)}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-hover"
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium ${
                    step.done ? 'bg-accent text-white' : 'bg-pill text-muted'
                  }`}
                >
                  {step.done ? <Check size={13} /> : index + 1}
                </span>
                <span className="min-w-0 flex-1 text-[13px] text-ink">{step.title}</span>
                <span className="text-[12px] text-faint">{step.done ? '已完成' : '待完成'}</span>
                <ChevronRight size={15} className="text-faint" />
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-medium text-ink">公告与快捷指引</h2>
            {announcementVisible ? (
              <button type="button" className="icon-btn h-7 w-7" onClick={hideAnnouncement} title="关闭公告">
                <X size={14} />
              </button>
            ) : null}
          </div>
          {announcementVisible && appConfig.announcement.enabled ? (
            <div className="rounded-xl border border-line bg-sidebar px-3.5 py-3">
              <div className="text-[12px] font-medium text-accent">最新公告</div>
              <p className="mt-1.5 text-[13px] leading-6 text-muted">{appConfig.announcement.text}</p>
              <button
                type="button"
                className="mt-2 text-[12px] font-medium text-ink underline-offset-2 hover:underline"
                onClick={() => void openExternal(appConfig.announcement.linkUrl)}
              >
                {appConfig.announcement.linkLabel}
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-line bg-sidebar px-3.5 py-3 text-[13px] leading-6 text-muted">
              当前没有新的运营公告。需要帮助时，可直接查看常见问题或复制新手指令。
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="inline-flex h-8 items-center rounded-full border border-line bg-canvas px-3 text-[12px] font-medium text-ink transition hover:bg-hover"
              onClick={() => setPage('diagnostics')}
            >
              查看常见报错
            </button>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-canvas px-3 text-[12px] font-medium text-ink transition hover:bg-hover"
              onClick={() => void copyStarterPrompt()}
            >
              <Copy size={12} />
              复制新手指令
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-canvas/80 px-3 py-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="tabular mt-1 text-[16px] font-semibold tracking-tight text-ink">{value}</div>
    </div>
  );
}

function ToolLaunchCard({
  icon,
  title,
  version,
  configured,
  installed,
  onAction,
}: {
  icon: ReactNode;
  title: string;
  version: string;
  configured: boolean;
  installed: boolean;
  onAction: () => void;
}) {
  const status = configured ? '已接入' : installed ? '已安装' : '未安装';
  const tone = configured ? 'bg-emerald-500' : installed ? 'bg-amber-500' : 'bg-faint';

  return (
    <div className="flex min-h-[168px] flex-col rounded-2xl border border-line bg-canvas p-4 transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card">
      <div className="flex items-start justify-between gap-3">
        {icon}
        <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
          <span className={`h-1.5 w-1.5 rounded-full ${tone}`} />
          {status}
        </span>
      </div>
      <div className="mt-3 text-[14px] font-medium text-ink">{title}</div>
      <div className="mt-1 text-[12px] text-muted">{version}</div>
      <button
        type="button"
        className={`mt-auto flex h-9 w-full items-center justify-center rounded-xl text-[13px] font-medium transition ${
          configured ? 'bg-accent text-white hover:bg-emerald-700' : 'border border-line bg-card text-ink hover:bg-hover'
        }`}
        onClick={onAction}
      >
        {configured ? '打开' : '去接入'}
      </button>
    </div>
  );
}

function UsageChartCard({ days, totalUsd }: { days: DayUsage[]; totalUsd: number }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const max = Math.max(...days.map((day) => day.amountUsd), 0.01);

  return (
    <section className="rounded-2xl border border-line bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-medium text-ink">近 7 天消耗</h2>
          <p className="mt-1 text-[12px] text-muted">按日汇总模型调用消耗</p>
        </div>
        <div className="tabular text-[20px] font-semibold tracking-tight text-ink">{formatUsd(totalUsd)}</div>
      </div>

      <div className="mt-5 flex h-[148px] items-end gap-2">
        {days.map((day) => {
          const height = Math.max(10, Math.round((day.amountUsd / max) * 112));
          const active = hovered === day.key;
          return (
            <div
              key={day.key}
              className="relative flex min-w-0 flex-1 flex-col items-center justify-end"
              onMouseEnter={() => setHovered(day.key)}
              onMouseLeave={() => setHovered(null)}
            >
              {active ? (
                <div className="absolute -top-1 z-10 rounded-md border border-line bg-card px-1.5 py-0.5 text-[11px] tabular text-ink shadow-sm">
                  {formatUsd(day.amountUsd)}
                </div>
              ) : null}
              <div
                className={`w-full max-w-[28px] rounded-t-lg rounded-b-md transition ${
                  day.isToday ? 'bg-accent-bright' : 'bg-slate-300/80 dark:bg-white/15'
                } ${active ? 'opacity-100' : 'opacity-90'}`}
                style={{ height }}
                title={`${day.label} ${formatUsd(day.amountUsd)}`}
              />
              <div className={`mt-2 text-[11px] ${day.isToday ? 'font-medium text-accent' : 'text-faint'}`}>
                {day.isToday ? '今天' : day.label}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
