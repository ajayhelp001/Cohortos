'use client';
import { ArrowLeft } from 'lucide-react';
import { useState, useEffect, type FormEvent } from 'react';
import { X } from 'lucide-react';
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
  holiday: 'Add holiday',
  reopen: 'Remove holiday',
  stop: 'End series',
  cancel: 'Cancel class',
  restore: 'Restore class',
};
const messages = {
  schedule: 'Class scheduled',
  holiday: 'Holiday added',
  reopen: 'Holiday removed',
  stop: 'Series ended',
  cancel: 'Class cancelled',
  restore: 'Class restored',
};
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
  const [teachers, setTeachers] = useState<Teacher[]>();
  const [first, setFirst] = useState(edit.date);
  const [assignment, setAssignment] = useState('');
  const [weekly, setWeekly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { kind } = edit;
  const title =
    kind === 'stop' && 'lesson' in edit && !edit.lesson.continues ? 'Remove slot' : titles[kind];
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    let active = true;
    if (kind === 'schedule')
      api<Teacher[]>('faculty')
        .then((v) => {
          if (active) setTeachers(v);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
      node.close();
    };
  }, [dialog, kind]);
  const choices = teachers?.flatMap((t) =>
    t.assignments
      .filter((a) => a.year.endsOn.slice(0, 10) >= today())
      .map((a) => ({ ...a, teacher: t.name })),
  );
  const current = choices?.find((a) => a.id === assignment);
  const empty = kind === 'schedule' && choices?.length === 0;
  function cancel() {
    if (!busy) dismiss(close);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (closing || busy || empty) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const payload =
      kind === 'schedule'
        ? { ...values, lastDate: weekly ? values.lastDate : values.firstDate }
        : kind === 'holiday'
          ? values
          : {
              date: edit.date,
              confirmed: true,
              ...('lesson' in edit ? { lessonId: edit.lesson.id } : {}),
            };
    setBusy(true);
    setError('');
    try {
      await api('timetable', 'POST', { action: kind, ...payload });
      toast.success(messages[kind]);
      dismiss(() => saved(String(values.firstDate || values.date || edit.date)));
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      toast.error(msg);
      setBusy(false);
    }
  }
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
      <ValidatedForm onSubmit={submit} className="flex max-h-[90dvh] flex-col">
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
        <div className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-5 text-sm">
          {kind === 'schedule' ? (
            empty ? (
              <Notice warning>
                Assign a subject and batch to a teacher in Faculty before scheduling a class.
              </Notice>
            ) : !choices ? (
              !error && <p role="status">Loading faculty assignments…</p>
            ) : (
              <>
                <SelectField
                  name="assignmentId"
                  label="Teaching assignment"
                  placeholder="Choose batch, subject and teacher"
                  required
                  options={choices.map((a) => ({
                    value: a.id,
                    label: [a.batch.name, a.subject.name, a.teacher, a.year.name].join(' · '),
                  }))}
                  onValueChange={(v) => {
                    setAssignment(v);
                    const y = choices.find((a) => a.id === v)?.year;
                    if (y && (first < y.startsOn.slice(0, 10) || first > y.endsOn.slice(0, 10)))
                      setFirst([today(), y.startsOn.slice(0, 10)].sort()[1]);
                  }}
                />
                {current && (
                  <p className="break-words text-xs text-slate-600">
                    {current.subject.name} · {current.teacher} · {current.batch.name}
                    <br />
                    {dateLabel(current.year.startsOn)} – {dateLabel(current.year.endsOn)}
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
                    min={today()}
                    onChange={(e) => setFirst(e.target.value)}
                  />
                  <Hint name="firstDate" />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <Field type="time" name="startTime" label="Start · IST" defaultValue="09:00" />
                  <Field type="time" name="endTime" label="End · IST" defaultValue="10:00" />
                </div>
                <label className="flex min-h-10 items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={weekly}
                    onChange={(e) => setWeekly(e.target.checked)}
                    className="size-4 accent-[var(--brand)]"
                  />
                  Repeat every {first ? dayName(first) : 'week'}
                </label>
                {weekly && (
                  <Field
                    key={assignment}
                    type="date"
                    name="lastDate"
                    label="Repeat through"
                    defaultValue={current?.year.endsOn.slice(0, 10)}
                  />
                )}
              </>
            )
          ) : kind === 'holiday' ? (
            <>
              <Field name="name" label="Holiday name" placeholder="Institute holiday" />
              <Field type="date" name="date" label="Date" defaultValue={edit.date} />
              <p>All batches will show this holiday. Scheduled classes on this date will be paused.</p>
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
            <button className={primary} type="button" onClick={() => dismiss(faculty)}>
              Open faculty
            </button>
          ) : (
            <button className={primary} disabled={busy || (kind === 'schedule' && !choices)}>
              {busy ? 'Saving…' : title}
            </button>
          )}
        </footer>
      </ValidatedForm>
    </dialog>
  );
}
