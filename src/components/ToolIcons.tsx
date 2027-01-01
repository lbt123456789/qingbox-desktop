export function CodexBadge({ size = 42 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#111827] text-white dark:bg-[#0B0D12]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="none">
        <path d="M8 7.5 4.5 12 8 16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 7.5 19.5 12 16 16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13.2 6.5 10.8 17.5" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function DshBadge({ size = 42 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#1D4E89] text-white"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
        <path
          d="M5 14.5c1.8 3.2 5 5 8.4 4.4 3.2-.6 5.4-3.2 5.6-6.3.2-2.6-1.2-4.8-3.4-5.8"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path d="M8.2 8.2c.4-2.2 2.2-3.8 4.6-3.8 1.6 0 3 .7 3.9 1.9" stroke="#93C5FD" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="15.6" cy="11.2" r="1.1" fill="currentColor" />
      </svg>
    </span>
  );
}

export function ClaudeBadge({ size = 42 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#C2410C] text-white"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none">
        <path d="M12 3.5v17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M5.2 7.2 18.8 16.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M18.8 7.2 5.2 16.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}
