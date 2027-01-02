import { CircleHelp, LayoutGrid, LogOut, Moon, Search, Settings, Sun, Wallet, Wrench } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { formatQuota, isLowBalance } from '../lib/format';
import type { PageId } from '../types';
import { Logo } from './Logo';

const ITEMS: { id: PageId; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'dashboard', label: '工作台', icon: LayoutGrid },
  { id: 'tools', label: '工具', icon: Wrench },
  { id: 'account', label: '账户', icon: Wallet },
];

export function Sidebar() {
  const { page, setPage, openHelp, setCommandOpen, user, logout, session } = useApp();
  const { theme, toggleTheme } = useTheme();
  const name = user?.displayName || user?.username || '未登录';
  const initial = name.slice(0, 1).toUpperCase();
  const lowBalance = Boolean(user && isLowBalance(user.quota));

  return (
    <aside className="flex w-[200px] shrink-0 flex-col border-r border-line bg-sidebar max-[860px]:w-[72px]">
      <div className="flex items-center gap-2.5 px-3 pb-3 pt-4 max-[860px]:justify-center max-[860px]:px-2">
        <Logo size={28} />
        <div className="min-w-0 flex-1 max-[860px]:hidden">
          <div className="truncate text-[14px] font-semibold tracking-tight text-ink">{appConfig.appName}</div>
        </div>
      </div>

      <div className="px-2.5 pb-3 max-[860px]:px-2">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex h-9 w-full items-center gap-1.5 rounded-lg border border-line bg-card px-2 text-left text-[12px] text-muted transition hover:text-ink max-[860px]:justify-center max-[860px]:px-0"
          title="搜索"
        >
          <Search size={14} />
          <span className="min-w-0 flex-1 whitespace-nowrap max-[860px]:hidden">搜索工具、插件</span>
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-auto px-2 pb-3">
        {ITEMS.map((item) => {
          const active = page === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              title={item.label}
              className={`flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition max-[860px]:justify-center max-[860px]:px-0 ${
                active ? 'bg-card font-medium text-ink shadow-card' : 'text-ink/80 hover:bg-hover hover:text-ink'
              }`}
            >
              <Icon size={16} strokeWidth={1.8} />
              <span className="flex-1 text-left max-[860px]:hidden">{item.label}</span>
              {item.id === 'account' && lowBalance ? (
                <span className="h-2 w-2 rounded-full bg-amber-500 max-[860px]:hidden" title="余额偏低" />
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-line p-3 max-[860px]:px-2">
        <div className="flex items-center gap-2.5 max-[860px]:justify-center">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-card text-[12px] font-medium text-ink">
            {initial}
          </div>
          <div className="min-w-0 flex-1 max-[860px]:hidden">
            <div className="truncate text-[12px] font-medium text-ink">{name}</div>
            <div className="text-[11px] text-muted">
              {user ? formatQuota(user.quota) : '--'}
              {session?.mode === 'demo' ? ' · 演示' : ''}
            </div>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-0.5 max-[860px]:flex-col">
          <button type="button" className="icon-btn" onClick={toggleTheme} title={theme === 'light' ? '深色模式' : '浅色模式'}>
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <button type="button" className="icon-btn" onClick={() => setPage('account')} title="账户">
            <Settings size={15} />
          </button>
          <button type="button" className="icon-btn" onClick={openHelp} title="帮助与诊断">
            <CircleHelp size={15} />
          </button>
          <button type="button" className="icon-btn" onClick={logout} title="退出">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
