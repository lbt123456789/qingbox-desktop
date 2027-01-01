import type { ReactNode } from 'react';

const COVERS: Record<
  string,
  {
    light: string;
    dark: string;
    art: ReactNode;
  }
> = {
  'review-return-analysis': {
    light: 'from-[#f6e4d4] via-[#f3d5d0] to-[#efc9c4]',
    dark: 'dark:from-[#3a2a24] dark:via-[#3a2728] dark:to-[#322428]',
    art: (
      <svg viewBox="0 0 240 112" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M0 78 C36 62, 58 88, 92 70 C128 50, 150 74, 188 58 C210 48, 226 54, 240 46" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
        <path d="M0 92 C40 80, 70 98, 108 84 C146 70, 176 90, 240 72" fill="none" stroke="rgba(180,83,70,0.28)" strokeWidth="1.5" />
        <g fill="rgba(255,255,255,0.35)">
          <rect x="168" y="28" width="8" height="28" rx="2" />
          <rect x="182" y="20" width="8" height="36" rx="2" />
          <rect x="196" y="34" width="8" height="22" rx="2" />
        </g>
      </svg>
    ),
  },
  'listing-copy-pack': {
    light: 'from-[#d9f3ea] via-[#d4efe8] to-[#cfe8e4]',
    dark: 'dark:from-[#1b3330] dark:via-[#1a302e] dark:to-[#18302c]',
    art: (
      <svg viewBox="0 0 240 112" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect x="148" y="24" width="62" height="42" rx="8" fill="rgba(255,255,255,0.38)" />
        <rect x="160" y="38" width="62" height="42" rx="8" fill="rgba(255,255,255,0.28)" />
        <rect x="172" y="52" width="48" height="28" rx="7" fill="rgba(16,185,129,0.18)" />
        <path d="M24 78 H96" stroke="rgba(15,118,110,0.22)" strokeWidth="2" />
        <path d="M24 88 H72" stroke="rgba(15,118,110,0.16)" strokeWidth="2" />
      </svg>
    ),
  },
  'invoice-contract-sort': {
    light: 'from-[#e4e7f2] via-[#dde2ef] to-[#d5dced]',
    dark: 'dark:from-[#232838] dark:via-[#222736] dark:to-[#1f2534]',
    art: (
      <svg viewBox="0 0 240 112" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect x="156" y="18" width="54" height="72" rx="6" fill="rgba(255,255,255,0.42)" />
        <path d="M166 36 H200 M166 48 H196 M166 60 H190 M166 72 H198" stroke="rgba(71,85,105,0.35)" strokeWidth="2" />
        <rect x="28" y="30" width="46" height="58" rx="6" fill="rgba(255,255,255,0.22)" />
        <path d="M38 46 H64 M38 58 H60 M38 70 H62" stroke="rgba(71,85,105,0.28)" strokeWidth="2" />
      </svg>
    ),
  },
  'resume-by-jd': {
    light: 'from-[#dceaf8] via-[#d5e4f6] to-[#cddcf3]',
    dark: 'dark:from-[#1c2a3c] dark:via-[#1b293a] dark:to-[#1a2738]',
    art: (
      <svg viewBox="0 0 240 112" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx="188" cy="40" r="16" fill="rgba(255,255,255,0.4)" />
        <path d="M168 78 C172 62, 204 62, 208 78" fill="rgba(255,255,255,0.28)" />
        <path d="M28 40 H118 M28 54 H104 M28 68 H112" stroke="rgba(37,99,235,0.22)" strokeWidth="2" />
        <rect x="28" y="80" width="36" height="8" rx="4" fill="rgba(37,99,235,0.16)" />
      </svg>
    ),
  },
  'literature-matrix': {
    light: 'from-[#ece4f6] via-[#e6ddf3] to-[#ddd4ef]',
    dark: 'dark:from-[#2c2438] dark:via-[#2a2336] dark:to-[#272033]',
    art: (
      <svg viewBox="0 0 240 112" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M156 28 H206 V84 H156 Z" fill="rgba(255,255,255,0.28)" />
        <path d="M164 28 V84" stroke="rgba(109,40,217,0.22)" strokeWidth="2" />
        <g stroke="rgba(109,40,217,0.2)" strokeWidth="1.5">
          <path d="M28 36 H120 M28 52 H120 M28 68 H120 M28 84 H120" />
          <path d="M52 28 V92 M84 28 V92" />
        </g>
      </svg>
    ),
  },
  'experiment-analysis': {
    light: 'from-[#d7f1f2] via-[#d3efea] to-[#ccebe4]',
    dark: 'dark:from-[#1a3032] dark:via-[#1a302e] dark:to-[#18302c]',
    art: (
      <svg viewBox="0 0 240 112" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M24 84 H216" stroke="rgba(15,118,110,0.2)" strokeWidth="1.5" />
        <path d="M24 84 C48 84, 56 46, 84 52 C112 58, 124 28, 152 36 C176 42, 188 64, 216 40" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2.2" />
        <path d="M24 84 C52 80, 70 68, 96 70 C128 72, 150 50, 216 58" fill="none" stroke="rgba(13,148,136,0.35)" strokeWidth="1.6" />
        <circle cx="152" cy="36" r="3.5" fill="rgba(255,255,255,0.85)" />
      </svg>
    ),
  },
};

export function ScenarioCover({
  scenarioId,
  icon,
  category,
}: {
  scenarioId: string;
  icon: ReactNode;
  category: string;
}) {
  const cover = COVERS[scenarioId] ?? COVERS['listing-copy-pack'];

  return (
    <div className={`relative h-28 overflow-hidden bg-gradient-to-br ${cover.light} ${cover.dark}`}>
      <div className="absolute inset-0 opacity-70 dark:opacity-50">{cover.art}</div>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.18),transparent_46%)] dark:bg-[linear-gradient(180deg,rgba(255,255,255,0.04),transparent_50%)]" />
      <div className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl border border-white/70 bg-white/90 text-slate-700 shadow-sm dark:border-white/10 dark:bg-[#1c2430] dark:text-slate-100">
        {icon}
      </div>
      <span className="absolute right-3 top-3 rounded-full border border-white/60 bg-white/75 px-2.5 py-1 text-[11px] font-medium text-slate-600 backdrop-blur-sm dark:border-white/10 dark:bg-black/25 dark:text-slate-200">
        {category}
      </span>
    </div>
  );
}

export const MATERIAL_ACCENTS: Record<string, string> = {
  'detail-page-copy': 'bg-[#e8b089]',
  'monthly-reconcile': 'bg-[#7d9b8a]',
  'contract-checklist': 'bg-[#8b95b2]',
  'star-resume': 'bg-[#7ea0c8]',
  'literature-template': 'bg-[#a894c4]',
  'hook-script-library': 'bg-[#6eaea8]',
};
