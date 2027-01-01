import { CheckCircle2, CircleAlert, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? CircleAlert : Info;
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50">
      <div className="flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-2 text-[13px] text-ink shadow-pop">
        <Icon size={15} className={toast.tone === 'error' ? 'text-rose-500' : 'text-accent'} />
        {toast.message}
      </div>
    </div>
  );
}
