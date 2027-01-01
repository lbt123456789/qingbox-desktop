import { FormEvent, useState } from 'react';
import { appConfig } from '../config/appConfig';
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">账户与充值</h1>
        <p className="mt-1 text-sm text-slate-500">查看余额、管理 API Key，并使用兑换码完成充值。</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="card bg-gradient-to-br from-brand-600 to-brand-700 text-white">
          <div className="text-sm text-emerald-50">当前余额</div>
          <div className="mt-3 text-4xl font-semibold">{user ? formatQuota(user.quota) : '--'}</div>
          <div className="mt-2 text-sm text-emerald-50">{user ? formatQuotaDetail(user.quota) : ''}</div>
          <div className="mt-6 text-sm text-emerald-50">已用 {user ? formatQuota(user.usedQuota) : '--'}</div>
        </div>
        <div className="card">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">API Key</h2>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() =>
                void syncKey()
                  .then(() => showToast('已从服务同步 API Key', 'success'))
                  .catch((error: unknown) => showToast(error instanceof Error ? error.message : '同步失败', 'error'))
              }
            >
              从服务同步
            </button>
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 font-mono text-sm text-slate-700">
            {revealed ? apiKey || '尚未同步' : maskKey(apiKey)}
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-secondary" onClick={() => setRevealed((value) => !value)}>
              {revealed ? '隐藏' : '显示'}
            </button>
            <button type="button" className="btn-primary" onClick={() => void copyKey()}>
              复制
            </button>
          </div>
        </div>
      </div>

      <form className="card" onSubmit={(event) => void onRedeem(event)}>
        <h2 className="text-base font-semibold">兑换码充值</h2>
        <p className="mt-1 text-sm text-slate-500">输入兑换码后立即刷新余额。演示预览会模拟充值成功。</p>
        <div className="mt-4 flex gap-3">
          <input className="input" placeholder="请输入兑换码" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" className="btn-primary shrink-0" disabled={busy}>
            {busy ? '提交中…' : '立即充值'}
          </button>
        </div>
      </form>

      <div className="card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">消费明细</h2>
          <button type="button" className="btn-secondary" onClick={() => void refreshLogs()}>
            刷新
          </button>
        </div>
        {logs.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
            {session?.mode === 'demo' ? '暂无演示明细' : '暂无消费记录，完成第一次调用后将显示在这里。'}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-100">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">时间</th>
                  <th className="px-4 py-3 font-medium">模型</th>
                  <th className="px-4 py-3 font-medium">输入 Token</th>
                  <th className="px-4 py-3 font-medium">输出 Token</th>
                  <th className="px-4 py-3 font-medium">消耗</th>
                  <th className="px-4 py-3 font-medium">状态</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-slate-600">{formatTime(log.createdAt)}</td>
                    <td className="px-4 py-3">{log.modelName}</td>
                    <td className="px-4 py-3">{log.promptTokens}</td>
                    <td className="px-4 py-3">{log.completionTokens}</td>
                    <td className="px-4 py-3">{formatQuota(log.quota)}</td>
                    <td className="px-4 py-3">{logStatusLabel(log.type)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-base font-semibold">套餐参考</h2>
        <p className="mb-4 text-sm text-slate-500">以下套餐仅供参考，实际方案以客服说明为准。</p>
        <div className="grid grid-cols-3 gap-4">
          {appConfig.plans.map((plan) => (
            <div key={plan.id} className={`card ${plan.featured ? 'ring-2 ring-brand-200' : ''}`}>
              <div className="text-sm text-slate-500">{plan.name}</div>
              <div className="mt-2 text-2xl font-semibold">{plan.price}</div>
              <div className="mt-1 text-xs text-gold-600">{plan.quotaLabel}</div>
              <ul className="mt-4 space-y-2 text-sm text-slate-600">
                {plan.features.map((feature) => (
                  <li key={feature}>· {feature}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 className="text-base font-semibold">获取兑换码 / 联系晴幼</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">{appConfig.support.rechargeGuide}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-slate-50 px-4 py-3">微信：{appConfig.support.wechat}</div>
          <div className="rounded-xl bg-slate-50 px-4 py-3">邮箱：{appConfig.support.email}</div>
        </div>
        <button type="button" className="btn-secondary mt-4" onClick={() => void refreshAccount()}>
          刷新账户信息
        </button>
      </div>
    </div>
  );
}
