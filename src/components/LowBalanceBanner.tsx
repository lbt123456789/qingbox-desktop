import { Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCny, isLowBalance } from '../lib/format';

export function LowBalanceBanner() {
  const { user, setPage } = useApp();
  if (!user || !isLowBalance(user.quota)) return null;

  return (
    <div className="flex items-center justify-between gap-3 border-b border-amber-500/20 bg-amber-500/10 px-8 py-2.5 dark:border-rose-400/20 dark:bg-rose-500/10">
      <div className="flex min-w-0 items-center gap-2 text-[13px] text-amber-800 dark:text-rose-100">
        <Wallet size={15} className="shrink-0" />
        <span className="truncate">当前余额仅剩 {formatCny(user.quota)}，余额用完时 Codex 将暂停响应</span>
      </div>
      <button
        type="button"
        className="inline-flex h-8 shrink-0 items-center rounded-lg bg-amber-600 px-3 text-[12px] font-medium text-white transition hover:bg-amber-700 dark:bg-rose-500 dark:hover:bg-rose-400"
        onClick={() => setPage('account')}
      >
        立即支付宝充值
      </button>
    </div>
  );
}
