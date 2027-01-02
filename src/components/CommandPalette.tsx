import { useEffect, useMemo, useState } from 'react';
import { Blocks, LayoutGrid, Search, Wrench } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CAPABILITY_PLUGINS } from '../data/pluginRegistry';
import type { PageId } from '../types';
import { CodexBadge, DshBadge } from './ToolIcons';

interface CommandItem {
  id: string;
  title: string;
  hint: string;
  group: string;
  keywords: string;
  run: () => void;
}

export function CommandPalette() {
  const { commandOpen, setCommandOpen, setPage, openPlugin, openHelp } = useApp();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const go = (page: PageId) => () => {
      setPage(page);
      setCommandOpen(false);
    };
    return [
      { id: 'page-dashboard', title: '工作台', hint: '查看余额和用量', group: '页面', keywords: '工作台 dashboard', run: go('dashboard') },
      { id: 'page-tools', title: '工具', hint: '连接工具与插件', group: '页面', keywords: '工具 工具连接', run: go('tools') },
      { id: 'page-account', title: '账户', hint: '余额、充值与帮助', group: '页面', keywords: '账户 用量 充值', run: go('account') },
      { id: 'page-help', title: '诊断与帮助', hint: '检查本机环境', group: '账户', keywords: '诊断 帮助', run: openHelp },
      { id: 'tool-codex', title: 'Codex', hint: '工具', group: '工具', keywords: 'codex 工具', run: go('tools') },
      { id: 'tool-dsh', title: 'DeepSeek Harness', hint: '工具', group: '工具', keywords: 'deepseek harness dsh 工具', run: go('tools') },
      ...CAPABILITY_PLUGINS.map((plugin) => ({
        id: `plugin-${plugin.id}`,
        title: plugin.name,
        hint: plugin.category,
        group: '插件',
        keywords: `${plugin.name} ${plugin.benefit} ${plugin.purpose} ${plugin.category}`,
        run: () => openPlugin(plugin.id),
      })),
    ];
  }, [openHelp, openPlugin, setCommandOpen, setPage]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) => `${item.title} ${item.keywords}`.toLowerCase().includes(needle));
  }, [items, query]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(!commandOpen);
      }
      if (event.key === 'Escape') setCommandOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandOpen, setCommandOpen]);

  useEffect(() => {
    if (!commandOpen) {
      setQuery('');
      setActive(0);
    }
  }, [commandOpen]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!commandOpen) return null;

  function choose(index: number) {
    results[index]?.run();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-[12vh] dark:bg-black/65" onMouseDown={() => setCommandOpen(false)}>
      <div
        className="surface w-full max-w-xl overflow-hidden shadow-pop"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search size={16} className="text-muted" />
          <input
            autoFocus
            className="h-12 w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
            placeholder="搜索工具或插件..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActive((current) => Math.min(current + 1, Math.max(results.length - 1, 0)));
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActive((current) => Math.max(current - 1, 0));
              }
              if (event.key === 'Enter') {
                event.preventDefault();
                choose(active);
              }
            }}
          />
          <kbd className="rounded-md border border-line bg-canvas px-1.5 py-0.5 text-[11px] text-muted">esc</kbd>
        </div>
        <div className="max-h-[420px] overflow-auto p-2">
          {results.length === 0 ? (
            <div className="px-3 py-8 text-center text-[13px] text-muted">没有找到匹配结果</div>
          ) : (
            results.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(index)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  index === active ? 'bg-hover' : ''
                }`}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-pill text-muted">
                  <ResultIcon item={item} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-ink">{item.title}</span>
                  <span className="block truncate text-[12px] text-muted">{item.hint}</span>
                </span>
                <span className="text-[11px] text-muted">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function ResultIcon({ item }: { item: CommandItem }) {
  if (item.id === 'tool-codex') return <CodexBadge size={22} />;
  if (item.id === 'tool-dsh') return <DshBadge size={22} />;
  if (item.group === '工具') return <Wrench size={15} />;
  if (item.group === '插件') return <Blocks size={15} />;
  if (item.group === '页面') return <LayoutGrid size={15} />;
  return <Search size={15} />;
}
