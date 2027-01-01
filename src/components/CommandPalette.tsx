import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  LayoutGrid,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURATED_MATERIALS, SCENARIO_PACKS } from '../data/scenarioPacks';
import type { PageId } from '../types';

interface CommandItem {
  id: string;
  title: string;
  hint: string;
  group: string;
  keywords: string;
  run: () => void;
}

export function CommandPalette() {
  const {
    commandOpen,
    setCommandOpen,
    setPage,
    setWorkshopTab,
    openScenario,
    openMaterial,
  } = useApp();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const go = (page: PageId) => () => {
      setPage(page);
      setCommandOpen(false);
    };
    return [
      { id: 'page-dashboard', title: '工作台', hint: '页面', group: '页面', keywords: '工作台 dashboard', run: go('dashboard') },
      { id: 'page-tools', title: '工具中心', hint: '页面', group: '页面', keywords: '工具中心 tools', run: go('tools') },
      {
        id: 'page-scenarios',
        title: '场景工坊',
        hint: '页面',
        group: '页面',
        keywords: '场景工坊 scenarios',
        run: () => {
          setPage('scenarios');
          setWorkshopTab('all');
          setCommandOpen(false);
        },
      },
      {
        id: 'page-materials',
        title: '精选素材',
        hint: '页面',
        group: '页面',
        keywords: '精选素材 素材库',
        run: () => {
          setPage('scenarios');
          setWorkshopTab('library');
          setCommandOpen(false);
        },
      },
      { id: 'page-account', title: '余额充值', hint: '页面', group: '页面', keywords: '余额充值 账户', run: go('account') },
      { id: 'page-diagnostics', title: '诊断与帮助', hint: '页面', group: '页面', keywords: '诊断 帮助', run: go('diagnostics') },
      { id: 'tool-codex', title: 'Codex', hint: '工具', group: '工具', keywords: 'codex 工具', run: go('tools') },
      { id: 'tool-dsh', title: 'DeepSeek Harness', hint: '工具', group: '工具', keywords: 'deepseek harness dsh 工具', run: go('tools') },
      ...SCENARIO_PACKS.map((scenario) => ({
        id: `scenario-${scenario.id}`,
        title: scenario.title,
        hint: scenario.categoryLabel,
        group: '场景',
        keywords: `${scenario.title} ${scenario.outcome} ${scenario.categoryLabel}`,
        run: () => openScenario(scenario.id),
      })),
      ...CURATED_MATERIALS.map((material) => ({
        id: `material-${material.id}`,
        title: material.title,
        hint: material.categoryLabel,
        group: '素材',
        keywords: `${material.title} ${material.description} ${material.categoryLabel}`,
        run: () => openMaterial(material.id),
      })),
    ];
  }, [openMaterial, openScenario, setCommandOpen, setPage, setWorkshopTab]);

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
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 px-4 pt-[12vh]" onMouseDown={() => setCommandOpen(false)}>
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-card shadow-pop"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search size={16} className="text-faint" />
          <input
            autoFocus
            className="h-12 w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-faint"
            placeholder="搜索工具、场景、素材..."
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
          <kbd className="rounded-md border border-line bg-canvas px-1.5 py-0.5 text-[11px] text-faint">esc</kbd>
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
                  <ResultIcon group={item.group} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-ink">{item.title}</span>
                  <span className="block truncate text-[12px] text-muted">{item.hint}</span>
                </span>
                <span className="text-[11px] text-faint">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function ResultIcon({ group }: { group: string }) {
  if (group === '工具') return <Wrench size={15} />;
  if (group === '场景') return <Sparkles size={15} />;
  if (group === '素材') return <BookOpen size={15} />;
  if (group === '页面') return <LayoutGrid size={15} />;
  return <Search size={15} />;
}


