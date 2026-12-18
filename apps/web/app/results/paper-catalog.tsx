import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleX,
  Eye,
  Play,
  Search,
} from 'lucide-react';
import { useState } from 'react';
import { SelectField } from '../shared/select-field';
import { control } from '../shared/field';
import { primary, subtle } from '../students/admission-fields';
import type { Paper } from './exams';

export const when = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export function paperStatus(paper: Paper, now: number) {
  return now >= Date.parse(paper.ends)
    ? 'Closed'
    : now >= Date.parse(paper.starts)
      ? 'Open'
      : 'Scheduled';
}

const statusStyles = {
  Open: { icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  Scheduled: { icon: CalendarDays, color: 'bg-sky-50 text-sky-800 ring-sky-200' },
  Closed: { icon: CircleX, color: 'bg-rose-50 text-rose-800 ring-rose-200' },
};

export function PaperStatus({ paper, now }: { paper: Paper; now: number }) {
  const status = paperStatus(paper, now);
  const { icon: Icon, color } = statusStyles[status];
  return (
    <span
      className={
        'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ' +
        color
      }
    >
      <Icon size={13} aria-hidden="true" />
      {status}
    </span>
  );
}

export function ListPages({
  page,
  count,
  size,
  change,
}: {
  page: number;
  count: number;
  size: number;
  change: (page: number) => void;
}) {
  const pages = Math.ceil(count / size);
  if (pages <= 1) return null;
  return (
    <nav
      aria-label="Pagination"
      className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm"
    >
      <span className="text-slate-600">
        {page * size + 1}–{Math.min((page + 1) * size, count)} of {count}
      </span>
      <div className="flex gap-2">
        <button type="button" className={subtle} disabled={page === 0} onClick={() => change(page - 1)}>
          <ArrowLeft size={15} className="mr-1 inline" />
          Previous
        </button>
        <button
          type="button"
          className={subtle}
          disabled={page + 1 >= pages}
          onClick={() => change(page + 1)}
        >
          Next <ArrowRight size={15} className="ml-1 inline" />
        </button>
      </div>
    </nav>
  );
}

export type PaperFilters = { query: string; status: string; group: string; type: string; page: number };
export const emptyFilters: PaperFilters = { query: '', status: '', group: '', type: '', page: 0 };
const choices = (list: string[]) => list.map((value) => ({ label: value, value }));

export function PaperCatalog({
  papers,
  groupName,
  availableGroups = [],
  groupLabel,
  role,
  now,
  busy,
  filters,
  change,
  details,
  start,
}: {
  papers: Paper[];
  availableGroups?: { id: string; name: string; program: string }[];
  groupName: (id: string) => string | undefined;
  groupLabel: string;
  role: string;
  now: number;
  busy: boolean;
  filters: PaperFilters;
  change: (value: PaperFilters) => void;
  details: (paper: Paper) => void;
  start: (paper: Paper) => void;
}) {
  const staff = role === 'ADMIN' || role === 'FACULTY';
  const names = new Map(availableGroups.map((group) => [group.id, group.name + ' / ' + group.program]));
  for (const paper of papers) {
    if (!names.has(paper.batchId))
      names.set(paper.batchId, groupName(paper.batchId) ?? 'Assigned group');
  }
  const groups = [...names].map(([value, label]) => ({ value, label }));
  const selectedGroup = groups.some((group) => group.value === filters.group) ? filters.group : '';
  const query = filters.query.trim().toLowerCase();
  const filtered = papers
    .filter(
      (p) =>
        (!selectedGroup || p.batchId === selectedGroup) &&
        (!filters.status || paperStatus(p, now) === filters.status) &&
        (!filters.type || (p.series ? 'Exam' : 'Test') === filters.type) &&
        [
          p.title,
          p.series,
          groupName(p.batchId) ?? '',
          ...(!staff ? p.seats.map((s) => s.name) : []),
        ].some((text) => text.toLowerCase().includes(query)),
    )
    .sort((a, b) => {
      const priority = { Open: 0, Scheduled: 1, Closed: 2 };
      const status = paperStatus(a, now);
      return (
        priority[status] - priority[paperStatus(b, now)] ||
        (status === 'Closed'
          ? Date.parse(b.ends) - Date.parse(a.ends)
          : Date.parse(a.starts) - Date.parse(b.starts))
      );
    });
  const size = 8;
  const page = Math.min(filters.page, Math.max(0, Math.ceil(filtered.length / size) - 1));
  const update = (value: Partial<PaperFilters>) => change({ ...filters, ...value, page: 0 });
  const [resetVersion, setResetVersion] = useState(0);
  return (
    <>
      <div
        key={resetVersion}
        className="grid items-end gap-3 rounded-xl border bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr]"
      >
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
          Search papers
          <span className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-slate-500" />
            <input
              className={control + ' pl-9'}
              type="search"
              placeholder="Paper title or exam series"
              value={filters.query}
              onChange={(e) => update({ query: e.target.value })}
            />
          </span>
        </label>
        {staff && (
          <SelectField
            name="paper-group"
            label={groupLabel}
            defaultValue={selectedGroup}
            key={filters.group && !selectedGroup ? 'reset-group' : 'group'}
            options={[{ value: '', label: 'All groups' }, ...groups]}
            onValueChange={(group) => update({ group })}
          />
        )}
        <SelectField
          name="paper-status"
          label="Status"
          defaultValue={filters.status}
          options={[{ value: '', label: 'All statuses' }, ...choices(['Scheduled', 'Open', 'Closed'])]}
          onValueChange={(status) => update({ status })}
        />
        <SelectField
          name="paper-type"
          label="Type"
          defaultValue={filters.type}
          options={[{ value: '', label: 'All types' }, ...choices(['Test', 'Exam'])]}
          onValueChange={(type) => update({ type })}
        />
      </div>
      <div className="my-3 flex items-center justify-between gap-2 text-sm">
        <span aria-live="polite" className="text-slate-600">
          {filtered.length} {filtered.length === 1 ? 'paper' : 'papers'}
        </span>
        {(filters.query || filters.group || filters.status || filters.type) && (
          <button
            className={subtle}
            type="button"
            onClick={() => {
              change(emptyFilters);
              setResetVersion((n) => n + 1);
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {!filtered.length && (
        <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-slate-600">
          {selectedGroup && !papers.some((paper) => paper.batchId === selectedGroup)
            ? 'No papers scheduled for ' + (groupName(selectedGroup) ?? 'this batch') + '.'
            : papers.length
              ? 'No papers match these filters.'
              : 'No papers scheduled yet.'}
        </p>
      )}
      <ul className="grid gap-2">
        {filtered.slice(page * size, (page + 1) * size).map((p) => {
          const seat = p.seats[0];
          const canStart =
            role === 'STUDENT' && seat && !seat.submitted && paperStatus(p, now) === 'Open';
          return (
            <li
              key={p.id}
              className="grid min-w-0 items-center gap-3 rounded-xl border bg-white p-3 transition hover:border-slate-400 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:p-4"
            >
              <div className="min-w-0">
                <p className="break-words text-xs font-medium text-slate-600">
                  {p.series ? 'Exam · ' + p.series : 'Test'}
                  {staff && groupName(p.batchId) ? ' · ' + groupName(p.batchId) : ''}
                </p>
                <h3 className="mt-1 break-words text-base font-semibold">{p.title}</h3>
                <p className="mt-1 text-xs text-slate-600">
                  {when(p.starts)} IST · {p.minutes} min · {p.maximum} marks
                </p>
              </div>
              <PaperStatus paper={p} now={now} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={subtle} onClick={() => details(p)}>
                  <Eye size={15} className="mr-1 inline" />
                  Details
                </button>
                {canStart && (
                  <button type="button" className={primary} disabled={busy} onClick={() => start(p)}>
                    <Play size={15} />
                    {seat.deadline ? 'Resume' : 'Start'}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <ListPages
        page={page}
        count={filtered.length}
        size={size}
        change={(page) => change({ ...filters, page })}
      />
    </>
  );
}
