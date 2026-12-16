'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { UserRoundCheck, UserRoundX, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { ValidatedForm, Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { useDialogMotion } from '../shared/use-dialog-motion';

export type StatusStudent = { id: string; name: string; code: string; version: number; academy: string };
const reasons = ['Withdrawn', 'Course completed', 'Duplicate registration', 'Other'];
export function StudentStatusDialog({
  student,
  action,
  close,
  saved,
}: {
  student: StatusStudent;
  action: 'deactivate' | 'reactivate';
  close: () => void;
  saved: () => void;
}) {
  const { dialog, motion, dismiss, closing } = useDialogMotion();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const removing = action === 'deactivate';
  const title = removing ? 'Deactivate student' : 'Reactivate student';
  const Icon = removing ? UserRoundX : UserRoundCheck;
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, [dialog]);
  function cancel() {
    if (!busy) dismiss(close);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || closing) return;
    setBusy(true);
    setError('');
    try {
      await api('student-status/' + student.id + '/' + action, 'POST', {
        version: student.version,
        confirmed: true,
        ...Object.fromEntries(new FormData(e.currentTarget)),
      });
      toast.success(removing ? 'Student deactivated' : 'Student reactivated');
      dismiss(saved);
    } catch (e) {
      const message = (e as Error).message;
      setError(message);
      toast.error(message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="student-status-title"
      aria-describedby="status-impact"
      className={
        motion +
        'm-auto w-[min(92vw,30rem)] max-w-none overflow-hidden rounded-3xl bg-white shadow-xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-sm'
      }
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <ValidatedForm className="flex max-h-[88dvh] flex-col" onSubmit={submit}>
        <header className="flex shrink-0 items-center gap-3 border-b p-4">
          <Icon className={removing ? 'text-rose-600' : 'text-[var(--brand)]'} />
          <h2 id="student-status-title" className="flex-1 font-display text-lg font-semibold">
            {title}?
          </h2>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-xl hover:bg-slate-100"
            disabled={busy}
            onClick={cancel}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>
        <div className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-5 text-sm leading-6">
          <div className="break-words rounded-2xl bg-slate-50 p-4">
            <strong className="block text-base">{student.name}</strong>
            {student.code} · {student.academy}
          </div>
          <p id="status-impact">
            {removing
              ? 'This signs the student out and removes them from active lists. Their ID, attendance, results and fee history will be kept. Only the company owner can restore access.'
              : 'This restores the same student ID, batch and records. The student must sign in again or finish activation.'}
          </p>
          {removing && (
            <SelectField
              required
              label="Reason"
              name="reason"
              placeholder="Choose a reason"
              options={reasons.map((value) => ({ value, label: value }))}
            />
          )}
          {error && <Notice>{error}</Notice>}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-slate-50 p-4 text-sm font-semibold">
          <button
            type="button"
            className="min-h-11 rounded-xl border bg-white px-3"
            disabled={busy}
            onClick={cancel}
          >
            Cancel
          </button>
          <button
            disabled={busy}
            className={
              'min-h-11 rounded-xl px-4 transition hover:brightness-95 disabled:opacity-60 ' +
              (removing ? 'bg-rose-700 text-white' : 'bg-[var(--brand)] text-[var(--ink)]')
            }
          >
            {busy ? 'Saving…' : title}
          </button>
        </footer>
      </ValidatedForm>
    </dialog>
  );
}
