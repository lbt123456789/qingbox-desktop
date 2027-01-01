import { appConfig } from '../config/appConfig';
import { useApp } from '../context/AppContext';
import { formatQuota } from '../lib/format';
import type { PageId } from '../types';
import { Logo } from './Logo';

const NAV: { id: PageId; label: string; hint: string }[] = [
  { id: 'dashboard', label: '工作台', hint: '总览与快捷开始' },
  { id: 'tools', label: '工具中心', hint: '安装与接入官方工具' },
  { id: 'account', label: '账户与充值', hint: '余额、密钥与明细' },
  { id: 'diagnostics', label: '诊断与帮助', hint: '体检与新手指引' },
];

export function Sidebar() {
  const { page, setPage, user, logout } = useApp();

  return (
    <aside className="flex w-[220px] shrink-0 flex-col border-r border-slate-100 bg-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <Logo size={40} />
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-semibold text-slate-900">{appConfig.appName}</span>
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
              v{appConfig.appVersion}
            </span>
          </div>
          <div className="text-xs text-slate-400">{appConfig.brandByline}</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV.map((item) => {
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                active ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="text-sm font-medium">{item.label}</div>
              <div className={`text-[11px] ${active ? 'text-brand-600' : 'text-slate-400'}`}>{item.hint}</div>
            </button>
          );
        })}
      </nav>

      <div className="m-3 rounded-2xl border border-slate-100 bg-slate-50 p-3">
        <div className="text-sm font-medium text-slate-800">{user?.displayName || user?.username || '未登录'}</div>
        <div className="mt-1 text-xs text-slate-500">余额 {user ? formatQuota(user.quota) : '--'}</div>
        <div className="mt-3 flex gap-2">
          <button type="button" className="btn-ghost flex-1 px-2 py-1.5 text-xs" onClick={() => setPage('account')}>
            设置
          </button>
          <button type="button" className="btn-ghost flex-1 px-2 py-1.5 text-xs" onClick={logout}>
            退出
          </button>
        </div>
      </div>
    </aside>
  );
}
