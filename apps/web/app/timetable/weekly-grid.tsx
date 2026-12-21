'use client';
import { Clock3, Sun } from 'lucide-react';
import { dateLabel, dayName, shift, today, type Lesson, type Week } from './calendar';

function freeTimes(lessons: Lesson[], date: string) {
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const format = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const now = new Date(Date.now() + 330 * 60000).toISOString().slice(11, 16);
  let cursor = Math.max(7 * 60, date === today() ? toMinutes(now) + 1 : 0);
  const free: string[] = [];
  for (const lesson of [...lessons].sort((a, b) => a.start.localeCompare(b.start))) {
    const start = Math.min(toMinutes(lesson.start), 21 * 60);
    if (start > cursor) free.push(`${format(cursor)}–${format(start)}`);
    cursor = Math.max(cursor, toMinutes(lesson.end));
  }
  if (cursor < 21 * 60) free.push(`${format(cursor)}–21:00`);
  return free;
}

export function WeeklyGrid({
  week,
  lessons,
  selected,
  select,
  teacherBookings,
}: {
  week: Week;
  lessons: Lesson[];
  selected: string;
  select: (date: string) => void;
  teacherBookings?: Lesson[];
}) {
  return (
    <section aria-label="Weekly timetable" className="mt-4 space-y-3">
      {teacherBookings && (
        <p className="text-xs text-slate-600">
          Faculty free time is shown between 07:00 and 21:00 IST. Cancelled sessions keep their time
          reserved.
        </p>
      )}
      <div className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-7">
        {Array.from({ length: 7 }, (_, index) => {
          const date = shift(week.monday, index);
          const holiday = week.holidays.find((item) => item.date === date);
          const classes = lessons
            .filter((item) => item.date === date)
            .sort((a, b) => a.start.localeCompare(b.start));
          const available =
            teacherBookings && !holiday && date >= today()
              ? freeTimes(
                  teacherBookings.filter((item) => item.date === date),
                  date,
                )
              : undefined;
          return (
            <div key={date} className="min-w-0 overflow-hidden rounded-xl border bg-white">
              <button
                type="button"
                aria-pressed={selected === date}
                onClick={() => select(date)}
                className={
                  'flex w-full flex-wrap items-center justify-between gap-1 px-3 py-2 text-left text-xs font-semibold ' +
                  (selected === date
                    ? 'bg-[var(--brand)] text-[var(--ink)]'
                    : 'bg-slate-50 text-slate-700')
                }
              >
                <span>{dayName(date).slice(0, 3)}</span>
                <span>{dateLabel(date).split(' ').slice(0, 2).join(' ')}</span>
              </button>
              <div className="grid min-w-0 gap-2 p-2">
                {holiday && (
                  <p className="flex items-center gap-1 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                    <Sun size={14} className="shrink-0" /> {holiday.name}
                  </p>
                )}
                {classes.map((lesson) => (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => select(date)}
                    className={
                      'grid min-w-0 gap-1 rounded-lg border p-2 text-left text-xs hover:bg-slate-50 ' +
                      (holiday || lesson.cancelled
                        ? 'bg-slate-100 text-slate-500'
                        : 'border-[color-mix(in_srgb,var(--brand)_18%,white)] bg-[color-mix(in_srgb,var(--brand)_7%,white)]')
                    }
                  >
                    <span className="flex flex-wrap items-center gap-1 font-medium">
                      <Clock3 size={12} /> {lesson.start}–{lesson.end}
                    </span>
                    <strong className="break-words">{lesson.subject}</strong>
                    <span className="break-words">{lesson.batch}</span>
                    <span className="break-words">{lesson.teacher}</span>
                    {(holiday || lesson.cancelled) && (
                      <span>{lesson.cancelled ? 'Cancelled' : 'Holiday'}</span>
                    )}
                  </button>
                ))}
                {!classes.length && !holiday && (
                  <p className="p-2 text-xs text-slate-500">No classes</p>
                )}
                {available && (
                  <div className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900">
                    <strong>Free slots</strong>
                    {available.length ? (
                      available.map((time) => <p key={time}>{time}</p>)
                    ) : (
                      <p>None</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
