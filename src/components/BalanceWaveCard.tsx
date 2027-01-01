import type { ReactNode } from 'react';
import { useTheme } from '../context/ThemeContext';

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
  const { theme } = useTheme();
  const dark = theme === 'dark';

  return (
    <section className="relative min-h-[392px] overflow-hidden rounded-2xl border border-black/5 shadow-card dark:border-white/10">
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 320 420"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="qb-wave-sky" x1="0" y1="0" x2="0.15" y2="1">
            <stop offset="0%" stopColor={dark ? '#6E8496' : '#9AADC0'} />
            <stop offset="55%" stopColor={dark ? '#5C7386' : '#849AAD'} />
            <stop offset="100%" stopColor={dark ? '#4E6576' : '#73899C'} />
          </linearGradient>
          <linearGradient id="qb-wave-sand" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor={dark ? '#E4D3BE' : '#F4E7D6'} />
            <stop offset="55%" stopColor={dark ? '#D4C0A6' : '#E8D4BA'} />
            <stop offset="100%" stopColor={dark ? '#C4AE92' : '#D8C09E'} />
          </linearGradient>
          <linearGradient id="qb-wave-deep" x1="0" y1="0" x2="0.1" y2="1">
            <stop offset="0%" stopColor={dark ? '#243848' : '#2A4254'} />
            <stop offset="100%" stopColor={dark ? '#152430' : '#1B3040'} />
          </linearGradient>
          <linearGradient id="qb-wave-ink" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={dark ? '#14222C' : '#182A38'} />
            <stop offset="100%" stopColor={dark ? '#0C161E' : '#101C26'} />
          </linearGradient>
          <linearGradient id="qb-wave-sheen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
            <stop offset="38%" stopColor="rgba(255,255,255,0.05)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>
        <rect width="320" height="420" fill="url(#qb-wave-sky)" />
        <path
          d="M0 208 C 46 190, 78 242, 128 216 C 176 192, 214 162, 262 148 C 286 141, 304 144, 320 140 L 320 208 C 292 214, 268 208, 236 222 C 186 244, 142 280, 92 262 C 52 248, 24 230, 0 236 Z"
          fill="url(#qb-wave-sand)"
        />
        <path
          d="M0 236 C 24 230, 52 248, 92 262 C 142 280, 186 244, 236 222 C 268 208, 292 214, 320 208 L 320 420 L 0 420 Z"
          fill="url(#qb-wave-deep)"
        />
        <path
          d="M0 318 C 58 298, 108 340, 164 314 C 214 292, 258 310, 320 292 L 320 420 L 0 420 Z"
          fill="url(#qb-wave-ink)"
        />
        <path
          d="M0 208 C 46 190, 78 242, 128 216 C 176 192, 214 162, 262 148 C 286 141, 304 144, 320 140"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.2"
        />
        <rect width="320" height="420" fill="url(#qb-wave-sheen)" />
      </svg>

      <div className="relative flex h-full min-h-[392px] flex-col">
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

export function MethodIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:bg-sky-400/10 dark:text-sky-300">
      {children}
    </span>
  );
}
