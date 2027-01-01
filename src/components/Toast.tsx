import { useApp } from '../context/AppContext';

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  const tone =
    toast.tone === 'success'
      ? 'border-brand-200 bg-brand-50 text-brand-800'
      : toast.tone === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-700'
        : 'border-slate-200 bg-white text-slate-700';
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50">
      <div className={`rounded-xl border px-4 py-3 text-sm shadow-card ${tone}`}>{toast.message}</div>
    </div>
  );
}
