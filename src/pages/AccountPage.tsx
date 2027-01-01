import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Circle,
  Copy,
  Eye,
  EyeOff,
  MessageCircle,
  RefreshCw,
  Ticket,
  Wallet,
  X,
} from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { BalanceWaveCard, MethodIcon } from '../components/BalanceWaveCard';
import { useApp } from '../context/AppContext';
import {
  formatQuota,
  formatQuotaDetail,
  formatShortDate,
  formatTime,
  formatUsd,
  logStatusLabel,
  maskKey,
} from '../lib/format';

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
    redeem,
    syncKey,
    refreshLogs,
    refreshAccount,
    refreshRecharges,
    showToast,
    session,
  } = useApp();

  const [amountChoice, setAmountChoice] = useState<AmountChoice>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [paymentId, setPaymentId] = useState<(typeof appConfig.paymentMethods)[number]['id']>(
    appConfig.paymentMethods[0].id,
  );
  const [tab, setTab] = useState<AccountTab>('recharges');
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [code, setCode] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const currentUsd = user ? user.quota / appConfig.quotaPerUnit : 0;
  const selectedUsd = useMemo(() => {
    if (amountChoice === 'custom') return parseCustomAmount(customAmount);
    return typeof amountChoice === 'number' ? amountChoice : null;
  }, [amountChoice, customAmount]);
  const afterUsd = currentUsd + (selectedUsd ?? 0);
  const payment = appConfig.paymentMethods.find((item) => item.id === paymentId) ?? appConfig.paymentMethods[0];

  const ctaLabel = !selectedUsd
    ? '请选择金额'
    : payment.id === 'redeem'
      ? `立即充值 ${formatUsd(selectedUsd, Number.isInteger(selectedUsd) ? 0 : 2)}`
      : '联系晴幼获取兑换码';

  useEffect(() => {
    if (!redeemOpen && !contactOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setRedeemOpen(false);
        setContactOpen(false);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [redeemOpen, contactOpen]);

  async function refreshAll() {
    setRefreshing(true);
    try {
      await Promise.all([refreshAccount(), refreshRecharges(), refreshLogs()]);
    } finally {
      setRefreshing(false);
    }
  }

  async function onRedeem(event: FormEvent) {
    event.preventDefault();
    if (!code.trim()) {
      showToast('请输入兑换码', 'error');
      return;
    }
    setBusy(true);
    try {
      const added = await redeem(code.trim());
      setCode('');
      setRedeemOpen(false);
      showToast(`充值成功，已增加 ${formatQuotaDetail(added)}`, 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '兑换失败', 'error');
    } finally {
      setBusy(false);
    }
  }

  function onCta() {
    if (!selectedUsd) {
      showToast('请先选择充值金额', 'error');
      return;
    }
    if (payment.id === 'redeem') {
      setRedeemOpen(true);
      return;
    }
    setContactOpen(true);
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

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(appConfig.support.email);
      showToast('客服邮箱已复制', 'success');
    } catch {
      showToast('复制失败，请手动选择后复制', 'error');
    }
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">余额充值</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-[13px] font-medium text-ink shadow-sm transition hover:bg-hover"
            onClick={() => setRedeemOpen(true)}
          >
            <Ticket size={15} strokeWidth={1.8} />
            使用充值码
          </button>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card text-muted shadow-sm transition hover:bg-hover hover:text-ink"
            title="刷新"
            onClick={() => void refreshAll()}
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <section className="rounded-2xl border border-line bg-card p-5 shadow-card">
          <h2 className="text-[13px] font-medium text-ink">充值金额</h2>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {appConfig.rechargeAmounts.map((amount) => {
              const active = amountChoice === amount;
              return (
                <button
                  key={amount}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAmountChoice(amount)}
                  className={`flex h-12 items-center justify-center rounded-2xl border text-[15px] font-medium tabular transition ${
                    active
                      ? 'border-accent bg-emerald-500/10 text-ink shadow-sm'
                      : 'border-line bg-canvas text-ink hover:bg-hover'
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
              className={`flex h-12 items-center justify-center rounded-2xl border text-[14px] font-medium transition ${
                amountChoice === 'custom'
                  ? 'border-accent bg-emerald-500/10 text-ink shadow-sm'
                  : 'border-line bg-canvas text-ink hover:bg-hover'
              }`}
            >
              自定义金额
            </button>
          </div>
          {amountChoice === 'custom' ? (
            <div className="mt-2.5">
              <input
                className="input h-11 rounded-xl"
                inputMode="decimal"
                placeholder="输入自定义金额，例如 80"
                value={customAmount}
                onChange={(event) => setCustomAmount(event.target.value.replace(/[^\d.]/g, ''))}
                autoFocus
              />
            </div>
          ) : null}

          <h2 className="mt-6 text-[13px] font-medium text-ink">支付方式</h2>
          <div className="mt-3 space-y-2.5">
            {appConfig.paymentMethods.map((method) => {
              const active = paymentId === method.id;
              return (
                <button
                  key={method.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPaymentId(method.id)}
                  className={`flex h-[52px] w-full items-center gap-3 rounded-xl border px-3.5 text-left transition ${
                    active
                      ? 'border-accent bg-emerald-500/10 shadow-sm'
                      : 'border-line bg-canvas hover:bg-hover'
                  }`}
                >
                  <MethodIcon>
                    {method.id === 'redeem' ? <Ticket size={15} /> : <Wallet size={15} />}
                  </MethodIcon>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{method.name}</span>
                  {active ? (
                    <CheckCircle2 size={18} className="shrink-0 text-accent" />
                  ) : (
                    <Circle size={18} className="shrink-0 text-faint" />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <BalanceWaveCard
          balanceLabel={user ? formatQuota(user.quota) : '--'}
          afterLabel={user ? formatUsd(afterUsd) : '--'}
          ctaLabel={ctaLabel}
          onCta={onCta}
        />
      </div>

      <section className="mt-6">
        <div className="mb-3 inline-flex rounded-xl border border-line bg-sidebar p-1">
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
              className={`h-8 rounded-lg px-3.5 text-[13px] font-medium transition ${
                tab === id ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'recharges' ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-card">
            {recharges.length === 0 ? (
              <div className="px-4 py-10 text-center text-[13px] text-muted">暂无充值记录，完成充值后将显示在这里。</div>
            ) : (
              recharges.map((record, index) => (
                <div
                  key={record.id}
                  className={`grid grid-cols-[88px_64px_minmax(0,1fr)_88px_88px_16px] items-center gap-3 px-4 py-3.5 ${
                    index < recharges.length - 1 ? 'border-b border-line' : ''
                  }`}
                >
                  <div className="text-[13px] text-muted">{formatShortDate(record.createdAt)}</div>
                  <div className="text-[13px] text-ink">{record.typeLabel}</div>
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-300">
                      <Ticket size={13} />
                    </span>
                    <span className="truncate text-[13px] text-ink">{record.method}</span>
                  </div>
                  <div className="tabular text-right text-[13px] font-medium text-ink">
                    {formatUsd(record.amountUsd)}
                  </div>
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
                  <ChevronRight size={15} className="text-faint" />
                </div>
              ))
            )}
          </div>
        ) : null}

        {tab === 'usage' ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-card">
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
          <div className="rounded-2xl border border-line bg-card p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[13px] font-medium text-ink">API Key</h2>
                <p className="mt-1 text-[12px] text-muted">用于接入官方工具，请妥善保管。</p>
              </div>
              <button
                type="button"
                className="btn-secondary h-8"
                onClick={() =>
                  void syncKey()
                    .then(() => showToast('已从服务同步 API Key', 'success'))
                    .catch((error: unknown) =>
                      showToast(error instanceof Error ? error.message : '同步失败', 'error'),
                    )
                }
              >
                <RefreshCw size={14} />
                从服务同步
              </button>
            </div>
            <div className="mt-4 rounded-xl border border-line bg-sidebar px-3 py-2.5 font-mono text-[12px] text-ink">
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

      {redeemOpen ? (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6"
          onClick={() => setRedeemOpen(false)}
        >
          <form
            className="w-full max-w-[420px] rounded-2xl border border-line bg-card p-5 shadow-pop"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => void onRedeem(event)}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">使用充值码</h2>
                <p className="mt-1 text-[13px] text-muted">输入兑换码后立即到账，余额会马上刷新。</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setRedeemOpen(false)} title="关闭">
                <X size={16} />
              </button>
            </div>
            <input
              className="input mt-4 h-11 rounded-xl"
              placeholder="输入兑换码"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoFocus
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setRedeemOpen(false)}>
                取消
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? '提交中…' : '立即充值'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {contactOpen ? (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6"
          onClick={() => setContactOpen(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-2xl border border-line bg-card p-5 shadow-pop"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">联系晴幼获取兑换码</h2>
                <p className="mt-1 text-[13px] leading-6 text-muted">{appConfig.support.rechargeGuide}</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setContactOpen(false)} title="关闭">
                <X size={16} />
              </button>
            </div>
            <div className="mt-4 space-y-2 rounded-xl border border-line bg-sidebar px-4 py-3 text-[13px]">
              <div className="flex items-center gap-2 text-ink">
                <MessageCircle size={15} className="text-muted" />
                微信：{appConfig.support.wechat}
              </div>
              <div className="text-ink">邮箱：{appConfig.support.email}</div>
              {selectedUsd ? (
                <div className="tabular text-muted">拟充值金额：{formatUsd(selectedUsd)}</div>
              ) : null}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => void copyEmail()}>
                <Copy size={14} />
                复制邮箱
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setContactOpen(false);
                  setRedeemOpen(true);
                }}
              >
                我已有兑换码
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
