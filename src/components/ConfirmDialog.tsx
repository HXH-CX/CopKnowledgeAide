import { X } from 'lucide-react';
import { cn } from '../lib/cn';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = '确认',
  cancelLabel = '取消',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(15,23,42,0.45)] px-4 py-4 sm:px-6"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-card sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <button
            type="button"
            aria-label="关闭"
            onClick={onCancel}
            className="rounded-md p-1 text-ink-secondary transition-colors hover:bg-bg hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button type="button" onClick={onCancel} className={cn(SECONDARY_BTN, 'w-full sm:w-auto')}>
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} className={cn(PRIMARY_BTN, 'w-full sm:w-auto', danger && 'bg-danger hover:opacity-90')}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
