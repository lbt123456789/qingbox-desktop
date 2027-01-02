import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight, Copy, Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { AlipayBadge } from '../components/AlipayBadge';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { toFriendlyError } from '../lib/errors';
import { formatQuota, formatShortDate, formatTime, formatUsd, logStatusLabel, maskKey } from '../lib/format';
import { openExternal } from '../lib/tauri';
import type { AlipayOrder } from '../types';
import { DiagnosticsPage } from './DiagnosticsPage';

type AccountTab = 'recharges' | 'usage' | 'apikey';
type AmountChoice = number | 'custom' | null;

function amountButtonLabel(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}

function parseCustomAmount(value: string): number | null {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100) / 100;
}

export function AccountPage() {
  const {
    user,
    apiKey,
    logs,
    recharges,
    createAlipayOrder,
    completeAlipayOrder,
    syncKey,
    refreshLogs,
    refreshAccount,
    refreshRecharges,
    showToast,
    session,
    accountSection,
    setAccountSection,
    authIssue,
    reconnectAccount,
  } = useApp();

  const [amountChoice, setAmountChoice] = useState<AmountChoice>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [tab, setTab] = useState<AccountTab>('recharges');
  const [order, setOrder] = useState<AlipayOrder | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const currentUsd = user ? user.quota / appConfig.quotaPerUnit : 0;
  const selectedUsd = useMemo(() => {
    if (amountChoice === 'custom') return parseCustomAmount(customAmount);
    return typeof amountChoice === 'number' ? amountChoice : null;
  }, [amountChoice, customAmount]);
  const afterUsd = currentUsd + (selectedUsd ?? 0);
  const payment = appConfig.paymentMethods[0];

  const ctaLabel = !selectedUsd
    ? '请选择金额'
    : `立即充值 ${formatUsd(selectedUsd, Number.isInteger(selectedUsd) ? 0 : 2)}`;

  useEffect(() => {
    if (!order) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOrder(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order]);

  async function refreshAll() {
    setRefreshing(true);
    try {
      await Promise.all([refreshAccount(), refreshRecharges(), refreshLogs()]);
    } finally {
      setRefreshing(false);
    }
  }

  async function onCta() {
    if (!selectedUsd) {
      showToast('请先选择充值金额', 'error');
      return;
    }
    setBusy(true);
    try {
      const next = await createAlipayOrder(selectedUsd);
      setOrder(next);
      setTab('recharges');
    } catch (error) {
      showToast(toFriendlyError(error, '创建支付宝订单失败，请稍后重试。').message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function onCompleteDemoPay() {
    if (!order) return;
    setBusy(true);
    try {
      await completeAlipayOrder(order);
      setOrder({ ...order, status: 'credited' });
      showToast(`充值成功，已增加 ${formatUsd(order.amountUsd)}`, 'success');
    } catch (error) {
      showToast(toFriendlyError(error, '支付确认失败，请稍后重试。').message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function copyKey() {
    if (!apiKey) {
      showToast('请先同步 API Key', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(apiKey);
      showToast('API Key 已复制', 'success');
    } catch {
      showToast('复制失败，请手动选择后复制', 'error');
    }
  }

  return (
    <div>
      <PageHeader
        title="账户"
        subtitle="查看余额与用量，管理充值，并在需要时检查本机环境。"
        action={
          accountSection === 'usage' ? (
            <button
              type="button"
              className="icon-btn"
              title="刷新"
              onClick={() => void refreshAll()}
            >
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            </button>
          ) : null
        }
      />

      <div className="mb-4 inline-flex rounded-lg border border-line bg-sidebar p-1">
        {(
          [
            ['usage', '账户与用量'],
            ['help', '诊断与帮助'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setAccountSection(id)}
            className={`h-8 rounded-md px-3 text-[13px] transition ${
              accountSection === id ? 'bg-card font-medium text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {authIssue ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3">
          <p className="text-[13px] text-ink">{authIssue}</p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary h-8" onClick={() => void refreshAll()}>
              重试
            </button>
            <button type="button" className="btn-secondary h-8" onClick={reconnectAccount}>
              重新连接
            </button>
          </div>
        </div>
      ) : null}

      {accountSection === 'help' ? (
        <DiagnosticsPage embedded />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(240px,0.8fr)]">
            <section className="rounded-xl border border-line bg-card p-5">
              <h2 className="text-[13px] font-medium text-ink">充值金额</h2>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {appConfig.rechargeAmounts.map((amount) => {
                  const active = amountChoice === amount;
                  return (
                    <button
                      key={amount}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAmountChoice(amount)}
                      className={`flex h-11 items-center justify-center rounded-lg border text-[14px] font-medium tabular transition ${
                        active ? 'border-accent bg-emerald-500/10 text-ink' : 'border-line bg-canvas text-ink hover:bg-hover'
                      }`}
                    >
                      {amountButtonLabel(amount)}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={amountChoice === 'custom'}
                  onClick={() => setAmountChoice('custom')}
                  className={`flex h-11 items-center justify-center rounded-lg border text-[13px] font-medium transition ${
                    amountChoice === 'custom' ? 'border-accent bg-emerald-500/10 text-ink' : 'border-line bg-canvas text-ink hover:bg-hover'
                  }`}
                >
                  自定义金额
                </button>
              </div>
              {amountChoice === 'custom' ? (
                <div className="mt-2.5">
                  <input
                    className="input"
                    inputMode="decimal"
                    placeholder="输入自定义金额，例如 80"
                    value={customAmount}
                    onChange={(event) => setCustomAmount(event.target.value.replace(/[^\d.]/g, ''))}
                    autoFocus
                  />
                </div>
              ) : null}

              <h2 className="mt-5 text-[13px] font-medium text-ink">支付方式</h2>
              <div className="mt-3 flex h-12 items-center gap-3 rounded-lg border border-line bg-canvas px-3">
                <AlipayBadge />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{payment.name}</span>
                <CheckCircle2 size={16} className="shrink-0 text-accent" />
              </div>
            </section>

            <section className="rounded-xl border border-line bg-card p-5">
              <div className="text-[12px] text-muted">当前余额</div>
              <div className="tabular mt-1 text-[28px] font-semibold tracking-tight text-ink">
                {user ? formatQuota(user.quota) : '--'}
              </div>
              <div className="mt-4 flex items-center justify-between text-[13px]">
                <span className="text-muted">充值后余额</span>
                <span className="tabular font-medium text-ink">{user ? formatUsd(afterUsd) : '--'}</span>
              </div>
              <button
                type="button"
                className="btn-primary mt-5 h-10 w-full"
                onClick={() => void onCta()}
                disabled={busy && !order}
              >
                {busy && !order ? '正在创建订单…' : ctaLabel}
              </button>
            </section>
          </div>

          <section className="mt-5">
            <div className="mb-3 inline-flex rounded-lg border border-line bg-sidebar p-1">
              {(
                [
                  ['recharges', '充值记录'],
                  ['usage', '消费明细'],
                  ['apikey', 'API Key'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`h-8 rounded-md px-3 text-[13px] font-medium transition ${
                    tab === id ? 'bg-card text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'recharges' ? (
              <div className="overflow-hidden rounded-xl border border-line bg-card">
                {recharges.length === 0 ? (
                  <div className="px-4 py-10 text-center text-[13px] text-muted">暂无充值记录，完成充值后将显示在这里。</div>
                ) : (
                  recharges.map((record, index) => (
                    <div
                      key={record.id}
                      className={`grid grid-cols-[88px_64px_minmax(0,1fr)_88px_88px_16px] items-center gap-3 px-4 py-3 ${
                        index < recharges.length - 1 ? 'border-b border-line' : ''
                      }`}
                    >
                      <div className="text-[13px] text-muted">{formatShortDate(record.createdAt)}</div>
                      <div className="text-[13px] text-ink">{record.typeLabel}</div>
                      <div className="flex min-w-0 items-center gap-2">
                        <AlipayBadge size={22} />
                        <span className="truncate text-[13px] text-ink">{record.method}</span>
                      </div>
                      <div className="tabular text-right text-[13px] font-medium text-ink">{formatUsd(record.amountUsd)}</div>
                      <div className="flex justify-end">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[12px] ${
                            record.status === 'credited'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {record.status === 'credited' ? '已到账' : '待支付'}
                        </span>
                      </div>
                      <ChevronRight size={15} className="text-muted" />
                    </div>
                  ))
                )}
              </div>
            ) : null}

            {tab === 'usage' ? (
              <div className="overflow-hidden rounded-xl border border-line bg-card">
                <div className="flex items-center justify-between px-4 py-3">
                  <h2 className="text-[13px] font-medium text-ink">消费明细</h2>
                  <button type="button" className="btn-ghost" onClick={() => void refreshLogs()}>
                    <RefreshCw size={14} />
                    刷新
                  </button>
                </div>
                {logs.length === 0 ? (
                  <div className="border-t border-line px-4 py-10 text-center text-[13px] text-muted">
                    {session?.mode === 'demo' ? '暂无演示明细' : '暂无消费记录，完成第一次调用后将显示在这里。'}
                  </div>
                ) : (
                  <table className="w-full text-left text-[13px]">
                    <thead className="border-y border-line text-[12px] text-muted">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">时间</th>
                        <th className="px-4 py-2.5 font-medium">模型</th>
                        <th className="px-4 py-2.5 text-right font-medium">输入</th>
                        <th className="px-4 py-2.5 text-right font-medium">输出</th>
                        <th className="px-4 py-2.5 text-right font-medium">消耗</th>
                        <th className="px-4 py-2.5 text-right font-medium">状态</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log) => (
                        <tr key={log.id} className="border-b border-line last:border-b-0">
                          <td className="px-4 py-2.5 text-muted">{formatTime(log.createdAt)}</td>
                          <td className="px-4 py-2.5 text-ink">{log.modelName}</td>
                          <td className="tabular px-4 py-2.5 text-right text-muted">{log.promptTokens}</td>
                          <td className="tabular px-4 py-2.5 text-right text-muted">{log.completionTokens}</td>
                          <td className="tabular px-4 py-2.5 text-right text-ink">{formatQuota(log.quota)}</td>
                          <td className="px-4 py-2.5 text-right text-muted">{logStatusLabel(log.type)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : null}

            {tab === 'apikey' ? (
              <div className="rounded-xl border border-line bg-card p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[13px] font-medium text-ink">API Key</h2>
                    <p className="mt-1 text-[12px] text-muted">用于连接官方工具，请妥善保管。</p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary h-8"
                    onClick={() =>
                      void syncKey()
                        .then(() => showToast('已同步 API Key', 'success'))
                        .catch((error: unknown) =>
                          showToast(toFriendlyError(error, '同步失败，请稍后重试。').message, 'error'),
                        )
                    }
                  >
                    <RefreshCw size={14} />
                    同步密钥
                  </button>
                </div>
                <div className="mt-4 rounded-lg border border-line bg-canvas px-3 py-2.5 font-mono text-[12px] text-ink">
                  {revealed ? apiKey || '尚未同步' : maskKey(apiKey)}
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="btn-secondary h-8" onClick={() => setRevealed((value) => !value)}>
                    {revealed ? <EyeOff size={14} /> : <Eye size={14} />}
                    {revealed ? '隐藏' : '显示'}
                  </button>
                  <button type="button" className="btn-secondary h-8" onClick={() => void copyKey()}>
                    <Copy size={14} />
                    复制
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </>
      )}

      {order ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6" onClick={() => setOrder(null)}>
          <div
            className="w-full max-w-[420px] rounded-2xl border border-line bg-card p-5 shadow-pop"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <AlipayBadge size={36} />
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">支付宝充值</h2>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {order.status === 'credited' ? '支付已完成，余额已更新。' : '请确认订单后完成支付。'}
                  </p>
                </div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setOrder(null)} title="关闭">
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-canvas px-4 py-3">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-muted">充值金额</span>
                <span className="tabular text-[20px] font-semibold text-ink">{formatUsd(order.amountUsd)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[13px]">
                <span className="text-muted">订单号</span>
                <span className="font-mono text-[12px] text-ink">{order.orderId}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[13px]">
                <span className="text-muted">支付方式</span>
                <span className="text-ink">支付宝</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[13px]">
                <span className="text-muted">状态</span>
                <span className={order.status === 'credited' ? 'text-emerald-600 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-300'}>
                  {order.status === 'credited' ? '已到账' : '待支付'}
                </span>
              </div>
            </div>

            {order.simulated ? (
              <p className="mt-3 text-[12px] leading-5 text-muted">
                {session?.mode === 'demo'
                  ? '当前为演示预览，已创建模拟支付宝订单。'
                  : '支付尚未配置完成，已创建模拟支付宝订单。'}
              </p>
            ) : (
              <p className="mt-3 text-[12px] leading-5 text-muted">订单已创建。完成支付宝付款后，点击刷新即可同步余额与充值记录。</p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setOrder(null)}>
                关闭
              </button>
              {order.payUrl && order.status !== 'credited' ? (
                <button type="button" className="btn-primary" onClick={() => void openExternal(order.payUrl as string)}>
                  打开支付宝收银台
                </button>
              ) : null}
              {order.simulated && session?.mode === 'demo' && order.status !== 'credited' ? (
                <button type="button" className="btn-primary" disabled={busy} onClick={() => void onCompleteDemoPay()}>
                  {busy ? '确认中…' : '模拟支付完成'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
