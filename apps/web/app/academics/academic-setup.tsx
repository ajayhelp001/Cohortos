'use client';
import { useState, useEffect } from 'react';
import { Plus, CalendarDays, BookOpen, Layers, GraduationCap } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Notice, Input } from '../shared/feedback';
import { SetupDialog, type Kind, type Setup } from './setup-dialog';

const button =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold transition hover:bg-slate-50';
const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
function Catalogue({
  title,
  icon: Icon,
  items,
  add,
  label,
}: {
  title: string;
  icon: typeof Plus;
  items: { id: string; name: string; detail?: string }[];
  add: () => void;
  label: string;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-semibold">
        <Icon size={18} className="text-[var(--brand)]" />
        {title}
        <span className="ml-auto text-sm text-slate-500">{items.length}</span>
      </h2>
      <ul className="my-3 max-h-52 divide-y overflow-y-auto text-sm">
        {items.map((i) => (
          <li key={i.id} className="break-words py-2.5 font-medium">
            {i.name}
            {i.detail && (
              <span className="mt-1 block text-xs font-normal text-slate-500">{i.detail}</span>
            )}
          </li>
        ))}
        {!items.length && <li className="py-4 text-slate-500">No {title.toLowerCase()} yet.</li>}
      </ul>
      <button onClick={add} className={button + ' w-full'}>
        <Plus size={16} />
        {label}
      </button>
    </section>
  );
}
export default function AcademicSetup({
  revision,
  refresh,
  newBatch,
}: {
  revision: unknown;
  refresh: () => Promise<void>;
  newBatch: () => void;
}) {
  const [data, setData] = useState<Setup>();
  const [kind, setKind] = useState<Kind>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');
  useEffect(() => {
    let active = true;
    setError('');
    api<Setup>('academics')
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [revision, retry]);
  if (error)
    return (
      <Notice>
        {error}{' '}
        <button className="underline" onClick={() => setRetry((v) => v + 1)}>
          Try again
        </button>
      </Notice>
    );
  if (!data)
    return (
      <div role="status" className="rounded-2xl bg-white p-8 text-sm motion-safe:animate-pulse">
        Loading academic setup…
      </div>
    );
  const { years, programs, subjects, batches, assignments } = data;
  const names = new Map(subjects.map((s) => [s.id, s.name]));
  const groups = new Map<string, string[]>();
  for (const row of assignments) {
    const key = row.yearId + '/' + row.batchId;
    const list = groups.get(key) ?? [];
    list.push(names.get(row.subjectId) ?? 'Unknown subject');
    groups.set(key, list);
  }
  const ready = years.length && batches.length && subjects.length;
  const rows = years.flatMap((y) =>
    batches.flatMap((b) => {
      const key = y.id + '/' + b.id;
      const subjects = groups.get(key);
      if (
        !subjects ||
        ![y.name, b.name, b.program, ...subjects]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      )
        return [];
      return [{ key, year: y.name, batch: b.name, program: b.program, subjects: subjects.sort() }];
    }),
  );
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <Catalogue
          title="Academic years"
          icon={CalendarDays}
          items={years.map((y) => ({
            ...y,
            detail: formatDate(y.startsOn) + ' – ' + formatDate(y.endsOn),
          }))}
          label="Add academic year"
          add={() => setKind('year')}
        />
        <Catalogue
          title="Programs"
          icon={Layers}
          items={programs.map((p) => ({
            ...p,
            detail: p._count.batches === 1 ? '1 batch' : p._count.batches + ' batches',
          }))}
          label="Add program"
          add={() => setKind('program')}
        />
        <Catalogue
          title="Subjects"
          icon={BookOpen}
          items={subjects}
          label="Add subject"
          add={() => setKind('subject')}
        />
      </div>
      <section className="min-w-0 rounded-2xl border border-black/5 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto flex items-center gap-2 font-semibold">
            <GraduationCap size={20} />
            Batch subjects
          </h2>
          <button className={button} onClick={newBatch}>
            <Plus size={16} />
            New batch
          </button>
          <button
            className="min-h-11 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"
            disabled={!ready}
            onClick={() => setKind('assignment')}
          >
            Assign subject
          </button>
        </div>
        {!ready ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            To assign a subject, add{' '}
            {[
              !years.length && 'an academic year',
              !batches.length && 'a batch',
              !subjects.length && 'a subject',
            ]
              .filter(Boolean)
              .join(' and ')}
            .
          </p>
        ) : !assignments.length ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Choose Assign subject to link your first class to an academic year.
          </p>
        ) : (
          <>
            <Input
              aria-label="Filter batch subjects"
              placeholder="Filter by year, program, batch or subject"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="my-4 h-11 w-full rounded-xl border px-3 text-sm outline-none focus:ring-2 focus:ring-[var(--brand)] sm:max-w-sm"
            />
            {rows.map((r) => (
              <div
                key={r.key}
                className="grid min-w-0 gap-2 break-words border-t py-4 text-sm md:grid-cols-[1fr_2fr_3fr]"
              >
                <span className="text-slate-600">{r.year}</span>
                <div className="font-semibold">
                  {r.batch}
                  <div className="text-xs font-normal text-slate-500">{r.program}</div>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {r.subjects.map((name) => (
                    <span
                      key={name}
                      className="min-w-0 rounded-lg bg-[color-mix(in_srgb,var(--brand)_9%,white)] px-3 py-1.5"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {!rows.length && <p className="text-sm text-slate-500">No matching assignments.</p>}
          </>
        )}
      </section>
      {kind && (
        <SetupDialog
          kind={kind}
          data={data}
          close={() => setKind(undefined)}
          saved={() => {
            setKind(undefined);
            setRetry((v) => v + 1);
            if (kind === 'program')
              void refresh().catch(() =>
                toast.warning('Program saved. Refresh before creating a batch.'),
              );
          }}
        />
      )}
    </div>
  );
}
