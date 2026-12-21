'use client';
import { useEffect, useState, type SubmitEvent } from 'react';
import { ArrowLeft, BookOpen, Check, Copy, Save } from 'lucide-react';
import { toast } from 'sonner';
import { SelectField } from '../shared/select-field';
import { Input, Hint, Notice, ValidatedForm } from '../shared/feedback';
import { control, labelStyle } from '../shared/field';
import { api } from '../shared/request';
import type { Teacher } from '../faculty/types';
import type { Setup } from './setup-dialog';

const button =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-white px-4 text-sm font-semibold hover:bg-slate-50';
type Target = { yearId: string; batchId: string };

export function BatchPlan({
  data,
  initial,
  close,
  saved,
}: {
  data: Setup;
  initial?: Partial<Target>;
  close: () => void;
  saved: () => void;
}) {
  const [yearId, setYear] = useState(initial?.yearId ?? '');
  const [batchId, setBatch] = useState(initial?.batchId ?? '');
  const [teachers, setTeachers] = useState<Teacher[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api<Teacher[]>('faculty')
      .then((rows) => {
        if (active) setTeachers(rows);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <section className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Batch teaching plan</h2>
          <p className="mt-1 text-sm text-slate-600">
            Select the batch, set its dates, then choose subjects and teachers.
          </p>
        </div>
        <button className={button} onClick={close}>
          <ArrowLeft size={16} /> Back
        </button>
      </div>
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <SelectField
          name="batch"
          label="Batch"
          placeholder="Select batch"
          defaultValue={batchId}
          options={data.batches.map((b) => ({ value: b.id, label: b.name + ' · ' + b.program }))}
          onValueChange={setBatch}
        />
        <SelectField
          name="year"
          label="Academic year"
          placeholder="Select year"
          defaultValue={yearId}
          options={data.years.map((y) => ({ value: y.id, label: y.name }))}
          onValueChange={setYear}
        />
      </div>
      {error && <Notice>{error}</Notice>}
      {(!data.years.length || !data.subjects.length) && (
        <Notice warning>
          Add the academic year and subjects in Academic setup before saving a teaching plan. Use
          Back to open the setup catalogue.
        </Notice>
      )}
      {yearId && batchId && teachers && (
        <PlanFields
          key={yearId + '/' + batchId}
          data={data}
          target={{ yearId, batchId }}
          teachers={teachers}
          saved={saved}
        />
      )}
      {yearId && batchId && !teachers && !error && (
        <p role="status" className="text-sm text-slate-600">
          Loading teachers…
        </p>
      )}
    </section>
  );
}

function PlanFields({
  data,
  target,
  teachers,
  saved,
}: {
  data: Setup;
  target: Target;
  teachers: Teacher[];
  saved: () => void;
}) {
  const matches = (row: Target) => row.yearId === target.yearId && row.batchId === target.batchId;
  const existing = new Set(data.assignments.filter(matches).map((row) => row.subjectId));
  const year = data.years.find((y) => y.id === target.yearId)!;
  const term = data.terms?.find(matches) ?? year;
  const [selected, setSelected] = useState<string[]>([...existing]);
  const [faculty, setFaculty] = useState<Record<string, string>>({});
  const [copySource, setCopySource] = useState('');
  const [includeTeachers, setIncludeTeachers] = useState(true);
  const [copiedTeachers, setCopiedTeachers] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sources = data.years.flatMap((y) =>
    data.batches
      .filter(
        (b) =>
          b.id !== target.batchId &&
          data.assignments.some((a) => a.yearId === y.id && a.batchId === b.id),
      )
      .map((b) => ({ value: y.id + '/' + b.id, label: b.name + ' · ' + y.name })),
  );
  function copyPlan() {
    const [yearId, batchId] = copySource.split('/');
    const from = data.assignments.filter((a) => a.yearId === yearId && a.batchId === batchId);
    setSelected((old) => [...new Set([...old, ...from.map((a) => a.subjectId)])]);
    if (includeTeachers)
      setCopiedTeachers((old) => {
        const next = { ...old };
        for (const a of from) {
          const members = (data.teaching ?? [])
            .filter(
              (t) =>
                t.yearId === yearId &&
                t.batchId === batchId &&
                t.subjectId === a.subjectId &&
                teachers.some((person) => person.id === t.memberId),
            )
            .map((t) => t.memberId);
          next[a.subjectId] = [...new Set([...(next[a.subjectId] ?? []), ...members])];
        }
        return next;
      });
    toast.info('Subjects added to this draft. Review before saving.');
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !selected.length) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('academics/batch-plan', 'POST', {
        ...target,
        startsOn: form.get('startsOn'),
        endsOn: form.get('endsOn'),
        subjects: selected.map((subjectId) => ({
          subjectId,
          memberId: faculty[subjectId] || undefined,
          memberIds: copiedTeachers[subjectId]?.length ? copiedTeachers[subjectId] : undefined,
        })),
      });
      toast.success('Batch teaching plan saved');
      saved();
    } catch (e) {
      setError((e as Error).message);
      toast.error((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <ValidatedForm onSubmit={submit} className="space-y-5">
      {sources.length > 0 && (
        <section className="rounded-xl border bg-slate-50 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Copy size={16} /> Copy existing batch setup
          </h3>
          <p className="my-2 text-xs text-slate-600">
            Copy subjects and optionally teachers into this draft. Schedule new class times
            separately.
          </p>
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
            <SelectField
              name="copySource"
              label="Source batch"
              placeholder="Choose batch"
              options={sources}
              onValueChange={setCopySource}
            />
            <button
              type="button"
              className={button}
              disabled={!copySource || busy}
              onClick={copyPlan}
            >
              <Copy size={15} /> Copy setup
            </button>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--brand)]"
              checked={includeTeachers}
              onChange={(e) => setIncludeTeachers(e.target.checked)}
            />{' '}
            Include assigned teachers
          </label>
        </section>
      )}
      <div className="grid gap-3 rounded-xl border bg-slate-50 p-4 sm:grid-cols-2">
        {(['startsOn', 'endsOn'] as const).map((name) => (
          <label key={name} className={labelStyle}>
            {name === 'startsOn' ? 'Batch start date' : 'Batch end date'}
            <Input
              type="date"
              name={name}
              className={control}
              required
              defaultValue={term[name].slice(0, 10)}
              min={year.startsOn.slice(0, 10)}
              max={year.endsOn.slice(0, 10)}
            />
            <Hint name={name} />
          </label>
        ))}
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-semibold">
            <BookOpen size={18} /> Subjects and teachers
          </h3>
          <span className="text-sm text-slate-600">{selected.length} selected</span>
        </div>
        <p className="my-2 text-sm text-slate-600">
          Select all subjects taught in this batch. Assign a teacher now or later. Existing
          assignments remain saved.
        </p>
        <div className="divide-y rounded-xl border">
          {data.subjects.map((subject) => {
            const assigned = (data.teaching ?? []).filter(
              (row) => matches(row) && row.subjectId === subject.id,
            );
            const checked = selected.includes(subject.id);
            return (
              <div
                key={subject.id}
                className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 sm:items-center"
              >
                <label className="flex min-w-0 cursor-pointer items-center gap-3 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={checked}
                    disabled={existing.has(subject.id)}
                    onChange={(e) =>
                      setSelected((old) =>
                        e.target.checked
                          ? [...old, subject.id]
                          : old.filter((id) => id !== subject.id),
                      )
                    }
                  />
                  <span className="grid size-5 shrink-0 place-items-center rounded-md border border-slate-300 peer-checked:border-transparent peer-checked:bg-[var(--brand)] peer-checked:text-[var(--ink)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--brand)]">
                    {checked && <Check size={14} />}
                  </span>
                  <span className="break-words">
                    {subject.name}
                    {existing.has(subject.id) && (
                      <span className="block text-xs font-normal text-slate-500">
                        Already linked
                      </span>
                    )}
                  </span>
                </label>
                {checked && (
                  <div className="min-w-0 space-y-2">
                    {assigned.length > 0 && (
                      <p className="break-words text-xs text-slate-600">
                        Assigned: {assigned.map((row) => row.teacher).join(', ')}
                      </p>
                    )}
                    {!!copiedTeachers[subject.id]?.length && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span>
                          Copied:{' '}
                          {copiedTeachers[subject.id]
                            .map((id) => teachers.find((t) => t.id === id)?.name)
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                        <button
                          type="button"
                          className="font-semibold text-[var(--brand)] underline"
                          onClick={() => setCopiedTeachers((old) => ({ ...old, [subject.id]: [] }))}
                        >
                          Clear copied teachers
                        </button>
                      </div>
                    )}
                    <SelectField
                      name={'teacher-' + subject.id}
                      label={
                        assigned.length ? 'Add another teacher (optional)' : 'Teacher (optional)'
                      }
                      defaultValue={faculty[subject.id] ?? ''}
                      options={[
                        { value: '', label: 'Assign later' },
                        ...teachers
                          .filter((t) => !assigned.some((a) => a.memberId === t.id))
                          .map((t) => ({ value: t.id, label: t.name })),
                      ]}
                      onValueChange={(value) =>
                        setFaculty((old) => ({ ...old, [subject.id]: value }))
                      }
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {error && <Notice>{error}</Notice>}
      <div className="flex justify-end border-t pt-4">
        <button
          disabled={busy || !selected.length}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"
        >
          <Save size={16} /> {busy ? 'Saving…' : 'Save batch plan'}
        </button>
      </div>
    </ValidatedForm>
  );
}
