'use client';
import { useEffect, useState, type SubmitEvent } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Field } from '../shared/field';
import { termDate, termStatus } from './types';
import { ValidatedForm, Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { useDialogMotion } from '../shared/use-dialog-motion';
import type { Setup } from '../academics/setup-dialog';
import { primary, secondary, type Action, type Teacher } from './types';

function TeachingFields({ person, data }: { person: Teacher; data: Setup }) {
  const [year, setYear] = useState('');
  const [batch, setBatch] = useState('');
  const available = data.assignments.filter(
    (x) =>
      !person.assignments.some(
        (a) => a.year.id === x.yearId && a.batch.id === x.batchId && a.subject.id === x.subjectId,
      ),
  );
  const statusOrder = { Current: 0, Upcoming: 1, Ended: 2 };
  const years = data.years
    .filter((y) => available.some((x) => x.yearId === y.id))
    .sort((a, b) => statusOrder[termStatus(a)] - statusOrder[termStatus(b)]);
  const selectedYear = years.find((item) => item.id === year);
  const batches = data.batches.filter((b) =>
    available.some((x) => x.yearId === year && x.batchId === b.id),
  );
  const subjects = data.subjects.filter((s) =>
    available.some((x) => x.yearId === year && x.batchId === batch && x.subjectId === s.id),
  );
  return (
    <>
      <SelectField
        name="yearId"
        label="Academic year"
        placeholder="Select year"
        options={years.map((y) => ({ value: y.id, label: y.name + ' / ' + termStatus(y) }))}
        required
        onValueChange={(v) => {
          if (v !== year) setBatch('');
          setYear(v);
        }}
      />
      {selectedYear && termStatus(selectedYear) === 'Upcoming' && (
        <Notice warning>
          Access starts on {termDate(selectedYear.startsOn)}. For access today, choose a current academic
          year.
        </Notice>
      )}
      {year && (
        <SelectField
          key={year}
          name="batchId"
          label="Batch"
          placeholder="Select batch"
          options={batches.map((b) => ({ value: b.id, label: b.name + ' · ' + b.program }))}
          required
          onValueChange={setBatch}
        />
      )}
      {batch && (
        <SelectField
          key={year + batch}
          name="subjectId"
          label="Subject"
          placeholder="Select subject"
          options={subjects.map((s) => ({ value: s.id, label: s.name }))}
          required
        />
      )}
      <p className="text-xs leading-5 text-slate-600">
        Only unassigned combinations from Academic setup are shown. Roster access applies to the whole
        batch during the selected year.
      </p>
    </>
  );
}

export function FacultyDialog({
  action,
  close,
  saved,
  openSetup,
}: {
  action: Action;
  close: () => void;
  saved: (id: string) => void;
  openSetup: () => void;
}) {
  const { dialog, motion, dismiss, closing } = useDialogMotion();
  const confirmation = action.kind === 'remove';
  const [data, setData] = useState<Setup>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = { register: 'Add faculty', assign: 'Assign subject', remove: 'Remove assignment' }[
    action.kind
  ];
  useEffect(() => {
    const node = dialog.current;
    if (confirmation) node?.showModal();
    let active = true;
    if (action.kind === 'assign')
      api<Setup>('academics')
        .then((v) => {
          if (active) setData(v);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
      node?.close();
    };
  }, [dialog, action, confirmation]);
  function cancel() {
    if (!busy) {
      if (confirmation) dismiss(close);
      else close();
    }
  }
  const empty =
    action.kind === 'assign' &&
    data &&
    !data.assignments.some(
      (x) =>
        !action.person.assignments.some(
          (a) => a.year.id === x.yearId && a.batch.id === x.batchId && a.subject.id === x.subjectId,
        ),
    );
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || closing || empty || (action.kind === 'assign' && !data)) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (action.kind === 'register') {
        const result = await api<{ code: string; id: string }>('faculty', 'POST', values);
        toast.success('Faculty added · ' + result.code, {
          description: 'Share this ID and the academy code. The teacher can now create a password.',
          duration: 10000,
        });
        saved(result.id);
      } else {
        const body =
          action.kind === 'assign'
            ? { action: 'assign', ...values }
            : 'year' in action.target
              ? { action: 'remove', assignmentId: action.target.id, confirmed: true }
              : { action: 'remove-batch', batchId: action.target.id, confirmed: true };
        await api('faculty/' + action.person.id + '/assignments', 'POST', body);
        toast.success(action.kind === 'assign' ? 'Subject assigned' : 'Assignment removed');
        const id = action.person.id;
        if (confirmation) dismiss(() => saved(id));
        else saved(id);
      }
    } catch (e) {
      const message = (e as Error).message;
      setError(message);
      toast.error(message);
      setBusy(false);
    }
  }
  const form = (
    <ValidatedForm
      className={confirmation ? 'flex max-h-[88dvh] flex-col' : 'flex flex-col'}
      onSubmit={submit}
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3">
        <h2 id="faculty-title" className="font-display text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          disabled={busy}
          onClick={cancel}
          className="grid size-10 place-items-center rounded-xl hover:bg-slate-50"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </header>
      <div
        className={
          confirmation
            ? 'grid min-h-0 gap-4 overflow-y-auto p-5 text-sm'
            : 'grid min-w-0 gap-4 p-5 text-sm'
        }
      >
        {action.kind === 'register' ? (
          <>
            <Field name="name" label="Full name" />
            <Field name="email" label="Email address" type="email" />
            <Field
              name="mobile"
              label="Registered mobile"
              placeholder="10-digit mobile number"
              type="tel"
            />
            <p className="text-xs leading-5 text-slate-600">
              A faculty ID is created on save. The teacher verifies this number once using Create
              password on the login screen.
            </p>
          </>
        ) : (
          <>
            <strong className="break-words">
              {action.person.name} · {action.person.code || 'Additional role'}
            </strong>
            {action.kind === 'remove' ? (
              <Notice warning>
                Remove{' '}
                {'year' in action.target
                  ? action.target.subject.name +
                    ' · ' +
                    action.target.batch.name +
                    ' · ' +
                    action.target.year.name
                  : 'batch access for ' + action.target.name}
                ? Other assignments remain in effect.
              </Notice>
            ) : empty ? (
              <Notice warning>
                No more subjects available. Link a subject to a batch in Academic setup.
              </Notice>
            ) : data ? (
              <TeachingFields person={action.person} data={data} />
            ) : (
              !error && <p role="status">Loading subjects…</p>
            )}
          </>
        )}
        {error && <Notice>{error}</Notice>}
      </div>
      <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-slate-50 p-4">
        <button type="button" className={secondary} onClick={cancel} disabled={busy}>
          Cancel
        </button>
        {empty ? (
          <button type="button" className={primary} onClick={() => dismiss(openSetup)}>
            Academic setup
          </button>
        ) : (
          <button
            className={
              action.kind === 'remove'
                ? 'min-h-11 rounded-xl bg-rose-700 px-3 text-sm font-semibold text-white'
                : primary
            }
            disabled={busy || (action.kind === 'assign' && !data)}
          >
            {busy
              ? 'Saving…'
              : action.kind === 'register'
                ? 'Create faculty ID'
                : action.kind === 'remove'
                  ? 'Remove'
                  : title}
          </button>
        )}
      </footer>
    </ValidatedForm>
  );
  if (!confirmation)
    return (
      <section className="min-w-0 overflow-hidden rounded-2xl border bg-white shadow-sm">{form}</section>
    );
  return (
    <dialog
      ref={dialog}
      aria-labelledby="faculty-title"
      className={
        motion +
        'm-auto max-h-none w-[min(92vw,30rem)] max-w-none overflow-hidden rounded-3xl bg-white shadow-xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-sm'
      }
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      {form}
    </dialog>
  );
}
