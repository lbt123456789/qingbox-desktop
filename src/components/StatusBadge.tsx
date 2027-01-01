export function StatusBadge({
  status,
  label,
}: {
  status: 'green' | 'yellow' | 'red' | 'slate';
  label: string;
}) {
  const dot = {
    green: 'bg-accent-bright',
    yellow: 'bg-amber-400',
    red: 'bg-rose-500',
    slate: 'bg-faint',
  }[status];

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
