export function StatusBadge({
  status,
  label,
}: {
  status: 'green' | 'yellow' | 'red' | 'slate';
  label: string;
}) {
  const styles = {
    green: 'bg-brand-50 text-brand-700 ring-brand-100',
    yellow: 'bg-amber-50 text-amber-700 ring-amber-100',
    red: 'bg-rose-50 text-rose-700 ring-rose-100',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  }[status];
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${styles}`}>
      {label}
    </span>
  );
}
