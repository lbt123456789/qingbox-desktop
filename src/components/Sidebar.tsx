import {
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sparkles,
  Stethoscope,
  Sun,
  Wallet,
  Wrench,
} from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { formatQuota } from '../lib/format';
import type { PageId } from '../types';
import { Logo } from './Logo';

const NAV: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: '工作台', icon: LayoutDashboard },
  { id: 'tools', label: '工具中心', icon: Wrench },
  { id: 'scenarios', label: '场景工坊', icon: Sparkles },
  { id: 'account', label: '账户与充值', icon: Wallet },
  { id: 'diagnostics', label: '诊断与帮助', icon: Stethoscope },
];

export function Sidebar() {
  const { page, setPage, user, logout } = useApp();
  const { theme, toggleTheme } = useTheme();
  const name = user?.displayName || user?.username || '未登录';
  const initial = name.slice(0, 1).toUpperCase();

  return (
    <aside className="flex w-[220px] shrink-0 flex-col border-r border-line bg-sidebar">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <Logo size={28} />
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold text-ink">{appConfig.appName}</div>
          <div className="text-[11px] text-faint">v{appConfig.appVersion}</div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 px-2.5">
        {NAV.map((item) => {
          const active = page === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition ${
                active ? 'bg-pill font-medium text-ink' : 'text-muted hover:bg-hover hover:text-ink'
              }`}
            >
              <Icon size={16} strokeWidth={1.8} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-pill text-[12px] font-medium text-ink">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium text-ink">{name}</div>
            <div className="tabular text-[11px] text-muted">{user ? formatQuota(user.quota) : '--'}</div>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-0.5">
          <button type="button" className="icon-btn" onClick={toggleTheme} title={theme === 'light' ? '深色模式' : '浅色模式'}>
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <button type="button" className="icon-btn" onClick={() => setPage('account')} title="设置">
            <Settings size={15} />
          </button>
          <button type="button" className="icon-btn" onClick={logout} title="退出">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
