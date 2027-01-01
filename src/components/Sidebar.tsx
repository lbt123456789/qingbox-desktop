import {
  Blocks,
  BookOpen,
  LayoutGrid,
  LogOut,
  Moon,
  Search,
  Settings,
  Stethoscope,
  Sun,
  Wallet,
  Wrench,
} from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { formatQuota, isLowBalance } from '../lib/format';
import type { PageId } from '../types';
import { Logo } from './Logo';

const GROUPS: {
  title: string;
  items: { id: PageId; label: string; icon: typeof LayoutGrid }[];
}[] = [
  {
    title: '常用',
    items: [
      { id: 'dashboard', label: '工作台', icon: LayoutGrid },
      { id: 'tools', label: '工具中心', icon: Wrench },
    ],
  },
  {
    title: '效率与扩展',
    items: [
      { id: 'plugins', label: '能力插件', icon: Blocks },
      { id: 'materials', label: '精选素材', icon: BookOpen },
    ],
  },
  {
    title: '账户与系统',
    items: [
      { id: 'account', label: '余额充值', icon: Wallet },
      { id: 'diagnostics', label: '诊断与帮助', icon: Stethoscope },
    ],
  },
];

export function Sidebar() {
  const { page, setPage, setCommandOpen, user, logout, enabledPluginIds } = useApp();
  const { theme, toggleTheme } = useTheme();
  const name = user?.displayName || user?.username || '未登录';
  const initial = name.slice(0, 1).toUpperCase();
  const lowBalance = Boolean(user && isLowBalance(user.quota));

  return (
    <aside className="flex w-[236px] shrink-0 flex-col border-r border-line bg-sidebar">
      <div className="flex items-center gap-2.5 px-4 pb-3 pt-4">
        <Logo size={30} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold tracking-tight text-ink">{appConfig.appName}</div>
        </div>
        <span className="rounded-full border border-line bg-card px-1.5 py-0.5 text-[10px] font-medium text-faint">
          v{appConfig.appVersion}
        </span>
      </div>

      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex h-9 w-full items-center gap-1.5 rounded-lg border border-line bg-card px-2 text-left text-[11px] text-faint shadow-card transition hover:border-accent/30 hover:text-muted"
        >
          <Search size={13} />
          <span className="min-w-0 flex-1 whitespace-nowrap">搜索工具、插件、素材...</span>
          <kbd className="rounded border border-line bg-canvas px-1 py-0.5 text-[10px] text-faint">⌘K</kbd>
        </button>
      </div>

      <nav className="flex-1 space-y-4 overflow-auto px-2.5 pb-3">
        {GROUPS.map((group) => (
          <div key={group.title}>
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-faint">{group.title}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = page === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPage(item.id)}
                    className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition ${
                      active ? 'bg-card font-medium text-ink shadow-card' : 'text-muted hover:bg-hover hover:text-ink'
                    }`}
                  >
                    <Icon size={16} strokeWidth={1.8} />
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.id === 'plugins' ? (
                      <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-accent">
                        {enabledPluginIds.length}
                      </span>
                    ) : null}
                    {item.id === 'account' && lowBalance ? (
                      <span className="h-2 w-2 rounded-full bg-amber-500" title="余额偏低" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-card text-[12px] font-medium text-ink shadow-card">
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
