import { WaveBackdrop } from './WaveBackdrop';

export function DashboardBalanceCard({
  balanceLabel,
  todaySpendLabel,
  onRecharge,
}: {
  balanceLabel: string;
  todaySpendLabel: string;
  onRecharge: () => void;
}) {
  return (
    <section className="relative min-h-[340px] overflow-hidden rounded-2xl border border-black/5 shadow-card dark:border-white/10">
      <WaveBackdrop />
      <div className="relative flex h-full min-h-[340px] flex-col">
        <div className="px-5 pt-5">
          <div className="text-[13px] font-medium text-white [text-shadow:0_1px_2px_rgba(15,23,32,0.28)]">
            当前余额
          </div>
          <div className="tabular mt-1.5 text-[40px] font-semibold leading-none tracking-tight text-white [text-shadow:0_1px_8px_rgba(15,23,32,0.22)]">
            {balanceLabel}
          </div>
          <div className="mt-3 inline-flex rounded-full bg-white/14 px-2.5 py-1 text-[12px] font-medium text-white/90 backdrop-blur-sm">
            今日消耗 <span className="tabular ml-1">{todaySpendLabel}</span>
          </div>
        </div>

        <div className="mt-auto bg-gradient-to-t from-[#101c28]/90 via-[#101c28]/72 to-transparent px-4 pb-4 pt-10 backdrop-blur-[6px]">
          <button
            type="button"
            onClick={onRecharge}
            className="flex h-11 w-full items-center justify-center rounded-xl bg-white text-[14px] font-medium text-slate-900 shadow-sm transition hover:bg-slate-50"
          >
            前往充值 →
          </button>
        </div>
      </div>
    </section>
  );
}
