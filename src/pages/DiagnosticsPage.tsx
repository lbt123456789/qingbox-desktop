import { useMemo, useState } from 'react';
import { Copy, Globe, HardDrive, ShieldAlert, Wallet, Wrench } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { demoDiagnostics } from '../lib/demo';
import { toFriendlyError } from '../lib/errors';
import { isTauriRuntime, runDiagnosticsNative } from '../lib/tauri';
import type { DiagnosticItem } from '../types';

const HELP_CARDS = [
  {
    title: 'Windows 提示已保护你的电脑',
    body: '出现 SmartScreen 时，点击「更多信息」，再选择「仍要运行」。请确认安装包来自官方下载页。',
  },
  {
    title: '修改配置后没有生效',
    body: '写入配置后，回到「工具」点击「重启」。多数桌面工具需要重新打开后才会读取新配置。',
  },
  {
    title: '提示余额不足',
    body: '请前往「账户」选择金额，并使用支付宝完成充值。',
  },
];

const PROMPTS = [
  { title: '整理桌面文件', text: '请帮我把桌面上的文件按文档、图片、安装包分类，并给出一个简单的文件夹命名方案。' },
  { title: '写小红书文案', text: '请为一款干净好用的桌面效率工具写 3 条小红书文案，语气真诚，不要夸张承诺。' },
  { title: '分析表格数据', text: '我有一份销售表格，请告诉我应该先看哪些指标，并给出一份简洁的分析提纲。' },
  { title: '排查电脑卡顿', text: '电脑最近打开软件很慢，请按从易到难列出排查步骤，适合不太懂电脑的人操作。' },
  { title: '写一个产品介绍页', text: '请为 QingBox 桌面端写一段产品介绍，突出官方工具安装、账号管理和清晰易用。' },
  { title: '润色客服回复', text: '请把下面这段客服回复润色得更礼貌清楚：您好，您的问题我们已收到，稍后回复。' },
];

const PENDING: DiagnosticItem[] = [
  { id: 'network', title: '本机网络连通性', status: 'yellow', summary: '待检查', detail: '' },
  { id: 'node', title: 'Node.js / npm 环境检测', status: 'yellow', summary: '待检查', detail: '' },
  { id: 'tools', title: 'Codex 与 DeepSeek Harness', status: 'yellow', summary: '待检查', detail: '' },
  { id: 'quota', title: '当前账号余额状态', status: 'yellow', summary: '待检查', detail: '' },
];

const ICONS = {
  network: Globe,
  node: HardDrive,
  tools: Wrench,
  quota: Wallet,
} as const;

export function DiagnosticsPage({ embedded = false }: { embedded?: boolean }) {
  const { user, session, setPage, showToast } = useApp();
  const [items, setItems] = useState<DiagnosticItem[]>([]);
  const [running, setRunning] = useState(false);
  const rows = items.length > 0 ? items : PENDING;
  const checked = items.length > 0;

  const summary = useMemo(() => {
    if (!checked) return '尚未开始体检';
    const issues = items.filter((item) => item.status !== 'green').length;
    return issues === 0 ? '全部项目正常' : `${issues} 项需要关注`;
  }, [checked, items]);

  async function runCheck() {
    setRunning(true);
    try {
      if (session?.mode === 'demo' || !isTauriRuntime()) {
        await new Promise((resolve) => window.setTimeout(resolve, 360));
        setItems(demoDiagnostics());
      } else {
        setItems(await runDiagnosticsNative(user?.quota ?? null));
      }
    } catch (error) {
      showToast(toFriendlyError(error, '体检没有完成，请稍后重试。').message, 'error');
    } finally {
      setRunning(false);
    }
  }

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    showToast('已复制', 'success');
  }

  return (
    <div className="space-y-4">
      {embedded ? (
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">诊断与帮助</h2>
            <p className="mt-1 text-[13px] text-muted">检查本机环境，并查看常见问题与新手指令模板。</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => void runCheck()} disabled={running}>
            {running ? '检查中…' : '开始体检'}
          </button>
        </div>
      ) : (
        <PageHeader
          title="诊断与帮助"
          subtitle="一键检查本机环境，并查看常见问题与新手指令模板。"
          action={
            <button type="button" className="btn-primary" onClick={() => void runCheck()} disabled={running}>
              {running ? '检查中…' : '开始体检'}
            </button>
          }
        />
      )}

      <section className="surface overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="text-[13px] font-medium text-ink">环境体检</h2>
          <span className="text-[12px] text-muted">{summary}</span>
        </div>
        <div className="divide-y divide-line border-t border-line">
          {rows.map((item) => {
            const Icon = ICONS[item.id as keyof typeof ICONS] || ShieldAlert;
            const status = !checked ? 'slate' : item.status === 'green' ? 'green' : item.status === 'yellow' ? 'yellow' : 'red';
            const label = !checked ? '待检查' : item.status === 'green' ? '正常' : item.status === 'yellow' ? '需关注' : '需处理';
            return (
              <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                <Icon size={16} className="shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] text-ink">{item.title}</div>
                  <div className="truncate text-[12px] text-muted">{checked ? item.summary : '点击开始体检后显示结果'}</div>
                </div>
                <StatusBadge status={status} label={label} />
                {checked && item.actionLabel ? (
                  <button
                    type="button"
                    className="btn-secondary h-8"
                    onClick={() => {
                      if (item.actionKind === 'tools') setPage('tools');
                      else if (item.actionKind === 'account') setPage('account');
                      else if (item.actionCommand) void copyText(item.actionCommand);
                    }}
                  >
                    {item.actionKind === 'copy' ? <Copy size={13} /> : null}
                    {item.actionLabel}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="surface overflow-hidden">
        <div className="px-4 py-3">
          <h2 className="text-[13px] font-medium text-ink">常见问题</h2>
        </div>
        <div className="divide-y divide-line border-t border-line">
          {HELP_CARDS.map((card) => (
            <div key={card.title} className="px-4 py-3">
              <h3 className="text-[13px] font-medium text-ink">{card.title}</h3>
              <p className="mt-1 text-[12px] leading-5 text-muted">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="surface overflow-hidden">
        <div className="px-4 py-3">
          <h2 className="text-[13px] font-medium text-ink">新手第一句指令模板</h2>
        </div>
        <div className="divide-y divide-line border-t border-line">
          {PROMPTS.map((prompt) => (
            <div key={prompt.title} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <h3 className="text-[13px] font-medium text-ink">{prompt.title}</h3>
                <p className="mt-1 text-[12px] leading-5 text-muted">{prompt.text}</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => void copyText(prompt.text)} title="复制">
                <Copy size={15} />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
