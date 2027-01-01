import { useApp } from '../context/AppContext';
import { formatQuota, formatQuotaDetail } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const { user, todayUsage, tools, backendOnline, session, setPage } = useApp();
  const connectedCount = [tools?.codexConfigured, tools?.dshConfigured].filter(Boolean).length;
  const loggedIn = Boolean(session);
  const toolsReady = Boolean(tools?.codexConfigured || tools?.dshConfigured);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">工作台</h1>
        <p className="mt-1 text-sm text-slate-500">查看账号状态，并快速打开已接入的官方工具。</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <SummaryCard title="当前余额" value={user ? formatQuota(user.quota) : '--'} hint={user ? formatQuotaDetail(user.quota) : ''} />
        <SummaryCard title="今日消耗" value={formatQuota(todayUsage)} hint={formatQuotaDetail(todayUsage)} />
        <SummaryCard title="已接入工具数" value={`${connectedCount} / 2`} hint="Codex 与 DeepSeek Harness" />
        <SummaryCard
          title="服务连接状态"
          value={backendOnline ? '已连接' : session?.mode === 'demo' ? '演示模式' : '未连接'}
          hint={backendOnline ? '可同步账号与明细' : '可先使用演示预览'}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <LaunchCard
          title="Codex"
          desc="官方 CLI 与桌面版，适合写作、整理与日常助手任务。"
          installed={Boolean(tools?.codexCliInstalled || tools?.codexDesktopInstalled)}
          configured={Boolean(tools?.codexConfigured)}
          onOpen={() => setPage('tools')}
        />
        <LaunchCard
          title="DeepSeek Harness"
          desc="官方桌面版或 Web 界面，适合对话、资料整理与本地任务。"
          installed={Boolean(tools?.dshInstalled || tools?.dshDesktopInstalled)}
          configured={Boolean(tools?.dshConfigured)}
          onOpen={() => setPage('tools')}
        />
      </div>

      <div className="card">
        <h2 className="text-base font-semibold text-slate-900">新手三步上手</h2>
        <div className="mt-4 grid grid-cols-3 gap-4">
          <Step index="1" title="登录 QingBox 账号" done={loggedIn} />
          <Step index="2" title="安装并接入工具" done={toolsReady} />
          <Step index="3" title="发出第一条 AI 指令" done={false} />
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <div className="card">
      <div className="text-sm text-slate-500">{title}</div>
      <div className="mt-3 text-2xl font-semibold text-slate-900">{value}</div>
      <div className="mt-2 text-xs text-slate-400">{hint}</div>
    </div>
  );
}

function LaunchCard({
  title,
  desc,
  installed,
  configured,
  onOpen,
}: {
  title: string;
  desc: string;
  installed: boolean;
  configured: boolean;
  onOpen: () => void;
}) {
  return (
    <div className="card flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">{desc}</p>
        </div>
        <StatusBadge
          status={configured ? 'green' : installed ? 'yellow' : 'slate'}
          label={configured ? '已接入' : installed ? '已安装' : '未安装'}
        />
      </div>
      <div className="mt-5">
        <button type="button" className="btn-primary" onClick={onOpen}>
          {configured ? '打开 / 管理' : '前往设置'}
        </button>
      </div>
    </div>
  );
}

function Step({ index, title, done }: { index: string; title: string; done: boolean }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <div className="flex items-center gap-3">
        <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${done ? 'bg-brand-600 text-white' : 'bg-white text-slate-500'}`}>
          {index}
        </span>
        <div>
          <div className="text-sm font-medium text-slate-800">{title}</div>
          <div className="text-xs text-slate-400">{done ? '已完成' : '待完成'}</div>
        </div>
      </div>
    </div>
  );
}
