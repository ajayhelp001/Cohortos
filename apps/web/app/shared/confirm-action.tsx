import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { Modal } from '../students/modal';
import { Notice } from './feedback';

type Props = {
  label: string;
  title: string;
  children: ReactNode;
  run: () => void | Promise<void>;
  danger?: boolean;
  icon?: ReactNode;
  disabled?: boolean;
  className?: string;
  switchState?: boolean;
  confirmLabel?: string;
  confirmIcon?: ReactNode;
};

export function ConfirmAction({
  label,
  title,
  children,
  run,
  danger = true,
  icon = <Trash2 size={15} />,
  disabled,
  className,
  switchState,
  confirmLabel,
  confirmIcon,
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        role={switchState === undefined ? undefined : 'switch'}
        aria-checked={switchState}
        disabled={disabled || busy}
        className={
          className ??
          'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50'
        }
        onClick={() => {
          setError('');
          setOpen(true);
        }}
      >
        {icon}
        {label}
      </button>
      {open &&
        createPortal(
          <Modal
            title={title}
            danger={danger}
            busy={busy}
            close={() => setOpen(false)}
            button={
              <>
                {confirmIcon ?? icon}
                {confirmLabel ?? label}
              </>
            }
            submit={async (event) => {
              event.preventDefault();
              event.stopPropagation();
              if (busy) return;
              setBusy(true);
              setError('');
              try {
                await run();
                setOpen(false);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="break-words text-sm leading-6 text-slate-700">{children}</div>
            {error && <Notice>{error}</Notice>}
          </Modal>,
          document.body,
        )}
    </>
  );
}

export function RemoveConfiguration({
  run,
  disabled,
  label,
}: {
  run: Props['run'];
  disabled: boolean;
  label: string;
}) {
  return (
    <ConfirmAction run={run} disabled={disabled} title="Remove saved configuration?" label={label}>
      You will need to enter these credentials again to reconnect.
    </ConfirmAction>
  );
}
