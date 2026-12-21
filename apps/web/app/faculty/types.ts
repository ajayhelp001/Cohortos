import type { Batch } from '../shared/types';
type Item = { id: string; name: string };
export type Assignment = {
  id: string;
  year: Item & { startsOn: string; endsOn: string };
  batch: Batch;
  subject: Item;
  term?: { startsOn: string; endsOn: string };
};
export type Teacher = Item & {
  code: string | null;
  email: string;
  mobile: string | null;
  pending: boolean;
  verified: boolean;
  batches: Batch[];
  assignments: Assignment[];
};
export type Action =
  | { kind: 'register' }
  | { kind: 'assign'; person: Teacher }
  | { kind: 'remove'; person: Teacher; target: Assignment | Batch };
export function termDate(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value));
}
export function termStatus(year: Assignment['year']) {
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  return today < year.startsOn.slice(0, 10)
    ? 'Upcoming'
    : today > year.endsOn.slice(0, 10)
      ? 'Ended'
      : 'Current';
}
export const primary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 min-h-11 text-sm font-semibold text-[var(--ink)] transition hover:brightness-95 disabled:opacity-50';
export const secondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-3 min-h-11 text-sm font-medium transition hover:bg-slate-50';
