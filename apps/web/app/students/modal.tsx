import { useEffect, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { primary, subtle } from './admission-fields';
import { ValidatedForm } from '../shared/feedback';
import { useDialogMotion } from '../shared/use-dialog-motion';
export function Modal({
  danger = false,
  title,
  children,
  busy,
  close,
  button,
  submit,
}: {
  danger?: boolean;
  title: string;
  children: ReactNode;
  busy: boolean;
  close: () => void;
  button: ReactNode;
  submit: (e: FormEvent<HTMLFormElement>) => void;
}) {
  const { dialog, motion, dismiss } = useDialogMotion();
  useEffect(() => {
    const node = dialog.current!,
      root = document.documentElement,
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
      className={
        motion +
        'm-auto max-h-none w-[min(94vw,540px)] overflow-hidden rounded-3xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-sm'
      }
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) dismiss(close);
      }}
    >
      <ValidatedForm onSubmit={submit} className="flex max-h-[90dvh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b p-5 [&_h2]:min-w-0 [&_h2]:break-words">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <button type="button" disabled={busy} onClick={() => dismiss(close)} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-5">
          {children}
        </div>
        <footer className="flex flex-wrap justify-between gap-2 border-t p-4">
          <button type="button" className={subtle} disabled={busy} onClick={() => dismiss(close)}>
            Cancel
          </button>
          <button disabled={busy} className={primary + (danger ? ' !bg-rose-700 !text-white' : '')}>
            {busy ? 'Please wait…' : button}
          </button>
        </footer>
      </ValidatedForm>
    </dialog>
  );
}
