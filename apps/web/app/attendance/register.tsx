import { useState } from 'react';
import { toast } from 'sonner';
import { Input, ValidatedForm, Hint, Notice } from '../shared/feedback';
import { control } from '../shared/field';
import { api } from '../shared/request';
import { primary, secondary } from '../timetable/calendar';
import { previewFile } from './import-marks';
import { labels, type Slot, type Changes, type Status } from './model';
import { Summary } from './summary';

export function Register({
  slot,
  date,
  lock,
  reload,
}: {
  slot: Slot;
  date: string;
  lock: (locked: boolean) => void;
  reload: () => void;
}) {
  const [draft, setDraft] = useState<Changes>({});
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const changed = slot.rows.filter((s) => draft[s.id]);
  const correction = changed.some((s) => s.version);
  function update(next: Changes) {
    setErrors([]);
    setDraft(next);
    lock(Object.keys(next).length > 0);
  }
  async function preview(file: File) {
    setBusy(true);
    lock(true);
    setErrors([]);
    try {
      const result = await previewFile(file, slot.rows);
      if (result.errors.length) {
        setErrors(result.errors);
        lock(false);
        return;
      }
      setSearch('');
      update(result.changes);
      toast.info(Object.keys(result.changes).length + ' changes ready for review');
    } catch (e) {
      setErrors([e instanceof Error ? e.message : 'Cannot read file.']);
      lock(false);
    } finally {
      setBusy(false);
    }
  }
  if (!slot.rows.length)
    return <p className="mt-4 text-sm text-slate-500">No students enrolled at class start.</p>;
  const visible = slot.rows.filter((s) =>
    (s.name + ' ' + s.code).toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <ValidatedForm
      onSubmit={async (e) => {
        e.preventDefault();
        if (!changed.length || busy) return;
        const reason = new FormData(e.currentTarget).get('reason') || undefined;
        setBusy(true);
        setErrors([]);
        try {
          await api('class-attendance', 'POST', {
            date,
            lessonId: slot.id,
            reason,
            rows: changed.map((s) => ({ id: s.id, version: s.version, ...draft[s.id] })),
          });
          toast.success('Attendance saved');
          lock(false);
          reload();
        } catch (e) {
          setErrors([(e as Error).message]);
          toast.error('Attendance was not saved');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Summary values={slot.rows.map((s) => draft[s.id]?.status ?? s.status)} />
      {!slot.started ? (
        <Notice>Mark attendance when the class starts. Refresh to check again.</Notice>
      ) : (
        <details className="mb-3 rounded-xl border p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Import CSV or Excel</summary>
          <p className="my-2 text-xs leading-5 text-slate-600">
            Use Student ID and Status columns. Enter Present or Absent. Up to 500 rows and 1 MB. Review
            highlighted changes before saving.
          </p>
          <input
            type="file"
            aria-label="Attendance file"
            accept=".csv,.xlsx"
            disabled={busy || !!changed.length}
            className="w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:p-3 file:font-semibold"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void preview(f);
            }}
          />
        </details>
      )}
      {errors.length > 0 && (
        <Notice>
          <span className="block max-h-36 overflow-y-auto">
            {errors.map((x) => (
              <span className="block" key={x}>
                {x}
              </span>
            ))}
          </span>
        </Notice>
      )}
      <Input
        aria-label="Search register"
        className={control}
        value={search}
        placeholder="Search name or student ID"
        onChange={(e) => setSearch(e.target.value)}
      />
      {!visible.length && <p className="py-4 text-sm">No matching students.</p>}
      {visible.map((s) => (
        <article
          key={s.id}
          className={
            'border-b p-3 text-sm ' +
            (draft[s.id] ? 'rounded-xl bg-[color-mix(in_srgb,var(--brand)_8%,white)]' : '')
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 break-words">
              <b>{s.name}</b>
              <p className="text-xs text-slate-600">
                {s.code}
                {draft[s.id] ? ' · Unsaved' : ''}
              </p>
            </div>
            <div role="group" aria-label={s.name} className="flex flex-wrap gap-1">
              {(Object.keys(labels) as Status[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  disabled={!slot.started || busy}
                  aria-pressed={(draft[s.id]?.status ?? s.status) === status}
                  className={
                    'min-h-10 rounded-lg border px-2 text-xs font-medium transition sm:px-4 ' +
                    (status === 'PRESENT'
                      ? 'aria-pressed:bg-emerald-100 aria-pressed:text-emerald-900'
                      : status === 'ABSENT'
                        ? 'aria-pressed:bg-rose-100 aria-pressed:text-rose-900'
                        : 'aria-pressed:bg-slate-200')
                  }
                  onClick={() => {
                    const next = { ...draft };
                    if (s.status === status) delete next[s.id];
                    else next[s.id] = { status, source: 'MANUAL' };
                    update(next);
                  }}
                >
                  {labels[status]}
                </button>
              ))}
            </div>
          </div>
          {!!s.history.length && (
            <details className="mt-2 text-xs text-slate-600">
              <summary className="cursor-pointer">History ({s.version})</summary>
              {s.history.map((h, i) => (
                <p key={i} className="mt-2 break-words">
                  {labels[h.status]} · {h.source} · {h.by} ·{' '}
                  {new Date(h.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST{' '}
                  {h.reason && ' · ' + h.reason}
                </p>
              ))}
            </details>
          )}
        </article>
      ))}
      {!!changed.length && (
        <div className="sticky bottom-0 z-10 grid gap-2 rounded-xl border bg-white p-3 shadow-sm">
          {correction && (
            <label className="text-sm">
              Correction reason
              <Input name="reason" required maxLength={200} placeholder="Explain the attendance correction" className={control} />
              <Hint name="reason" />
            </label>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={secondary} disabled={busy} onClick={() => update({})}>
              Discard
            </button>
            <button className={primary} disabled={busy || changed.length > 500}>
              {busy ? 'Saving…' : 'Save changes (' + changed.length + ')'}
            </button>
          </div>
          {changed.length > 500 && <Notice>Save up to 500 changes at a time.</Notice>}
        </div>
      )}
    </ValidatedForm>
  );
}
