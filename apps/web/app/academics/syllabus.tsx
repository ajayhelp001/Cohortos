'use client';
import { useEffect, useState, type SubmitEvent } from 'react';
import { ArrowLeft, BookOpen, Check, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Notice, ValidatedForm } from '../shared/feedback';
import { api } from '../shared/request';
import { ConfirmAction } from '../shared/confirm-action';
import { Field } from '../shared/field';

export type SyllabusTarget = { yearId: string; batchId: string; subjectId: string };
type Scope = { batch: { name: string }; subject: { name: string }; year: { name: string } };
type Topic = { id: string; title: string; completedAt: string | null; version: number };
type Detail = Scope & { topics: Topic[]; suggestions: string[]; canEdit: boolean; canPlan: boolean };
type Summary = SyllabusTarget & Scope & { total: number; completed: number };
const button =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-white px-4 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50';

export function Progress({ total, completed }: { total: number; completed: number }) {
  const percentage = total ? Math.round((completed / total) * 100) : 0;
  return (
    <div className="min-w-0 space-y-1 text-xs text-slate-600">
      <div className="flex justify-between gap-2">
        <span>{total ? `${completed}/${total} topics` : 'Syllabus not set'}</span>
        {total > 0 && <span className="font-semibold">{percentage}%</span>}
      </div>
      {total > 0 && (
        <progress
          aria-label="Syllabus completion"
          value={percentage}
          max={100}
          className="block h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[var(--brand)] [&::-moz-progress-bar]:bg-[var(--brand)]"
        />
      )}
    </div>
  );
}

export function SyllabusTracker({
  target,
  admin,
  back,
}: {
  target: SyllabusTarget;
  admin: boolean;
  back: () => void;
}) {
  const [data, setData] = useState<Detail>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const entered = new Set(draft.split('\n').map(line => line.trim().toLowerCase()).filter(Boolean));
  const available = data?.suggestions?.filter(title => !entered.has(title.toLowerCase())) ?? [];
  const [editing, setEditing] = useState<Topic>();
  const [corrections, setCorrections] = useState(false);
  const [revision, setRevision] = useState(0);
  const key = new URLSearchParams(target).toString();
  useEffect(() => {
    let active = true;
    api<Detail>('syllabus/topics?' + key)
      .then((result) => {
        if (active) {
          setData(result);
          setError('');
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [key, revision]);
  async function add(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const titles = draft
      .split(/\r?\n/)
      .map((value) => value.trim())
      .filter(Boolean);
    if (!titles.length || titles.length > 50 || titles.some((title) => title.length > 120)) {
      setError('Enter 1–50 topics, one per line, up to 120 characters each.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('syllabus', 'POST', { ...target, action: 'add', titles });
      setDraft('');
      setRevision((v) => v + 1);
      toast.success('Topics added');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function toggle(topic: Topic) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('syllabus', 'POST', {
        ...target,
        action: 'complete',
        topicId: topic.id,
        version: topic.version,
        completed: !topic.completedAt,
      });
      setRevision((v) => v + 1);
      toast.success('Syllabus updated');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function rename(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || busy) return;
    setBusy(true);
    setError('');
    try {
      await api('syllabus', 'POST', {
        ...target,
        action: 'rename',
        topicId: editing.id,
        version: editing.version,
        title: new FormData(event.currentTarget).get('name'),
      });
      setEditing(undefined);
      setRevision((v) => v + 1);
      toast.success('Topic updated');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border bg-white p-4 shadow-sm sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {data ? data.subject.name + ' syllabus' : 'Syllabus progress'}
          </h2>
          {data && (
            <p className="text-sm text-slate-600">
              {data.batch.name} · {data.year.name}
            </p>
          )}
        </div>
        <button className={button} onClick={back}>
          <ArrowLeft size={16} /> Back
        </button>
      </header>
      {error && (
        <Notice>
          {error}{' '}
          <button type="button" className="underline" onClick={() => setRevision((v) => v + 1)}>
            Refresh
          </button>
        </Notice>
      )}
      {data ? (
        <>
          {admin && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm">
              <p className="text-slate-600">Assigned faculty plan and update this syllabus.</p>
              <button
                type="button"
                aria-pressed={corrections}
                className={button}
                disabled={busy}
                onClick={() => {
                  setCorrections((value) => !value);
                  setEditing(undefined);
                }}
              >
                <Pencil size={15} /> {corrections ? 'Close corrections' : 'Manage corrections'}
              </button>
            </div>
          )}
          <Progress
            total={data.topics.length}
            completed={data.topics.filter((t) => t.completedAt).length}
          />
          {!admin && data.canPlan && !data.canEdit && (
            <Notice warning>Progress is editable during the active batch period.</Notice>
          )}
          {!admin && !data.canPlan && (
            <p className="text-sm text-slate-600">This batch period has ended.</p>
          )}
          {data.canPlan && (!admin || corrections) && (
            <ValidatedForm onSubmit={add} className="grid gap-2 rounded-xl border bg-slate-50 p-3">
              <label htmlFor="syllabus-titles" className="text-sm font-semibold">
                {admin ? 'Add or correct syllabus topics' : 'Plan syllabus topics'}
              </label>
              {available.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-600">Select suggested {data.subject.name} topics or write your own below.</p>
                  <div className="flex flex-wrap gap-2">
                    {available.map(title => (
                      <button type="button" key={title}
                        className={button + ' focus-visible:ring-2 focus-visible:ring-[var(--brand)]'}
                        disabled={busy || draft.split('\n').filter(line => line.trim()).length >= 50}
                        onClick={() => setDraft(previous => [previous.trimEnd(), title].filter(Boolean).join('\n'))}>
                        <Plus size={14} aria-hidden="true" /> {title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <textarea
                id="syllabus-titles"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={4}
                maxLength={6050}
                placeholder="One topic per line"
                className="w-full rounded-xl border bg-white p-3 text-sm focus:ring-2 focus:ring-[var(--brand)]"
              />
              <button disabled={busy || !draft.trim()} className={button + ' justify-self-end'}>
                <Plus size={16} /> Add topics
              </button>
            </ValidatedForm>
          )}
          {editing && data.canPlan && (!admin || corrections) && (
            <ValidatedForm
              key={editing.id}
              onSubmit={rename}
              className="grid gap-3 rounded-xl border p-3"
            >
              <Field name="name" label="Edit topic" defaultValue={editing.title} />
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className={button} onClick={() => setEditing(undefined)}>
                  Cancel
                </button>
                <button className={button} disabled={busy}>
                  Save topic
                </button>
              </div>
            </ValidatedForm>
          )}
          <div className="divide-y rounded-xl border">
            {data.topics.length ? (
              data.topics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 p-3 text-sm"
                >
                  <span className="min-w-0 break-words">{topic.title}</span>
                  <div className="flex flex-wrap gap-2">
                    {!admin || corrections ? (
                      <button
                        disabled={busy || !data.canEdit}
                        aria-pressed={!!topic.completedAt}
                        type="button"
                        onClick={() => void toggle(topic)}
                        className={
                          button + (topic.completedAt ? ' bg-emerald-50 text-emerald-800' : '')
                        }
                      >
                        <Check size={15} /> {topic.completedAt ? 'Completed' : 'Mark complete'}
                      </button>
                    ) : (
                      <span
                        className={
                          'rounded-lg px-3 py-2 text-xs font-semibold ' +
                          (topic.completedAt
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-600')
                        }
                      >
                        {topic.completedAt ? 'Completed' : 'Pending'}
                      </span>
                    )}
                    {data.canPlan && (!admin || corrections) && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          className={button}
                          onClick={() => setEditing(topic)}
                        >
                          <Pencil size={15} /> Edit
                        </button>
                        <ConfirmAction
                          label="Delete"
                          title={'Delete ' + topic.title + '?'}
                          disabled={busy || topic.version !== 0}
                          run={async () => {
                            await api('syllabus', 'POST', {
                              ...target,
                              action: 'remove',
                              topicId: topic.id,
                              version: topic.version,
                              confirmed: true,
                            });
                            setRevision((v) => v + 1);
                            toast.success('Topic removed');
                          }}
                        >
                          Remove this unused topic from the subject syllabus.
                        </ConfirmAction>
                      </>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="p-4 text-sm text-slate-600">No topics configured yet.</p>
            )}
          </div>
        </>
      ) : (
        !error && (
          <p role="status" className="text-sm text-slate-600">
            Loading syllabus…
          </p>
        )
      )}
    </section>
  );
}

export function FacultySyllabus() {
  const [rows, setRows] = useState<Summary[]>();
  const [target, setTarget] = useState<SyllabusTarget>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (target) return;
    let active = true;
    api<Summary[]>('syllabus')
      .then((result) => {
        if (active) {
          setRows(result);
          setError('');
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [target]);
  if (target)
    return <SyllabusTracker target={target} admin={false} back={() => setTarget(undefined)} />;
  return (
    <section className="mt-4 space-y-3 rounded-2xl border bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-semibold">
        <BookOpen size={18} /> My syllabus
      </h2>
      {error && <Notice>{error}</Notice>}
      {rows
        ? rows.map((row) => (
            <div
              key={row.yearId + '/' + row.batchId + '/' + row.subjectId}
              className="grid min-w-0 items-center gap-3 rounded-xl border p-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <div className="break-words text-sm">
                <strong>{row.subject.name}</strong>
                <p className="text-xs text-slate-600">
                  {row.batch.name} · {row.year.name}
                </p>
              </div>
              <Progress total={row.total} completed={row.completed} />
              <button
                className={button}
                onClick={() =>
                  setTarget({ yearId: row.yearId, batchId: row.batchId, subjectId: row.subjectId })
                }
              >
                Manage syllabus
              </button>
            </div>
          ))
        : !error && (
            <p role="status" className="text-sm text-slate-600">
              Loading syllabus…
            </p>
          )}
      {rows?.length === 0 && <p className="text-sm text-slate-600">No subject assignments yet.</p>}
    </section>
  );
}
