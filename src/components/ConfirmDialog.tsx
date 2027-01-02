import { useEffect, type ReactNode } from 'react';

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = '取消',
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  return (
    <div className="modal-backdrop z-[60]" onClick={() => !busy && onClose()}>
      <div className="surface w-full max-w-md overflow-hidden" onClick={(event) => event.stopPropagation()}>
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
        </div>
        <div className="space-y-4 px-5 py-5">
          <div className="text-[13px] leading-6 text-muted">{children}</div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>
              {cancelLabel}
            </button>
            <button
              type="button"
              className={danger ? 'btn-primary bg-rose-700 hover:bg-rose-800' : 'btn-primary'}
              disabled={busy}
              onClick={onConfirm}
            >
              {busy ? '请稍候…' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
