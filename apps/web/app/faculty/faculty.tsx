'use client';
import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, Plus, UserRound } from 'lucide-react';
import { api } from '../shared/request';
import { Input, Notice } from '../shared/feedback';
import { control } from '../shared/field';
import { FacultyDialog } from './faculty-dialog';
import { type Teacher, type Action, termStatus, termDate, primary, secondary } from './types';

function Profile({ person, self, edit }: { person: Teacher; self: boolean; edit: (a: Action) => void }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 px-4 pb-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
        <div className="min-w-0 break-all">
          <p>{person.email}</p>
          <p className="mt-1 text-xs text-slate-600">
            {person.mobile || 'No mobile'} · {person.verified ? 'Verified' : 'Mobile unverified'}
          </p>
        </div>
        {!self && (
          <button className={secondary} onClick={() => edit({ kind: 'assign', person })}>
            <Plus size={16} />
            Assign subject
          </button>
        )}
      </div>
      {person.assignments.some((a) => termStatus(a.year) === 'Upcoming') && (
        <p className="rounded-lg border border-sky-100 bg-sky-50 p-3 text-xs text-sky-900">
          Upcoming subject assignments give access from their academic year start date.
        </p>
      )}
      {!person.assignments.length && !person.batches.length && (
        <p className="text-slate-500">
          {self ? 'Your institute has not assigned any classes yet.' : 'No teaching assignments yet.'}
        </p>
      )}
      {[...person.assignments, ...person.batches].map((target) => {
        const linked = 'year' in target;
        const batch = linked ? target.batch : target;
        const status = linked ? termStatus(target.year) : 'Current';
        return (
          <div key={target.id} className="flex flex-wrap items-center gap-3 border-t pt-3">
            <BookOpen className="shrink-0 text-[var(--brand)]" size={18} />
            <div className="min-w-0 flex-1 break-words">
              <strong>{linked ? target.subject.name : 'Batch access'}</strong>
              <p>
                {batch.name} · {batch.program}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {linked
                  ? target.year.name +
                    ' / ' +
                    (status === 'Upcoming'
                      ? 'Starts ' + termDate(target.year.startsOn)
                      : status === 'Ended'
                        ? 'Ended ' + termDate(target.year.endsOn)
                        : 'Through ' + termDate(target.year.endsOn))
                  : 'All subjects · No year limit'}
              </p>
            </div>
            <span
              className={
                'rounded-full px-2.5 py-1 text-xs font-semibold ' +
                (status === 'Current'
                  ? 'bg-emerald-50 text-emerald-800'
                  : status === 'Upcoming'
                    ? 'bg-sky-50 text-sky-800'
                    : 'bg-slate-100 text-slate-700')
              }
            >
              {status === 'Current' ? 'Active now' : status}
            </span>
            {!self && (
              <button
                className="min-h-10 rounded-lg px-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                onClick={() => edit({ kind: 'remove', person, target })}
              >
                Remove
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
type Props = { revision: unknown; self?: boolean; openSetup?: () => void; openRoster?: () => void };
export default function Faculty({ revision, self = false, openSetup, openRoster }: Props) {
  const [people, setPeople] = useState<Teacher[]>();
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [action, setAction] = useState<Action>();
  const [expanded, setExpanded] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    let active = true;
    setError('');
    api<Teacher[]>('faculty')
      .then((rows) => {
        if (active) setPeople(rows);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [revision, reload]);
  const list = people?.filter((p) =>
    [
      p.name,
      p.email,
      p.mobile,
      p.code,
      ...p.assignments.flatMap((a) => [a.batch.name, a.subject.name]),
      ...p.batches.map((b) => b.name),
    ]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const form =
    !self && action && openSetup ? (
      <FacultyDialog
        action={action}
        close={() => setAction(undefined)}
        openSetup={openSetup}
        saved={(id) => {
          setAction(undefined);
          setExpanded(id);
          setQuery('');
          setReload((v) => v + 1);
        }}
      />
    ) : null;
  if (action && action.kind !== 'remove') return form;
  const removal = form;
  return (
    <section className="mb-4 min-w-0 rounded-2xl border border-black/5 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 p-4">
        {self ? (
          <>
            <h2 className="font-display font-semibold">My teaching assignments</h2>
            <button className={secondary} onClick={openRoster}>
              View students
            </button>
          </>
        ) : (
          <>
            <Input
              type="search"
              aria-label="Search faculty"
              placeholder="Search name, ID, batch or subject"
              className={control + ' sm:max-w-sm'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className={primary} onClick={() => setAction({ kind: 'register' })}>
              <Plus size={16} />
              Add faculty
            </button>
          </>
        )}
      </header>
      {error ? (
        <div className="px-4">
          <Notice>
            {error}{' '}
            <button className="underline" onClick={() => setReload((v) => v + 1)}>
              Retry
            </button>
          </Notice>
        </div>
      ) : !list ? (
        <p role="status" className="p-5 text-sm motion-safe:animate-pulse">
          Loading faculty…
        </p>
      ) : list.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">
          {query ? 'No matching teachers.' : 'No faculty profiles available yet.'}
        </p>
      ) : (
        list.map((p) => {
          const shown = self || expanded === p.id;
          const batches = new Set([
            ...p.batches.map((b) => b.id),
            ...p.assignments.filter((a) => termStatus(a.year) === 'Current').map((a) => a.batch.id),
          ]).size;
          const upcoming = new Set(
            p.assignments.filter((a) => termStatus(a.year) === 'Upcoming').map((a) => a.batch.id),
          ).size;
          const heading = (
            <>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--brand)] text-[var(--ink)]">
                <UserRound size={18} />
              </span>
              <span className="min-w-0 flex-1 break-words">
                <strong className="block">{p.name}</strong>
                <span className="text-xs text-slate-500">
                  {p.code || 'Additional role'} / {batches} active {batches === 1 ? 'batch' : 'batches'}
                  {upcoming > 0 ? ' / ' + upcoming + ' upcoming' : ''}
                </span>
              </span>
              {!self && (
                <span
                  className={
                    'rounded-lg px-2 py-1 text-xs font-semibold ' +
                    (p.pending ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800')
                  }
                >
                  {p.pending ? 'Pending' : 'Active'}
                </span>
              )}
            </>
          );
          return (
            <article className="border-t border-slate-100" key={p.id}>
              {self ? (
                <div className="flex items-center gap-3 p-4 text-sm">{heading}</div>
              ) : (
                <button
                  className="flex w-full items-center gap-2 p-4 text-left text-sm hover:bg-slate-50 sm:gap-4"
                  aria-expanded={shown}
                  onClick={() => setExpanded(shown ? '' : p.id)}
                >
                  {heading}
                  <ChevronDown size={16} className={shown ? 'rotate-180' : ''} />
                </button>
              )}
              {shown && <Profile person={p} self={self} edit={setAction} />}
            </article>
          );
        })
      )}
      {removal}
    </section>
  );
}
