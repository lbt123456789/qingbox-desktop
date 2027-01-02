export function StatusBadge({
  status,
  label,
}: {
  status: 'green' | 'yellow' | 'red' | 'slate';
  label: string;
}) {
  const tone = {
    green: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    yellow: 'border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-200',
    red: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    slate: 'border-line bg-canvas text-muted',
  }[status];
  const dot = {
    green: 'bg-emerald-500',
    yellow: 'bg-amber-500',
    red: 'bg-rose-500',
    slate: 'bg-faint',
  }[status];

  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
