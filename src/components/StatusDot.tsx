export function StatusDot({
  tone,
  label,
}: {
  tone: 'ok' | 'warn' | 'bad' | 'muted';
  label: string;
}) {
  const color = {
    ok: 'bg-accent-bright',
    warn: 'bg-amber-400',
    bad: 'bg-rose-500',
    muted: 'bg-faint',
  }[tone];

  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink">
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
      {label}
    </span>
  );
}
