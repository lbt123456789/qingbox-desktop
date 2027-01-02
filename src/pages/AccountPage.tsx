import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { AlipayBadge } from '../components/AlipayBadge';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { toFriendlyError } from '../lib/errors';
import {
  currencyLabel,
  formatAccountMoney,
  formatCnyAmount,
  formatQuota,
  formatShortDate,
  formatTime,
  logStatusLabel,
  maskKey,
} from '../lib/format';
import { isPreview } from '../lib/preview';
import { quoteRecharge, rechargeBonusUsd } from '../lib/recharge';
import { openExternal } from '../lib/tauri';
import type { AlipayOrder, PaymentStatus } from '../types';
import { DiagnosticsPage } from './DiagnosticsPage';

type AccountTab = 'orders' | 'usage' | 'apikey';
type AmountChoice = number | 'custom' | null;

function paymentStatusLabel(status: PaymentStatus): string {
  if (status === 'paying') return '支付中';
  if (status === 'credited') return '成功';
  if (status === 'failed') return '失败';
  if (status === 'canceled') return '已取消';
  return '待确认';
}

function paymentStatusClass(status: PaymentStatus): string {
  if (status === 'credited') return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
  if (status === 'failed' || status === 'canceled') return 'bg-rose-500/10 text-rose-700 dark:text-rose-300';
  return 'bg-amber-500/10 text-amber-700 dark:text-amber-300';
}

function parseCustomAmount(value: string): { amount: number | null; error: string | null } {
  const trimmed = value.trim();
  if (!trimmed) return { amount: null, error: '请输入充值金额' };
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return { amount: null, error: '请输入最多两位小数的数字金额' };
  const amount = Number(trimmed);
  if (!Number.isFinite(amount)) return { amount: null, error: '请输入有效金额' };
  if (amount < appConfig.rechargeCustomMin) {
    return { amount: null, error: `自定义金额不能低于 ${formatCnyAmount(appConfig.rechargeCustomMin)}` };
  }
  if (amount > appConfig.rechargeCustomMax) {
    return { amount: null, error: `自定义金额不能高于 ${formatCnyAmount(appConfig.rechargeCustomMax)}` };
  }
  return { amount, error: null };
}

export function AccountPage() {
  const {
    user,
    apiKey,
    logs,
    recharges,
    createAlipayOrder,
    completeAlipayOrder,
    updateAlipayOrderStatus,
    syncKey,
    refreshLogs,
    refreshAccount,
    refreshRecharges,
    showToast,
    session,
    accountSection,
    setAccountSection,
    authIssue,
    balanceError,
    paymentAvailable,
    reconnectAccount,
  } = useApp();

  const [amountChoice, setAmountChoice] = useState<AmountChoice>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [tab, setTab] = useState<AccountTab>('orders');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [order, setOrder] = useState<AlipayOrder | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const submittingRef = useRef(false);

  const customParsed = parseCustomAmount(customAmount);
  const selectedPayCny = useMemo(() => {
    if (amountChoice === 'custom') return customParsed.amount;
    return typeof amountChoice === 'number' ? amountChoice : null;
  }, [amountChoice, customParsed.amount]);

  const quote = selectedPayCny == null ? null : quoteRecharge(selectedPayCny);
  const feeAmount = appConfig.rechargeFeeAmount > 0 ? appConfig.rechargeFeeAmount : 0;
  const payAmount = quote == null ? null : quote.payCny + feeAmount;
  const creditAmount = quote?.creditUsd ?? null;
  const bonusAmount = quote?.bonusUsd ?? 0;
  const payment = appConfig.paymentMethods.find((item) => item.id === 'alipay') ?? appConfig.paymentMethods[0];
  const accountReady = Boolean(user) && !authIssue && !balanceError;
  const canRecharge = accountReady && paymentAvailable;
  const visibleRecharges = useMemo(() => {
    if (session?.mode === 'demo' && isPreview('paycancel')) {
      return [
        {
          id: 4,
          createdAt: Math.floor(Date.now() / 1000),
          typeLabel: '充值',
          method: '支付宝',
          amountUsd: 20,
          status: 'canceled' as const,
          orderId: 'ALI-DEMO-CANCEL',
        },
        ...recharges,
      ];
    }
    return recharges;
  }, [recharges, session?.mode]);

  const blockReason = authIssue
    ? '账号已失效。重新连接前不能充值，到账余额也无法使用。'
    : balanceError
      ? '余额加载失败。在重新确认余额前，暂不可充值。'
      : !paymentAvailable
        ? '支付暂不可用。当前无法提交充值，请稍后重试或联系客服。'
        : null;

  useEffect(() => {
    if (!order && !confirmOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        setConfirmOpen(false);
        if (order && order.status !== 'paying') setOrder(null);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, confirmOpen, order]);

  useEffect(() => {
    if (session?.mode !== 'demo') return;
    if (isPreview('paypending')) {
      setOrder({
        orderId: 'ALI-DEMO-10',
        recordId: 3,
        amountUsd: 10,
        simulated: true,
        status: 'pending',
      });
    }
    if (isPreview('paycancel')) {
      setOrder({
        orderId: 'ALI-DEMO-CANCEL',
        recordId: 4,
        amountUsd: 20,
        simulated: true,
        status: 'canceled',
      });
    }
  }, [session?.mode]);

  async function refreshAll() {
    setRefreshing(true);
    try {
      await Promise.all([refreshAccount(), refreshRecharges(), refreshLogs()]);
    } finally {
      setRefreshing(false);
    }
  }

  function openConfirm() {
    if (!canRecharge) {
      showToast(blockReason || '当前无法充值', 'error');
      return;
    }
    if (amountChoice === 'custom' && customParsed.error) {
      showToast(customParsed.error, 'error');
      return;
    }
    if (!quote) {
      showToast('请先选择充值金额', 'error');
      return;
    }
    setConfirmOpen(true);
  }

  async function submitPayment() {
    if (submittingRef.current || busy) return;
    if (!quote || !canRecharge) return;
    submittingRef.current = true;
    setBusy(true);
    try {
      const next = await createAlipayOrder(quote.creditUsd, quote.payCny);
      setConfirmOpen(false);
      setOrder(next);
      setTab('orders');
      if (next.payUrl) await openExternal(next.payUrl);
    } catch (error) {
      showToast(toFriendlyError(error, '创建支付宝订单失败，请稍后重试。').message, 'error');
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function markOrder(status: PaymentStatus) {
    if (!order || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    try {
      if (status === 'credited') {
        await completeAlipayOrder(order);
        setOrder({ ...order, status: 'credited' });
        showToast(`充值成功，已到账 ${formatAccountMoney(order.amountUsd)}`, 'success');
      } else {
        updateAlipayOrderStatus(order, status);
        setOrder({ ...order, status });
      }
    } catch (error) {
      showToast(toFriendlyError(error, '更新订单状态失败，请稍后重试。').message, 'error');
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function refreshOrderStatus() {
    if (!order) return;
    setBusy(true);
    try {
      await refreshAll();
      const matched = recharges.find((record) => record.id === order.recordId || record.orderId === order.orderId);
      if (matched) setOrder({ ...order, status: matched.status });
      showToast('已刷新订单状态', 'success');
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

  const accountStatus = authIssue
    ? '账号失效'
    : balanceError
      ? '余额加载失败'
      : !paymentAvailable
        ? '支付暂不可用'
        : session?.mode === 'demo'
          ? '演示预览'
          : '账户正常';

  return (
    <div>
      <PageHeader
        title="账户"
        subtitle="查看余额并完成充值。支付前请确认金额和币种。"
        action={
          accountSection === 'usage' ? (
            <button type="button" className="icon-btn" title="刷新" onClick={() => void refreshAll()}>
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            </button>
          ) : null
        }
      />

      <div className="mb-4 inline-flex rounded-lg border border-line bg-sidebar p-1">
        {(
          [
            ['usage', '充值'],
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

      {accountSection === 'help' ? (
        <DiagnosticsPage embedded />
      ) : (
        <>
          <section className="border-b border-line pb-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-[12px] text-muted">当前余额</div>
                <div className="tabular mt-1 text-[32px] font-semibold tracking-tight text-ink">
                  {user && !balanceError ? formatQuota(user.quota) : '--'}
                </div>
                <div className="mt-1 text-[13px] text-muted">币种：{currencyLabel()}</div>
              </div>
              <div className="text-right">
                <div className="text-[12px] text-muted">账户状态</div>
                <div className="mt-1 text-[14px] font-medium text-ink">{accountStatus}</div>
                <div className="mt-1 text-[12px] text-muted">
                  {canRecharge ? '当前可以充值，支付成功后即可使用到账余额。' : '当前不可充值，到账前请先恢复账户或支付状态。'}
                </div>
              </div>
            </div>
          </section>

          {blockReason ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-3">
              <p className="text-[13px] text-ink">{blockReason}</p>
              <div className="flex gap-2">
                <button type="button" className="btn-secondary h-8" onClick={() => void refreshAll()}>
                  重试
                </button>
                {authIssue ? (
                  <button type="button" className="btn-secondary h-8" onClick={reconnectAccount}>
                    重新连接
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,1fr)]">
            <section>
              <h2 className="text-[14px] font-medium text-ink">选择金额</h2>
              <p className="mt-1 text-[12px] text-muted">支付金额为人民币，到账金额为账户余额。请选择固定档位，或输入自定义金额。</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {appConfig.rechargeTiers.map((tier) => {
                  const active = amountChoice === tier.payCny;
                  const bonus = rechargeBonusUsd(tier);
                  return (
                    <button
                      key={tier.payCny}
                      type="button"
                      aria-pressed={active}
                      disabled={!canRecharge || busy}
                      onClick={() => setAmountChoice(tier.payCny)}
                      className={`relative overflow-hidden rounded-xl border px-3 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        active ? 'border-accent bg-emerald-500/10' : 'border-line bg-canvas hover:bg-hover'
                      }`}
                    >
                      {bonus > 0 ? (
                        <span className="absolute right-0 top-0 rounded-bl-xl rounded-tr-xl bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                          送 {formatAccountMoney(bonus, Number.isInteger(bonus) ? 0 : 2)}
                        </span>
                      ) : null}
                      <div className="tabular text-[18px] font-semibold tracking-tight text-ink">
                        {formatCnyAmount(tier.payCny, Number.isInteger(tier.payCny) ? 0 : 2)}
                      </div>
                      <div className="mt-1 text-[12px] text-muted">
                        到账 {formatAccountMoney(tier.creditUsd, Number.isInteger(tier.creditUsd) ? 0 : 2)}
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={amountChoice === 'custom'}
                  disabled={!canRecharge || busy}
                  onClick={() => setAmountChoice('custom')}
                  className={`flex min-h-[74px] items-center justify-center rounded-xl border text-[14px] font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    amountChoice === 'custom' ? 'border-accent bg-emerald-500/10 text-ink' : 'border-line bg-canvas text-ink hover:bg-hover'
                  }`}
                >
                  自定义金额
                </button>
              </div>
              {amountChoice === 'custom' ? (
                <div className="mt-3">
                  <input
                    className="input"
                    inputMode="decimal"
                    placeholder={`输入 ${formatCnyAmount(appConfig.rechargeCustomMin, 0)} 至 ${formatCnyAmount(appConfig.rechargeCustomMax, 0)} 之间的金额`}
                    value={customAmount}
                    disabled={!canRecharge || busy}
                    onChange={(event) => setCustomAmount(event.target.value.replace(/[^\d.]/g, ''))}
                  />
                  {customAmount && customParsed.error ? (
                    <p className="mt-1.5 text-[12px] text-rose-600 dark:text-rose-300">{customParsed.error}</p>
                  ) : (
                    <p className="mt-1.5 text-[12px] text-muted">
                      可输入 {formatCnyAmount(appConfig.rechargeCustomMin)} 至 {formatCnyAmount(appConfig.rechargeCustomMax)}，最多两位小数。
                      {quote && amountChoice === 'custom' && customParsed.amount != null
                        ? ` 预计到账 ${formatAccountMoney(quote.creditUsd)}。`
                        : ''}
                    </p>
                  )}
                </div>
              ) : null}

              <h2 className="mt-6 text-[14px] font-medium text-ink">支付方式</h2>
              <div className="mt-3 flex h-12 items-center gap-3 rounded-lg border border-line bg-canvas px-3">
                <AlipayBadge />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{payment.name}</span>
                <span className="text-[12px] text-muted">当前仅支持支付宝</span>
              </div>
            </section>

            <section className="lg:border-l lg:border-line lg:pl-6">
              <h2 className="text-[14px] font-medium text-ink">支付摘要</h2>
              <dl className="mt-3 space-y-2 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">支付金额</dt>
                  <dd className="tabular font-medium text-ink">{payAmount == null ? '--' : formatCnyAmount(payAmount)}</dd>
                </div>
                {bonusAmount > 0 ? (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">赠送金额</dt>
                    <dd className="tabular font-medium text-emerald-700 dark:text-emerald-300">+{formatAccountMoney(bonusAmount)}</dd>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">到账金额</dt>
                  <dd className="tabular font-medium text-ink">{creditAmount == null ? '--' : formatAccountMoney(creditAmount)}</dd>
                </div>
                {feeAmount > 0 ? (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">手续费</dt>
                    <dd className="tabular font-medium text-ink">{formatCnyAmount(feeAmount)}</dd>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">支付方式</dt>
                  <dd className="text-ink">支付宝</dd>
                </div>
              </dl>
              <button
                type="button"
                className="btn-primary mt-5 h-10 w-full"
                onClick={openConfirm}
                disabled={!canRecharge || busy || !quote}
              >
                {busy ? '正在提交…' : canRecharge ? '确认充值信息' : '当前不可充值'}
              </button>
            </section>
          </div>

          <section className="mt-8 border-t border-line pt-5">
            <h2 className="text-[14px] font-medium text-ink">充值说明</h2>
            <ul className="mt-2 space-y-1.5 text-[12px] leading-5 text-muted">
              <li>到账时间：{appConfig.support.creditTime}</li>
              <li>退款规则：{appConfig.support.refundPolicy}</li>
              <li>支付失败或延迟到账：{appConfig.support.delayedPayment}</li>
              <li>客服邮箱：{appConfig.support.email}</li>
            </ul>
          </section>

          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[14px] font-medium text-ink">订单记录</h2>
              <div className="inline-flex rounded-lg border border-line bg-sidebar p-1">
                {(
                  [
                    ['orders', '订单记录'],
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
            </div>

            {tab === 'orders' ? (
              <div className="overflow-hidden rounded-lg border border-line">
                {visibleRecharges.length === 0 ? (
                  <div className="px-4 py-10 text-center text-[13px] text-muted">暂无订单记录，完成充值后将显示在这里。</div>
                ) : (
                  visibleRecharges.map((record, index) => (
                    <div
                      key={record.id}
                      className={`grid grid-cols-[88px_minmax(0,1fr)_120px_88px] items-center gap-3 px-4 py-3 ${
                        index < visibleRecharges.length - 1 ? 'border-b border-line' : ''
                      }`}
                    >
                      <div className="text-[13px] text-muted">{formatShortDate(record.createdAt)}</div>
                      <div className="min-w-0">
                        <div className="truncate text-[13px] text-ink">{record.method}</div>
                        <div className="truncate font-mono text-[11px] text-muted">{record.orderId || `订单 ${record.id}`}</div>
                      </div>
                      <div className="tabular text-right text-[13px] font-medium text-ink">{formatAccountMoney(record.amountUsd)}</div>
                      <div className="flex justify-end">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[12px] ${paymentStatusClass(record.status)}`}>
                          {paymentStatusLabel(record.status)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : null}

            {tab === 'usage' ? (
              <div className="overflow-hidden rounded-lg border border-line">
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
              <div className="rounded-lg border border-line p-5">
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

      {confirmOpen && quote != null && payAmount != null && creditAmount != null ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6" onClick={() => !busy && setConfirmOpen(false)}>
          <div className="w-full max-w-[420px] rounded-2xl border border-line bg-card p-5 shadow-pop" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">确认充值信息</h2>
                <p className="mt-1 text-[13px] text-muted">请核对支付金额和到账金额后再提交支付。</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setConfirmOpen(false)} title="关闭" disabled={busy}>
                <X size={16} />
              </button>
            </div>
            <dl className="mt-4 space-y-2 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">支付金额</dt>
                <dd className="tabular font-medium text-ink">{formatCnyAmount(payAmount)}</dd>
              </div>
              {bonusAmount > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">赠送金额</dt>
                  <dd className="tabular font-medium text-emerald-700 dark:text-emerald-300">+{formatAccountMoney(bonusAmount)}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">到账金额</dt>
                <dd className="tabular font-medium text-ink">{formatAccountMoney(creditAmount)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">支付方式</dt>
                <dd className="text-ink">支付宝</dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setConfirmOpen(false)} disabled={busy}>
                返回修改
              </button>
              <button type="button" className="btn-primary" onClick={() => void submitPayment()} disabled={busy}>
                {busy ? '正在提交…' : '确认并支付'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {order ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6">
          <div className="w-full max-w-[440px] rounded-2xl border border-line bg-card p-5 shadow-pop">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <AlipayBadge size={36} />
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">支付宝充值</h2>
                  <p className="mt-0.5 text-[13px] text-muted">{paymentStatusLabel(order.status)}</p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setOrder(null)}
                title="关闭"
                disabled={busy || order.status === 'paying'}
              >
                <X size={16} />
              </button>
            </div>

            <dl className="mt-4 space-y-2 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">支付金额</dt>
                <dd className="tabular font-medium text-ink">
                  {order.payCny != null ? formatCnyAmount(order.payCny) : formatAccountMoney(order.amountUsd)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">到账金额</dt>
                <dd className="tabular font-medium text-ink">{formatAccountMoney(order.amountUsd)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">订单号</dt>
                <dd className="font-mono text-[12px] text-ink">{order.orderId}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">状态</dt>
                <dd className="text-ink">{paymentStatusLabel(order.status)}</dd>
              </div>
            </dl>

            <p className="mt-3 text-[12px] leading-5 text-muted">
              {order.status === 'paying'
                ? '订单已创建，正在等待支付结果。请勿重复提交。'
                : order.status === 'pending'
                  ? '支付结果尚未确认。请刷新订单状态；如仍未到账，请联系客服并提供订单号。'
                  : order.status === 'credited'
                    ? '支付成功，余额已更新。'
                    : order.status === 'canceled'
                      ? '你已取消本次支付，账户余额不会变化。'
                      : '本次支付未完成。可重新发起充值，或联系客服并提供订单号。'}
            </p>

            {order.simulated && session?.mode === 'demo' ? (
              <p className="mt-2 text-[12px] leading-5 text-muted">当前为演示预览，以下操作用于查看支付状态，不会产生真实扣款。</p>
            ) : null}

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {order.status === 'pending' || order.status === 'paying' ? (
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => void refreshOrderStatus()}>
                  刷新订单状态
                </button>
              ) : null}
              {order.simulated && session?.mode === 'demo' && (order.status === 'paying' || order.status === 'pending') ? (
                <>
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => void markOrder('canceled')}>
                    取消支付
                  </button>
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => void markOrder('failed')}>
                    标记失败
                  </button>
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => void markOrder('pending')}>
                    结果延迟
                  </button>
                  <button type="button" className="btn-primary" disabled={busy} onClick={() => void markOrder('credited')}>
                    {busy ? '确认中…' : '模拟支付完成'}
                  </button>
                </>
              ) : (
                <button type="button" className="btn-secondary" onClick={() => setOrder(null)}>
                  关闭
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
