import type { ReactNode } from 'react';
import { ArrowRight, Plus, X } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { CodexBadge, DshBadge } from '../components/ToolIcons';
import { useApp } from '../context/AppContext';
import { formatQuota, formatQuotaDetail } from '../lib/format';
import { openExternal } from '../lib/tauri';

export function DashboardPage() {
  const {
    user,
    todayUsage,
    tools,
    session,
    setPage,
    announcementVisible,
    hideAnnouncement,
  } = useApp();
  const connectedCount = [tools?.codexConfigured, tools?.dshConfigured].filter(Boolean).length;
  const loggedIn = Boolean(session);
  const toolsReady = Boolean(tools?.codexConfigured || tools?.dshConfigured);
  const steps = [
    { title: '登录 QingBox 账号', done: loggedIn },
    { title: '安装并接入工具', done: toolsReady },
    { title: '发出第一条 AI 指令', done: false },
  ];
  const doneCount = steps.filter((step) => step.done).length;

  return (
    <div>
      <PageHeader
        title="工作台"
        subtitle="查看账号状态，并快速打开已接入的官方工具。"
        action={
          <button type="button" className="btn-primary" onClick={() => setPage('account')}>
            <Plus size={15} />
            充值
          </button>
        }
      />

      {announcementVisible ? (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-line bg-sidebar px-4 py-3">
          <div className="min-w-0 flex-1 text-[13px] leading-6 text-muted">
            {appConfig.announcement.text}{' '}
            <button
              type="button"
              className="text-ink underline-offset-2 hover:underline"
              onClick={() => void openExternal(appConfig.announcement.linkUrl)}
            >
              {appConfig.announcement.linkLabel}
            </button>
          </div>
          <button type="button" className="icon-btn h-7 w-7" onClick={hideAnnouncement} title="关闭">
            <X size={14} />
          </button>
        </div>
      ) : null}

      <section className="card mb-5 px-5 py-4">
        <div className="grid grid-cols-4 gap-6">
          <Metric label="当前余额" value={user ? formatQuota(user.quota) : '--'} hint={user ? formatQuotaDetail(user.quota) : ''} large />
          <Metric label="今日消耗" value={formatQuota(todayUsage)} hint={formatQuotaDetail(todayUsage)} />
          <Metric label="已接入工具" value={`${connectedCount} / 2`} hint="Codex · DeepSeek Harness" />
          <Metric
            label="服务状态"
            value={session?.mode === 'demo' ? '演示' : '在线'}
            hint={session?.mode === 'demo' ? '当前为演示数据' : '可同步账号与明细'}
          />
        </div>
      </section>

      <section className="card mb-5 divide-y divide-line">
        <LaunchRow
          icon={<CodexBadge size={36} />}
          title="Codex"
          desc="官方 CLI 与桌面版"
          configured={Boolean(tools?.codexConfigured)}
          installed={Boolean(tools?.codexCliInstalled || tools?.codexDesktopInstalled)}
          onOpen={() => setPage('tools')}
        />
        <LaunchRow
          icon={<DshBadge size={36} />}
          title="DeepSeek Harness"
          desc="官方桌面版或 Web 界面"
          configured={Boolean(tools?.dshConfigured)}
          installed={Boolean(tools?.dshInstalled || tools?.dshDesktopInstalled)}
          onOpen={() => setPage('tools')}
        />
      </section>

      <section className="card px-5 py-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13px] font-medium text-ink">新手三步上手</h2>
          <span className="tabular text-[12px] text-muted">{doneCount} / 3</span>
        </div>
        <div className="mb-4 h-1 overflow-hidden rounded-full bg-pill">
          <div className="h-full rounded-full bg-accent" style={{ width: `${(doneCount / 3) * 100}%` }} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {steps.map((step, index) => (
            <div key={step.title} className="flex items-center gap-2.5">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium ${
                  step.done ? 'bg-accent text-white' : 'bg-pill text-muted'
                }`}
              >
                {index + 1}
              </span>
              <div>
                <div className="text-[13px] text-ink">{step.title}</div>
                <div className="text-[11px] text-faint">{step.done ? '已完成' : '待完成'}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
  large,
}: {
  label: string;
  value: string;
  hint: string;
  large?: boolean;
}) {
  return (
    <div>
      <div className="text-[12px] text-muted">{label}</div>
      <div className={`tabular mt-1 font-semibold tracking-tight text-ink ${large ? 'text-[28px]' : 'text-[22px]'}`}>{value}</div>
      <div className="mt-1 text-[11px] text-faint">{hint}</div>
    </div>
  );
}

function LaunchRow({
  icon,
  title,
  desc,
  configured,
  installed,
  onOpen,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  configured: boolean;
  installed: boolean;
  onOpen: () => void;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-ink">{title}</div>
        <div className="text-[12px] text-muted">{desc}</div>
      </div>
      <StatusBadge
        status={configured ? 'green' : installed ? 'yellow' : 'slate'}
        label={configured ? '已接入' : installed ? '已安装' : '未安装'}
      />
      <button type="button" className="btn-secondary" onClick={onOpen}>
        {configured ? '打开' : '设置'}
        <ArrowRight size={14} />
      </button>
    </div>
  );
}
