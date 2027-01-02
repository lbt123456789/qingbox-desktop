function OfficialToolIcon({
  src,
  size,
  alt,
  className,
}: {
  src: string;
  size: number;
  alt: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 overflow-hidden rounded-xl ${className ?? 'border border-black/10 bg-white dark:border-white/15'}`}
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt={alt}
        width={size}
        height={size}
        draggable={false}
        className="h-full w-full object-cover"
      />
    </span>
  );
}

export function CodexBadge({ size = 44 }: { size?: number }) {
  return (
    <OfficialToolIcon
      src="/icons/codex.svg"
      size={size}
      alt="Codex"
      className="border border-black/10 bg-white dark:border-transparent"
    />
  );
}

export function DshBadge({ size = 44 }: { size?: number }) {
  return <OfficialToolIcon src="/icons/deepseek-harness.png" size={size} alt="DeepSeek Harness" />;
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
