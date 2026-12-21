'use client';
import { ArrowLeft, CalendarCheck2, Clock3, Save, X } from 'lucide-react';
import { useState, useEffect, useRef, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ValidatedForm, Notice, Input, Hint } from '../shared/feedback';
import { control, Field, labelStyle } from '../shared/field';
import { SelectField } from '../shared/select-field';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { api } from '../shared/request';
import type { Teacher } from '../faculty/types';
import { type Edit, primary, secondary, dayName, dateLabel, today } from './calendar';

const titles = {
  schedule: 'Schedule class',
  reschedule: 'Edit class',
  holiday: 'Add holiday',
  reopen: 'Remove holiday',
  stop: 'End series',
  cancel: 'Cancel class',
  restore: 'Restore class',
};
const messages = {
  schedule: 'Class scheduled',
  reschedule: 'Class updated',
  holiday: 'Holiday added',
  reopen: 'Holiday removed',
  stop: 'Series ended',
  cancel: 'Class cancelled',
  restore: 'Class restored',
};
type Conflict = {
  id: string;
  date: string;
  start: string;
  end: string;
  teacher: string;
  batch: string;
  subject: string;
  reason: string;
};
type TimeSlot = { startTime: string; endTime: string };
type Availability = { conflicts: Conflict[]; suggestions: TimeSlot[] };
function scheduleFields(form: HTMLFormElement, weekly: boolean) {
  const values = new FormData(form);
  const firstDate = String(values.get('firstDate') ?? '');
  return {
    assignmentId: String(values.get('assignmentId') ?? ''),
    firstDate,
    lastDate: weekly ? String(values.get('lastDate') ?? '') : firstDate,
    startTime: String(values.get('startTime') ?? ''),
    endTime: String(values.get('endTime') ?? ''),
  };
}

export function PeriodDialog({
  edit,
  close,
  saved,
  faculty,
}: {
  edit: Edit;
  close: () => void;
  saved: (date: string) => void;
  faculty: () => void;
}) {
  const { dialog, motion, dismiss, closing } = useDialogMotion();
  const original = edit.kind === 'reschedule' ? edit.lesson : undefined;
  const [teachers, setTeachers] = useState<Teacher[]>();
  const [first, setFirst] = useState(edit.date);
  const [times, setTimes] = useState<TimeSlot>({
    startTime: original?.start ?? '09:00',
    endTime: original?.end ?? '10:00',
  });
  const [assignment, setAssignment] = useState(
    original?.assignmentId ?? ('assignmentId' in edit ? edit.assignmentId : undefined) ?? '',
  );
  const [weekly, setWeekly] = useState(original?.continues ?? true);
  const [weekdays, setWeekdays] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { kind } = edit;
  const scheduling = kind === 'schedule' || kind === 'reschedule';
  const isFormPage = scheduling || kind === 'holiday';
  const [preview, setPreview] = useState<Availability & { signature: string }>();
  const [checking, setChecking] = useState(false);
  const sequence = useRef(0);
  function resetPreview() {
    sequence.current++;
    setChecking(false);
    setPreview(undefined);
    setError('');
  }
  function currentSchedule(form: HTMLFormElement) {
    return {
      ...scheduleFields(form, weekly),
      ...(original ? { lessonId: original.id, fromDate: edit.date } : {}),
      ...(kind === 'schedule' && weekly && weekdays !== null ? { weekdays } : {}),
    };
  }
  async function checkAvailability(fields: ReturnType<typeof currentSchedule>) {
    resetPreview();
    if (
      Object.values(fields).some((value) => !value) ||
      ('weekdays' in fields && !fields.weekdays?.length)
    ) {
      setError('Choose a teaching assignment, dates and times before checking availability.');
      return;
    }
    const request = sequence.current;
    setChecking(true);
    try {
      const result =
        'weekdays' in fields
          ? await api<Availability>('timetable/preview-weekly', 'POST', fields)
          : await api<Availability>(
              'timetable/preview?' +
                new URLSearchParams(
                  Object.entries(fields).map(([key, value]) => [key, String(value)]),
                ),
            );
      if (request === sequence.current)
        setPreview({ ...result, signature: JSON.stringify(fields) });
    } catch (error) {
      if (request === sequence.current) setError((error as Error).message);
    } finally {
      if (request === sequence.current) setChecking(false);
    }
  }
  const title =
    kind === 'stop' && 'lesson' in edit && !edit.lesson.continues ? 'Remove slot' : titles[kind];
  useEffect(() => {
    const node = dialog.current;
    if (!isFormPage) node?.showModal();
    let active = true;
    if (scheduling)
      api<Teacher[]>('faculty')
        .then((v) => {
          if (active) setTeachers(v);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
      node?.close();
      sequence.current++;
    };
  }, [dialog, scheduling, isFormPage]);
  const choices = teachers?.flatMap((t) =>
    t.assignments
      .filter((a) => (a.term ?? a.year).endsOn.slice(0, 10) >= today())
      .map((a) => ({ ...a, bounds: a.term ?? a.year, teacher: t.name })),
  );
  const current = choices?.find((a) => a.id === assignment);
  const empty = scheduling && choices?.length === 0;
  function cancel() {
    if (!busy) {
      if (isFormPage) close();
      else dismiss(close);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (closing || busy || empty) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const payload = scheduling
      ? currentSchedule(e.currentTarget)
      : kind === 'holiday'
        ? values
        : {
            date: edit.date,
            confirmed: true,
            ...('lesson' in edit ? { lessonId: edit.lesson.id } : {}),
          };
    if (
      scheduling &&
      (!preview || preview.conflicts.length || preview.signature !== JSON.stringify(payload))
    ) {
      setError('Check availability for the current schedule before saving.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result =
        'weekdays' in payload
          ? await api<{ changed?: boolean; firstDate?: string }>(
              'timetable/schedule-weekly',
              'POST',
              payload,
            )
          : await api<{ changed?: boolean; firstDate?: string }>('timetable', 'POST', {
              action: kind,
              ...payload,
            });
      if (result.changed === false) toast.info('Schedule already matches these details');
      else toast.success(messages[kind]);
      const date = result.firstDate ?? String(values.firstDate || values.date || edit.date);
      if (isFormPage) saved(date);
      else dismiss(() => saved(date));
    } catch (e) {
      const msg = (e as Error).message;
      if (scheduling) setPreview(undefined);
      setError(msg);
      toast.error(msg);
      setBusy(false);
    }
  }
  const form = (
    <ValidatedForm
      onSubmit={submit}
      className={isFormPage ? 'flex flex-col' : 'flex max-h-[90dvh] flex-col'}
    >
      <header className="flex shrink-0 items-center justify-between border-b px-5 py-3">
        <h2 id="period-title" className="font-display text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          disabled={busy}
          onClick={cancel}
          aria-label="Close"
          className="grid size-10 place-items-center rounded-lg hover:bg-slate-50"
        >
          <X size={18} />
        </button>
      </header>
      <div
        onInputCapture={(event) => {
          if (scheduling && event.target instanceof HTMLInputElement) resetPreview();
        }}
        className={
          isFormPage
            ? 'grid min-w-0 grid-cols-1 gap-4 p-5 text-sm'
            : 'grid min-h-0 grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-5 text-sm'
        }
      >
        {scheduling ? (
          empty ? (
            <Notice warning>
              Assign a subject and batch to a teacher in Faculty before scheduling a class.
            </Notice>
          ) : !choices ? (
            !error && <p role="status">Loading faculty assignments…</p>
          ) : (
            <>
              {original && (
                <p className="rounded-xl border bg-slate-50 p-3 text-slate-700">
                  Editing {original.subject} for {original.batch} from {dateLabel(edit.date)}{' '}
                  onward. Earlier sessions and attendance are preserved. Students and linked parents
                  will receive an in-app update.
                </p>
              )}
              <SelectField
                name="assignmentId"
                label="Teaching assignment"
                placeholder="Choose batch, subject and teacher"
                required
                defaultValue={current?.id}
                options={choices.map((a) => ({
                  value: a.id,
                  label: [a.batch.name, a.subject.name, a.teacher, a.year.name].join(' · '),
                }))}
                onValueChange={(v) => {
                  resetPreview();
                  setAssignment(v);
                  const y = choices.find((a) => a.id === v)?.bounds;
                  if (y && (first < y.startsOn.slice(0, 10) || first > y.endsOn.slice(0, 10)))
                    setFirst([today(), y.startsOn.slice(0, 10)].sort()[1]);
                }}
              />
              {current && (
                <p className="break-words text-xs text-slate-600">
                  {current.subject.name} · {current.teacher} · {current.batch.name}
                  <br />
                  {dateLabel(current.bounds.startsOn)} – {dateLabel(current.bounds.endsOn)}
                </p>
              )}
              <label className={labelStyle}>
                First class
                <Input
                  type="date"
                  className={control}
                  name="firstDate"
                  value={first}
                  required
                  min={[today(), current?.bounds.startsOn.slice(0, 10) ?? today()].sort()[1]}
                  max={current?.bounds.endsOn.slice(0, 10)}
                  onChange={(e) => setFirst(e.target.value)}
                />
                <Hint name="firstDate" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(['startTime', 'endTime'] as const).map((name) => (
                  <label key={name} className={labelStyle}>
                    {name === 'startTime' ? 'Start · IST' : 'End · IST'}
                    <Input
                      type="time"
                      name={name}
                      className={control}
                      value={times[name]}
                      onChange={(event) => setTimes({ ...times, [name]: event.target.value })}
                      required
                    />
                    <Hint name={name} />
                  </label>
                ))}
              </div>
              <label className="flex min-h-10 items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={weekly}
                  onChange={(e) => {
                    setWeekly(e.target.checked);
                    resetPreview();
                  }}
                  className="size-4 accent-[var(--brand)]"
                />
                {kind === 'schedule'
                  ? 'Repeat weekly'
                  : `Repeat every ${first ? dayName(first) : 'week'}`}
              </label>
              {kind === 'schedule' && weekly && (
                <fieldset className="grid gap-2">
                  <legend className="mb-1 font-medium">Teaching days</legend>
                  <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
                      const selected = weekdays ?? [new Date(first || edit.date).getUTCDay()];
                      const active = selected.includes(dow);
                      return (
                        <button
                          key={dow}
                          type="button"
                          aria-pressed={active}
                          className={active ? primary : secondary}
                          onClick={() => {
                            setWeekdays(
                              active
                                ? selected.filter((day) => day !== dow)
                                : [...selected, dow].sort((a, b) => a - b),
                            );
                            resetPreview();
                          }}
                        >
                          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow]}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-600">
                    All chosen days use the same time and are checked together.
                  </p>
                </fieldset>
              )}
              {weekly && (
                <Field
                  key={assignment}
                  type="date"
                  name="lastDate"
                  label="Repeat through"
                  defaultValue={
                    current?.id === original?.assignmentId && original?.continues
                      ? original.lastDate
                      : current?.bounds.endsOn.slice(0, 10)
                  }
                />
              )}
              <section
                className="space-y-3 rounded-xl border bg-slate-50 p-4"
                aria-label="Schedule availability"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-semibold">
                      <CalendarCheck2 size={16} />
                      Availability
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Check the batch and teacher for every date in this series.
                    </p>
                  </div>
                  <button
                    type="button"
                    className={secondary}
                    disabled={busy || checking}
                    onClick={(event) => {
                      const form = event.currentTarget.form;
                      if (form) void checkAvailability(currentSchedule(form));
                    }}
                  >
                    {checking ? 'Checking?' : 'Check availability'}
                  </button>
                </div>
                {preview &&
                  (!preview.conflicts.length ? (
                    <p
                      role="status"
                      className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800"
                    >
                      No timetable clashes found. You can schedule this class.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p role="alert" className="font-semibold text-rose-800">
                        This slot overlaps an existing booking.
                      </p>
                      <ul className="grid gap-2 sm:grid-cols-2">
                        {preview.conflicts.map((slot) => (
                          <li
                            key={slot.id}
                            className="min-w-0 rounded-lg border border-rose-200 bg-white p-3"
                          >
                            <span className="rounded-full bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-800">
                              {slot.reason} booked
                            </span>
                            <p className="mt-2 font-semibold">
                              {dayName(slot.date)}, {dateLabel(slot.date)} / {slot.start}?{slot.end}{' '}
                              IST
                            </p>
                            <p className="mt-1 break-words text-sm">
                              {slot.batch} / {slot.subject} / {slot.teacher}
                            </p>
                          </li>
                        ))}
                      </ul>
                      <div className="space-y-2 border-t border-slate-200 pt-3">
                        <h4 className="font-semibold">Nearest free times</h4>
                        <p className="text-xs text-slate-600">
                          Same dates and duration. Suggestions are between 7 am and 9 pm IST.
                        </p>
                        {preview.suggestions.length ? (
                          <ul className="flex flex-wrap gap-2">
                            {preview.suggestions.map((slot) => (
                              <li key={slot.startTime}>
                                <button
                                  type="button"
                                  className={secondary}
                                  disabled={busy}
                                  onClick={(event) => {
                                    const form = event.currentTarget.form;
                                    if (!form) return;
                                    setTimes(slot);
                                    void checkAvailability({ ...currentSchedule(form), ...slot });
                                  }}
                                >
                                  <Clock3 size={16} aria-hidden="true" />
                                  Use {slot.startTime}–{slot.endTime}
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-slate-600">
                            No free time fits this duration. Try changing the date or repeat range.
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
              </section>
            </>
          )
        ) : kind === 'holiday' ? (
          <>
            <Field name="name" label="Holiday name" placeholder="Institute holiday" />
            <Field type="date" name="date" label="Date" defaultValue={edit.date} />
            <p>
              All batches will show this holiday. Scheduled classes on this date will be paused.
            </p>
          </>
        ) : (
          <>
            <strong>
              {dayName(edit.date)}, {dateLabel(edit.date)}
            </strong>
            {'lesson' in edit && (
              <p className="break-words">
                {edit.lesson.subject} · {edit.lesson.batch} · {edit.lesson.teacher}
                <br />
                {edit.lesson.start} – {edit.lesson.end} IST
              </p>
            )}
            <Notice warning>
              {kind === 'stop'
                ? 'This removes this occurrence and all later classes in the series. Earlier dates are preserved.'
                : kind === 'cancel'
                  ? 'Only this date will be cancelled. The time stays reserved until the series ends.'
                  : kind === 'reopen'
                    ? 'All scheduled classes will resume except individually cancelled classes.'
                    : 'This class will return to the timetable on this date.'}
            </Notice>
          </>
        )}
        {error && <Notice>{error}</Notice>}
      </div>
      <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-slate-50 p-4">
        <button className={secondary} type="button" disabled={busy} onClick={cancel}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back
        </button>
        {empty ? (
          <button className={primary} type="button" onClick={faculty}>
            Open faculty
          </button>
        ) : (
          <button
            className={primary}
            disabled={
              busy || (scheduling && (!preview || preview.conflicts.length > 0 || checking))
            }
          >
            {original && <Save size={16} aria-hidden="true" />}
            {busy ? 'Saving…' : original ? 'Save changes' : title}
          </button>
        )}
      </footer>
    </ValidatedForm>
  );
  if (isFormPage)
    return (
      <section className="min-w-0 overflow-hidden rounded-2xl border bg-white shadow-sm">
        {form}
      </section>
    );
  return (
    <dialog
      aria-labelledby="period-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      className={
        motion +
        'm-auto max-h-none w-[min(94vw,32rem)] max-w-none overflow-hidden rounded-3xl bg-white shadow-xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-sm'
      }
    >
      {form}
    </dialog>
  );
}
