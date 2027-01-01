import { useState } from 'react';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { demoDiagnostics } from '../lib/demo';
import { isTauriRuntime, runDiagnosticsNative } from '../lib/tauri';
import type { DiagnosticItem } from '../types';

const HELP_CARDS = [
  {
    title: 'Windows 提示已保护你的电脑',
    body: '如果安装官方工具时出现 SmartScreen 提示，请点击「更多信息」，再选择「仍要运行」。请确认安装包来自官方下载页。',
  },
  {
    title: '修改配置后没有生效',
    body: '写入配置后，请回到工具中心点击「一键重启软件」。多数桌面工具需要重新打开后才会读取新配置。',
  },
  {
    title: '提示余额不足',
    body: '请前往「账户与充值」输入兑换码。如需获取兑换码，可通过页面中的客服邮箱联系晴幼。',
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

export function DiagnosticsPage() {
  const { serverUrl, user, session, setPage, showToast } = useApp();
  const [items, setItems] = useState<DiagnosticItem[]>([]);
  const [running, setRunning] = useState(false);

  async function runCheck() {
    setRunning(true);
    try {
      if (session?.mode === 'demo' || !isTauriRuntime()) {
        setItems(demoDiagnostics(serverUrl));
      } else {
        setItems(await runDiagnosticsNative(serverUrl, user?.quota ?? null));
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : '体检失败', 'error');
    } finally {
      setRunning(false);
    }
  }

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    showToast('已复制', 'success');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">诊断与帮助</h1>
        <p className="mt-1 text-sm text-slate-500">一键检查本机环境，并查看常见问题与新手指令模板。</p>
      </div>

      <div className="card">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">一键环境体检</h2>
            <p className="mt-1 text-sm text-slate-500">检查网络、后端服务、Node.js、官方工具和账号余额。</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => void runCheck()} disabled={running}>
            {running ? '检查中…' : '开始体检'}
          </button>
        </div>
        <div className="mt-5 space-y-3">
          {items.length === 0 ? (
            <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
              点击「开始体检」后，将显示每一项的结果与处理建议。
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-100 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-800">{item.title}</div>
                    <div className="mt-1 text-sm text-slate-600">{item.summary}</div>
                    <div className="mt-1 text-xs leading-5 text-slate-400">{item.detail}</div>
                  </div>
                  <StatusBadge
                    status={item.status}
                    label={item.status === 'green' ? '正常' : item.status === 'yellow' ? '需关注' : '需处理'}
                  />
                </div>
                {item.actionLabel ? (
                  <button
                    type="button"
                    className="btn-secondary mt-3"
                    onClick={() => {
                      if (item.actionKind === 'tools') setPage('tools');
                      else if (item.actionKind === 'account') setPage('account');
                      else if (item.actionCommand) void copyText(item.actionCommand);
                    }}
                  >
                    {item.actionLabel}
                  </button>
                ) : null}
              </div>
            ))
          )}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-base font-semibold">常见报错自救</h2>
        <div className="grid grid-cols-3 gap-4">
          {HELP_CARDS.map((card) => (
            <div key={card.title} className="card">
              <h3 className="font-medium text-slate-800">{card.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">{card.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-base font-semibold">新手第一句指令模板</h2>
        <div className="grid grid-cols-2 gap-4">
          {PROMPTS.map((prompt) => (
            <div key={prompt.title} className="card">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-medium text-slate-800">{prompt.title}</h3>
                <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => void copyText(prompt.text)}>
                  复制
                </button>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-500">{prompt.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
