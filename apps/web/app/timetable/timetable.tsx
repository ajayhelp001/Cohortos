'use client';
import { useEffect, useState } from 'react';
import { CalendarDays, ChevronRight, Pencil, Plus, Sun, LayoutGrid } from 'lucide-react';
import { api } from '../shared/request';
import { Notice, Input } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { control } from '../shared/field';
import {
  type Week,
  type Edit,
  type Lesson,
  primary,
  secondary,
  today,
  dateLabel,
  dayName,
  shift,
  isUpcoming,
} from './calendar';
import { DateNavigation } from './date-navigation';
import { PeriodDialog } from './period-dialog';
import { WeeklyGrid } from './weekly-grid';
import type { Teacher } from '../faculty/types';

type Props = {
  role: string;
  revision: unknown;
  faculty: () => void;
  initialDate?: string;
  initialChild?: string;
  initialAssignment?: string;
  backToPlan?: () => void;
};
export default function Timetable({
  role,
  revision,
  faculty,
  initialDate,
  initialChild,
  initialAssignment,
  backToPlan,
}: Props) {
  const [day, setDay] = useState(initialDate ?? today);
  const [child, setChild] = useState(initialChild ?? '');
  const [week, setWeek] = useState<Week>();
  const [query, setQuery] = useState('');
  const [edit, setEdit] = useState<Edit | undefined>(() =>
    role === 'ADMIN' && initialAssignment
      ? {
          kind: 'schedule',
          date: [initialDate ?? today(), today()].sort()[1],
          assignmentId: initialAssignment,
        }
      : undefined,
  );
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [view, setView] = useState<'day' | 'week'>('day');
  const [teacherId, setTeacherId] = useState('');
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [teacherError, setTeacherError] = useState('');
  useEffect(() => {
    const refresh = () => setRetry((v) => v + 1);
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  const admin = role === 'ADMIN';
  useEffect(() => {
    if (!admin) return;
    let active = true;
    api<Teacher[]>('faculty')
      .then((rows) => {
        if (active) {
          setTeachers(rows);
          setTeacherError('');
        }
      })
      .catch((e) => {
        if (active) setTeacherError(e.message);
      });
    return () => {
      active = false;
    };
  }, [admin, revision, retry]);
  const monday = shift(day, -((new Date(day).getUTCDay() + 6) % 7));
  useEffect(() => {
    let active = true;
    setError('');
    setWeek(undefined);
    const params = new URLSearchParams({ date: monday });
    if (child) params.set('child', child);
    api<Week>('timetable?' + params)
      .then((w) => {
        if (active) setWeek(w);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [monday, child, revision, retry]);
  const matches = (week?.lessons || []).filter(
    (l) =>
      (!teacherId || l.memberId === teacherId) &&
      [l.batch, l.teacher, l.subject, l.year]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const upcoming = (week?.upcoming || []).filter(
    (l) =>
      (!teacherId || l.memberId === teacherId) &&
      [l.batch, l.teacher, l.subject, l.year]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const [expanded, setExpanded] = useState(false);
  const holiday = week?.holidays.find((h) => h.date === day);
  const editable = admin && day >= today();
  const visible = matches.filter((l) => l.date === day);
  function openClassEdit(lesson: Lesson) {
    setEdit({ kind: 'reschedule', date: lesson.date, lesson });
    window.scrollTo(0, 0);
  }
  if (edit && (edit.kind === 'schedule' || edit.kind === 'holiday' || edit.kind === 'reschedule'))
    return (
      <PeriodDialog
        edit={edit}
        close={() => (backToPlan ? backToPlan() : setEdit(undefined))}
        faculty={faculty}
        saved={(date) => {
          if (backToPlan) {
            backToPlan();
            return;
          }
          setEdit(undefined);
          setDay(date);
          setQuery('');
          setRetry((v) => v + 1);
        }}
      />
    );
  return (
    <section
      id="schedule-day"
      className="scroll-mt-24 min-w-0 rounded-2xl border border-black/5 bg-white p-3 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <DateNavigation day={day} select={setDay} />
        {admin && (
          <div className="flex flex-wrap gap-2 [&>button]:grow [&>button]:px-2 [&>button]:text-xs sm:[&>button]:px-4 sm:[&>button]:text-sm">
            <button
              className={secondary}
              onClick={() => setEdit({ kind: 'holiday', date: editable ? day : today() })}
            >
              <Sun size={16} />
              Add holiday
            </button>
            <button
              className={primary}
              onClick={() => setEdit({ kind: 'schedule', date: editable ? day : today() })}
            >
              <Plus size={16} />
              Schedule class
            </button>
          </div>
        )}
      </div>
      {admin && (
        <div className="mt-4 grid items-end gap-3 sm:grid-cols-2">
          <Input
            className={control}
            aria-label="Filter schedule"
            placeholder="Search batch, teacher or subject"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <SelectField
            name="facultyAvailability"
            label="Faculty availability"
            defaultValue={teacherId}
            options={[
              { value: '', label: 'All faculty' },
              ...teachers.map((t) => ({
                value: t.id,
                label: t.name + (t.code ? ' · ' + t.code : ''),
              })),
            ]}
            onValueChange={(value) => {
              setTeacherId(value);
              if (value) setView('week');
            }}
          />
          {teacherError && (
            <p role="alert" className="text-xs text-rose-700">
              {teacherError}
            </p>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2" aria-label="Timetable view">
        <button
          type="button"
          aria-pressed={view === 'day'}
          className={view === 'day' ? primary : secondary}
          onClick={() => setView('day')}
        >
          <CalendarDays size={16} /> Day view
        </button>
        <button
          type="button"
          aria-pressed={view === 'week'}
          className={view === 'week' ? primary : secondary}
          onClick={() => setView('week')}
        >
          <LayoutGrid size={16} /> Week view
        </button>
      </div>
      {error ? (
        <Notice>
          {error}{' '}
          <button
            className="underline"
            onClick={() => {
              setChild('');
              setRetry((v) => v + 1);
            }}
          >
            Retry
          </button>
        </Notice>
      ) : !week || week.monday !== monday ? (
        <p
          className="my-5 rounded-xl bg-slate-50 p-5 text-sm motion-safe:animate-pulse"
          role="status"
        >
          Loading timetable…
        </p>
      ) : week.noEnrollment ? (
        <p className="py-5 text-center text-sm text-slate-500">
          No active student is linked to this account.
        </p>
      ) : (
        <>
          {week.children.length > 0 && (
            <div className="mt-4 max-w-sm">
              <SelectField
                key={child}
                name="child"
                label="Student"
                defaultValue={child || undefined}
                onValueChange={setChild}
                options={[...week.children]
                  .sort((a, b) => Number(b.id === child) - Number(a.id === child))
                  .map((c) => ({ value: c.id, label: c.name + ' · ' + c.code }))}
              />
            </div>
          )}
          {view === 'week' ? (
            <WeeklyGrid
              week={week}
              lessons={matches}
              selected={day}
              select={setDay}
              teacherBookings={
                teacherId ? week.lessons.filter((l) => l.memberId === teacherId) : undefined
              }
            />
          ) : (
            <div className="mt-4 grid grid-cols-7 gap-0.5 rounded-2xl bg-slate-50 p-1 sm:gap-2">
              {Array.from({ length: 7 }, (_, i) => {
                const date = shift(monday, i);
                const off = week.holidays.find((h) => h.date === date);
                const count = matches.filter((l) => l.date === date && !l.cancelled).length;
                return (
                  <button
                    key={date}
                    aria-pressed={date === day}
                    aria-label={
                      dayName(date) +
                      ' ' +
                      dateLabel(date) +
                      ', ' +
                      (off ? off.name : count + ' classes')
                    }
                    onClick={() => setDay(date)}
                    className={
                      'grid min-w-0 justify-items-center gap-1 rounded-xl border py-2 transition sm:py-3 ' +
                      (date === day
                        ? 'border-transparent bg-[var(--brand)] text-[var(--ink)]'
                        : date === today()
                          ? 'border-[var(--brand)]'
                          : 'border-transparent hover:bg-white')
                    }
                  >
                    <span className="text-[10px] sm:text-xs">{dayName(date).slice(0, 2)}</span>
                    <b className="text-sm tabular-nums sm:text-xl">{date.slice(-2)}</b>
                    {off ? (
                      <Sun size={16} />
                    ) : (
                      <>
                        <span
                          className={
                            'size-1.5 rounded-full sm:hidden ' +
                            (count
                              ? date === day
                                ? 'bg-current'
                                : 'bg-[var(--brand)]'
                              : 'bg-transparent')
                          }
                        />
                        <span className="hidden text-xs sm:block">
                          {count}
                          <span className="hidden sm:inline">
                            {count === 1 ? ' class' : ' classes'}
                          </span>
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <div key={day} className="mt-6 grid min-w-0 grid-cols-1 gap-3 motion-safe:animate-reveal">
            <h2 className="font-display font-semibold">
              {dayName(day)}, {dateLabel(day)}
            </h2>
            {holiday && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                <strong className="min-w-0 break-words">Holiday · {holiday.name}</strong>
                {editable && (
                  <button
                    className={secondary}
                    onClick={() => setEdit({ kind: 'reopen', date: day })}
                  >
                    Remove holiday
                  </button>
                )}
              </div>
            )}
            {visible.map((l) => (
              <article
                key={l.id}
                className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border p-4"
              >
                <div className="w-full text-sm font-semibold sm:w-32">
                  {l.start} – {l.end}
                </div>
                <div className="min-w-0 flex-1 break-words text-sm">
                  <b>{l.subject}</b>
                  <p className="mt-1 text-slate-600">
                    {l.batch} · {l.teacher}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{l.year}</p>
                </div>
                <span
                  className={
                    'rounded-full px-2.5 py-1 text-xs font-semibold ' +
                    (l.cancelled
                      ? 'bg-rose-50 text-rose-700'
                      : holiday
                        ? 'bg-amber-50 text-amber-900'
                        : 'bg-emerald-50 text-emerald-800')
                  }
                >
                  {l.cancelled ? 'Cancelled' : holiday ? 'Holiday' : 'Scheduled'}
                </span>
                {editable && !holiday && (
                  <div className="flex w-full flex-wrap gap-2 lg:w-auto">
                    {!l.cancelled && isUpcoming(l) && (
                      <button className={secondary} onClick={() => openClassEdit(l)}>
                        <Pencil size={15} aria-hidden="true" /> Edit class
                      </button>
                    )}
                    <button
                      className={secondary}
                      onClick={() =>
                        setEdit({ kind: l.cancelled ? 'restore' : 'cancel', date: day, lesson: l })
                      }
                    >
                      {l.cancelled ? 'Restore class' : 'Cancel class'}
                    </button>
                    <button
                      className={secondary}
                      onClick={() => setEdit({ kind: 'stop', date: day, lesson: l })}
                    >
                      {l.continues ? 'End series' : 'Remove slot'}
                    </button>
                  </div>
                )}
              </article>
            ))}
            {!visible.length && !holiday && (
              <div className="grid justify-items-center gap-3 rounded-xl bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">
                <CalendarDays size={22} />
                {query ? 'No matching classes on this day.' : 'No classes scheduled for this day.'}
              </div>
            )}
          </div>
          <section className="mt-5 border-t pt-4">
            <h2 className="font-display font-semibold">Upcoming classes</h2>
            <p className="mb-3 text-xs text-slate-500">Next session for each class · IST</p>
            {!upcoming.length && (
              <p className="py-3 text-sm text-slate-500">
                {query ? 'No matching upcoming classes.' : 'No upcoming classes scheduled.'}
              </p>
            )}
            {(expanded ? upcoming : upcoming.slice(0, 5)).map((l) => (
              <div key={l.id} className="flex min-w-0 flex-wrap items-center gap-2 border-t">
                <button
                  onClick={() => {
                    setDay(l.date);
                    document.getElementById('schedule-day')?.scrollIntoView({ block: 'start' });
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left transition hover:bg-slate-50"
                >
                  <span className="grid w-12 shrink-0 justify-items-center rounded-xl bg-[var(--brand)] py-2 text-xs font-semibold text-[var(--ink)]">
                    <span>{dateLabel(l.date).split(' ')[1]}</span>
                    <span className="text-lg">{l.date.slice(-2)}</span>
                  </span>
                  <span className="grid min-w-0 flex-1 gap-1 break-words text-xs text-slate-600">
                    <strong className="text-sm text-slate-900">
                      {l.subject} · {l.batch}
                    </strong>
                    <span>
                      {dayName(l.date)}, {dateLabel(l.date)}
                    </span>
                    <span className="font-semibold">
                      {l.start} – {l.end}
                    </span>
                    {role !== 'FACULTY' && <span>{l.teacher}</span>}
                    {l.firstDate >= today() && l.firstDate !== l.date && (
                      <span>Series starts {dateLabel(l.firstDate)}</span>
                    )}
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-slate-400" />
                </button>
                {admin && isUpcoming(l) && (
                  <button className={secondary + ' shrink-0'} onClick={() => openClassEdit(l)}>
                    <Pencil size={15} aria-hidden="true" /> Edit class
                  </button>
                )}
              </div>
            ))}
            {upcoming.length > 5 && (
              <button className={secondary} onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Show less' : 'View all (' + upcoming.length + ')'}
              </button>
            )}
          </section>
        </>
      )}
      {edit && (
        <PeriodDialog
          edit={edit}
          close={() => setEdit(undefined)}
          faculty={faculty}
          saved={(date) => {
            setEdit(undefined);
            setDay(date);
            setQuery('');
            setRetry((v) => v + 1);
          }}
        />
      )}
    </section>
  );
}
