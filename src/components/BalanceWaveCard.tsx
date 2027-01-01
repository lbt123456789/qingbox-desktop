import { WaveBackdrop } from './WaveBackdrop';

export function BalanceWaveCard({
  balanceLabel,
  afterLabel,
  ctaLabel,
  onCta,
  disabled,
}: {
  balanceLabel: string;
  afterLabel: string;
  ctaLabel: string;
  onCta: () => void;
  disabled?: boolean;
}) {
  return (
    <section className="relative min-h-[420px] overflow-hidden rounded-2xl border border-black/5 shadow-card dark:border-white/10">
      <WaveBackdrop />
      <div className="relative flex h-full min-h-[420px] flex-col">
        <div className="px-5 pt-5">
          <div className="text-[13px] font-medium text-white [text-shadow:0_1px_2px_rgba(15,23,32,0.28)]">
            当前余额
          </div>
          <div className="tabular mt-1.5 text-[40px] font-semibold leading-none tracking-tight text-white [text-shadow:0_1px_8px_rgba(15,23,32,0.22)]">
            {balanceLabel}
          </div>
        </div>

        <div className="mt-auto bg-gradient-to-t from-[#101c28]/90 via-[#101c28]/72 to-transparent px-4 pb-4 pt-10 backdrop-blur-[6px]">
          <div className="mb-3 flex items-center justify-between text-[13px]">
            <span className="text-white/80">充值后余额</span>
            <span className="tabular font-medium text-white">{afterLabel}</span>
          </div>
          <button
            type="button"
            onClick={onCta}
            disabled={disabled}
            className="flex h-11 w-full items-center justify-center rounded-xl bg-white text-[14px] font-medium text-slate-900 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </section>
  );
}
