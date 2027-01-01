import { FormEvent, useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { formatQuota, formatQuotaDetail, formatTime, logStatusLabel, maskKey } from '../lib/format';

export function AccountPage() {
  const { user, apiKey, logs, redeem, syncKey, refreshLogs, refreshAccount, showToast, session } = useApp();
  const [code, setCode] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);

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
      showToast(`充值成功，已增加 ${formatQuotaDetail(added)}`, 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '兑换失败', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function copyKey() {
    if (!apiKey) {
      showToast('请先同步 API Key', 'error');
      return;
    }
    await navigator.clipboard.writeText(apiKey);
    showToast('API Key 已复制', 'success');
  }

  return (
    <div>
      <PageHeader
        title="账户与充值"
        subtitle="查看余额、管理 API Key，并使用兑换码完成充值。"
        action={
          <button type="button" className="btn-secondary" onClick={() => void refreshAccount()}>
            <RefreshCw size={14} />
            刷新
          </button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-4">
        <section className="card p-5">
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-bright" />
            当前余额
          </div>
          <div className="tabular mt-2 text-[32px] font-semibold tracking-tight text-ink">
            {user ? formatQuota(user.quota) : '--'}
          </div>
          <div className="mt-1 text-[12px] text-faint">{user ? formatQuotaDetail(user.quota) : ''}</div>
          <div className="mt-5 text-[12px] text-muted">已用 {user ? formatQuota(user.usedQuota) : '--'}</div>
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-medium text-ink">API Key</h2>
            <button
              type="button"
              className="btn-ghost"
              onClick={() =>
                void syncKey()
                  .then(() => showToast('已从服务同步 API Key', 'success'))
                  .catch((error: unknown) => showToast(error instanceof Error ? error.message : '同步失败', 'error'))
              }
            >
              <RefreshCw size={14} />
              同步
            </button>
          </div>
          <div className="mt-3 rounded-lg border border-line bg-sidebar px-3 py-2.5 font-mono text-[12px] text-ink">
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
        </section>
      </div>

      <form className="card mb-4 flex items-center gap-2 p-3" onSubmit={(event) => void onRedeem(event)}>
        <input className="input" placeholder="输入兑换码" value={code} onChange={(e) => setCode(e.target.value)} />
        <button type="submit" className="btn-primary shrink-0" disabled={busy}>
          {busy ? '提交中…' : '充值'}
        </button>
      </form>

      <section className="card mb-5 overflow-hidden">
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
      </section>

      <div className="mb-3 flex items-end justify-between">
        <h2 className="text-[13px] font-medium text-ink">套餐参考</h2>
        <p className="text-[12px] text-faint">仅供参考，实际方案以客服说明为准。</p>
      </div>
      <div className="mb-4 grid grid-cols-3 gap-3">
        {appConfig.plans.map((plan) => (
          <div
            key={plan.id}
            className={`card relative p-4 ${plan.featured ? 'border-accent' : ''}`}
          >
            {plan.featured ? (
              <span className="absolute right-3 top-3 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                推荐
              </span>
            ) : null}
            <div className="text-[12px] text-muted">{plan.name}</div>
            <div className="tabular mt-2 text-[22px] font-semibold text-ink">{plan.price}</div>
            <div className="mt-1 text-[12px] text-faint">{plan.quotaLabel}</div>
            <ul className="mt-3 space-y-1.5 text-[12px] text-muted">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <section className="flex items-center justify-between gap-4 rounded-xl border border-line bg-sidebar px-4 py-3">
        <div>
          <div className="text-[13px] font-medium text-ink">获取兑换码 / 联系晴幼</div>
          <div className="mt-1 text-[12px] text-muted">{appConfig.support.rechargeGuide}</div>
        </div>
        <div className="shrink-0 text-right text-[12px] text-muted">
          <div>微信：{appConfig.support.wechat}</div>
          <div className="mt-1">{appConfig.support.email}</div>
        </div>
      </section>
    </div>
  );
}
