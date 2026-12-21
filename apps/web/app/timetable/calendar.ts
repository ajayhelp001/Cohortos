export type Lesson = {
  id: string;
  date: string;
  start: string;
  end: string;
  subject: string;
  batch: string;
  teacher: string;
  year: string;
  cancelled: boolean;
  continues: boolean;
  assignmentId?: string;
  memberId?: string;
  lastDate?: string;
};
export type Week = {
  monday: string;
  children: { id: string; name: string; code: string }[];
  holidays: { date: string; name: string }[];
  lessons: Lesson[];
  upcoming: (Lesson & {firstDate:string})[];
  noEnrollment?: boolean;
};
export type Edit =
  | { kind: 'schedule' | 'holiday' | 'reopen'; date: string; assignmentId?: string }
  | { kind: 'cancel' | 'restore' | 'stop' | 'reschedule'; date: string; lesson: Lesson };
export const isUpcoming = (lesson: Lesson) =>
  lesson.date + 'T' + lesson.start > new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);
export const primary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 min-h-11 text-sm font-semibold text-[var(--ink)] transition hover:brightness-95 disabled:opacity-50';
export const secondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-3 min-h-11 text-sm font-medium transition hover:bg-slate-50 disabled:opacity-50';
export const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export function shift(date: string, n: number) {
  return new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
}
export const dayName = (day: string) =>
  new Date(day).toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'long' });
export const dateLabel = (day: string) =>
  new Date(day).toLocaleDateString('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
