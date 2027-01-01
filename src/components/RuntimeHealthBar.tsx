import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import { openExternal } from '../lib/tauri';
import {
  checkPluginRuntimes,
  groupRuntimeStatus,
  type RuntimeGroup,
  type RuntimeStatus,
} from '../lib/runtimes';

export function RuntimeHealthBar({
  onStatus,
}: {
  onStatus?: (items: RuntimeStatus[]) => void;
}) {
  const [items, setItems] = useState<RuntimeStatus[]>([]);
  const [checking, setChecking] = useState(false);
  const [openId, setOpenId] = useState<RuntimeGroup['id'] | null>(null);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  async function refresh() {
    setChecking(true);
    try {
      const next = await checkPluginRuntimes();
      setItems(next);
      onStatus?.(next);
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpenId(null);
    }
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, []);

  const groups = groupRuntimeStatus(items);
  const openGroup = groups.find((group) => group.id === openId && !group.ready) ?? null;

  async function copyCommand(command: string) {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div ref={rootRef} className="relative mb-4 rounded-2xl border border-line bg-card px-4 py-3 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-1 text-[12px] font-medium text-ink">运行环境体检</div>
        {groups.map((group) => (
          <button
            key={group.id}
            type="button"
            onClick={() => setOpenId((current) => (group.ready ? null : current === group.id ? null : group.id))}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition ${
              group.ready
                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300'
            }`}
          >
            {group.ready ? <Check size={13} strokeWidth={2.4} /> : <AlertTriangle size={13} strokeWidth={2.2} />}
            <span className="font-medium">{group.label}</span>
            <span className="text-[11px] opacity-80">{group.ready ? group.version ?? '已就绪' : '未安装'}</span>
          </button>
        ))}
        <button
          type="button"
          className="btn-ghost ml-auto h-8"
          disabled={checking}
          onClick={() => void refresh()}
        >
          <RefreshCw size={13} className={checking ? 'animate-spin' : ''} />
          重新检测
        </button>
      </div>

      {openGroup ? (
        <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-3">
          <div className="text-[13px] font-medium text-ink">安装 {openGroup.label}</div>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            复制下面的命令到终端执行，或打开官网下载安装包。装好后点「重新检测」。
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-canvas px-2.5 py-2 text-[12px] text-ink">
              {openGroup.installCommand}
            </code>
            <button type="button" className="btn-secondary h-8" onClick={() => void copyCommand(openGroup.installCommand)}>
              <Copy size={13} />
              {copied ? '已复制' : '复制安装命令'}
            </button>
            <button
              type="button"
              className="btn-ghost h-8"
              onClick={() => void openExternal(openGroup.downloadUrl)}
            >
              <ExternalLink size={13} />
              官方下载
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
