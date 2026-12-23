'use client';
import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Field } from '../shared/field';
import { ValidatedForm, Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { api } from '../shared/request';
import type { Batch } from '../shared/types';

type Item = { id: string; name: string };
export type Setup = {
  instituteType?: 'JEE' | 'NEET' | 'JEE_NEET' | null;
  years: (Item & { startsOn: string; endsOn: string })[];
  programs: (Item & { standardFeePaise: number | null; registrationFeePaise: number | null; installmentTemplate: { due: string; shareBps: number }[] | null; status: 'OPEN' | 'CLOSED'; yearLabel: string | null; examType: 'JEE' | 'NEET' | 'JEE_NEET' | null; level: '11TH' | '12TH' | 'DROPPER' | null; startsOn: string | null; endsOn: string | null; _count: { batches: number } })[];
  subjects: Item[];
  batches: (Batch & { activeStudents?: number })[];
  assignments: { yearId: string; batchId: string; subjectId: string }[];
  terms?: { yearId: string; batchId: string; startsOn: string; endsOn: string }[];
  teaching?: { id: string; yearId: string; batchId: string; subjectId: string; memberId: string; teacher: string }[];
  lessons?: { id: string; assignmentId: string; weekday: number; startTime: string; endTime: string; firstDate: string; lastDate: string; stoppedOn: string | null }[];
  syllabus?: { yearId: string; batchId: string; subjectId: string; total: number; completed: number }[];
};
const titles = {
  year: 'Add academic year',
  program: 'Add program',
  subject: 'Add subject',
  assignment: 'Assign subject',
};
export type Kind = keyof typeof titles;
const options = (rows: Item[]) => rows.map((row) => ({ value: row.id, label: row.name }));

export function SetupForm({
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cancel = () => {
    if (!busy) close();
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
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
      saved();
    } catch (e) {
      const message = (e as Error).message;
      setError(message);
      toast.error(message);
      setBusy(false);
    }
  }
  return (
    <section
      className="min-w-0 overflow-hidden rounded-2xl border bg-white shadow-sm"
      aria-labelledby="setup-title"
    >
      <ValidatedForm className="flex min-w-0 flex-col" onSubmit={submit}>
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
        <div className="grid min-w-0 grid-cols-1 gap-4 p-5">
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
    </section>
  );
}
