'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Field } from '../shared/field';
import { ValidatedForm, Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { api } from '../shared/request';
import type { Batch } from '../shared/types';

type Item = { id: string; name: string };
export type Setup = {
  years: (Item & { startsOn: string; endsOn: string })[];
  programs: (Item & { _count: { batches: number } })[];
  subjects: Item[];
  batches: Batch[];
  assignments: { yearId: string; batchId: string; subjectId: string }[];
};
const titles = {
  year: 'Add academic year',
  program: 'Add program',
  subject: 'Add subject',
  assignment: 'Assign subject',
};
export type Kind = keyof typeof titles;
const options = (rows: Item[]) => rows.map((row) => ({ value: row.id, label: row.name }));

export function SetupDialog({
  kind,
  data,
  close,
  saved,
}: {
  kind: Kind;
  data: Setup;
  close: () => void;
  saved: () => void;
}) {
  const { dialog, dismiss, motion, closing } = useDialogMotion();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, [dialog]);
  function cancel() {
    if (!busy) dismiss(close);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || closing) return;
    setBusy(true);
    setError('');
    try {
      await api('academics', 'POST', { kind, ...Object.fromEntries(new FormData(event.currentTarget)) });
      toast.success(
        kind === 'assignment'
          ? 'Subject assigned to batch'
          : kind === 'year'
            ? 'Academic year added'
            : kind === 'program'
              ? 'Program added'
              : 'Subject added',
      );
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
      aria-labelledby="setup-title"
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      className={
        motion +
        'm-auto w-[min(92vw,30rem)] max-w-none overflow-hidden rounded-3xl bg-white shadow-2xl backdrop:bg-slate-950/35 backdrop:backdrop-blur-sm'
      }
    >
      <ValidatedForm className="flex max-h-[88dvh] min-w-0 flex-col" onSubmit={submit}>
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
          <h2 id="setup-title" className="font-display text-lg font-semibold">
            {titles[kind]}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={cancel}
            disabled={busy}
            className="grid size-10 place-items-center rounded-xl hover:bg-slate-50"
          >
            <X size={18} />
          </button>
        </header>
        <div className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-5">
          {kind === 'assignment' ? (
            <>
              <SelectField
                name="yearId"
                label="Academic year"
                options={options(data.years)}
                required
                placeholder="Select year"
              />
              <SelectField
                name="batchId"
                label="Batch"
                required
                placeholder="Select batch"
                options={data.batches.map((b) => ({ value: b.id, label: b.name + ' · ' + b.program }))}
              />
              <SelectField
                name="subjectId"
                label="Subject"
                options={options(data.subjects)}
                required
                placeholder="Select subject"
              />
            </>
          ) : (
            <>
              <Field
                name="name"
                label={
                  kind === 'year'
                    ? 'Academic year'
                    : kind === 'program'
                      ? 'Program name'
                      : 'Subject name'
                }
                placeholder={
                  kind === 'year' ? '2026–27' : kind === 'program' ? 'JEE Foundation' : 'Physics'
                }
              />
              {kind === 'year' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field name="startsOn" type="date" label="Start date" />
                  <Field name="endsOn" type="date" label="End date" />
                </div>
              )}
            </>
          )}
          {error && <Notice>{error}</Notice>}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3">
          <button
            type="button"
            className="min-h-11 rounded-xl border bg-white px-3 text-sm"
            disabled={busy}
            onClick={cancel}
          >
            Cancel
          </button>
          <button
            disabled={busy}
            className="min-h-11 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-60"
          >
            {busy ? 'Saving…' : kind === 'assignment' ? 'Assign subject' : 'Save'}
          </button>
        </footer>
      </ValidatedForm>
    </dialog>
  );
}
