import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useDialogMotion } from '../shared/use-dialog-motion';
export function FeeDialog({
  title,
  children,
  footer,
  close,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  close: () => void;
}) {
  const { dialog, motion, dismiss } = useDialogMotion();
  useEffect(() => {
    const node = dialog.current!;
    const root = document.documentElement,
      old = root.style.overflow;
    const nested = !!node.parentElement?.closest('dialog');
    if (!nested) root.style.overflow = 'hidden';
    node.showModal();
    return () => {
      node.close();
      if (!nested) root.style.overflow = old;
    };
  }, [dialog]);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        dismiss(close);
      }}
      className={
        motion +
        'm-auto max-h-none w-[min(94vw,580px)] overflow-hidden rounded-3xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-sm'
      }
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b px-5 py-3">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-xl hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            aria-label="Close"
            onClick={() => dismiss(close)}
          >
            <X size={18} />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 text-sm sm:p-5">{children}</div>
        {footer && (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t bg-slate-50 p-4">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}
