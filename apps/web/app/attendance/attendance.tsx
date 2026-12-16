'use client';
import { useState, useEffect, type ReactNode } from 'react';
import { Panel } from '../shared/panel';
import { Notice, Input } from '../shared/feedback';
import { control } from '../shared/field';
import { api } from '../shared/request';
import { SelectField } from '../shared/select-field';
import { today, secondary, primary } from '../timetable/calendar';
import type { Day } from './model';
import { Register } from './register';
import { FamilyDay } from './summary';

export default function Attendance({ children }: { children: ReactNode }) {
  const [campus, setCampus] = useState(false);
  const [date, setDate] = useState(today);
  const [day, setDay] = useState<Day>();
  const [choice, setChoice] = useState('');
  const [locked, lock] = useState(false);
  const [error, setError] = useState('');
  const [version, refresh] = useState(0);
  useEffect(() => {
    if (campus) return;
    let active = true;
    setDay(undefined);
    setError('');
    api<Day>('class-attendance?date=' + date + (choice ? '&lessonId=' + encodeURIComponent(choice) : ''))
      .then((d) => {
        if (active) setDay(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [date, version, campus, choice]);
  const slot = day?.classes.find((c) => c.id === choice) ?? day?.classes[0];
  const reload = () => refresh((v) => v + 1);
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {['Class register', 'Campus activity'].map((text, i) => (
          <button
            key={text}
            className={campus === !!i ? primary : secondary}
            disabled={locked}
            onClick={() => setCampus(!!i)}
          >
            {text}
          </button>
        ))}
      </div>
      {campus ? (
        children
      ) : (
        <Panel
          title="Daily attendance"
          subtitle="Class times in IST. Pending entries are excluded from percentages."
          action={
            <button
              className={secondary}
              disabled={locked}
              onClick={() => {
                setChoice('');
                reload();
              }}
            >
              Refresh
            </button>
          }
        >
          <fieldset
            disabled={locked}
            className="grid min-w-0 items-end gap-3 md:grid-cols-[12rem_minmax(0,1fr)]"
          >
            <label className="grid gap-1.5 text-sm font-medium">
              Class date
              <Input
                type="date"
                required
                className={control}
                value={date}
                max={today()}
                onChange={(e) => {
                  setChoice('');
                  setDate(e.target.value);
                }}
              />
            </label>
            {day && !day.family && slot && (
              <SelectField
                name="lesson"
                label="Class"
                options={[slot, ...day.classes.filter((c) => c.id !== slot.id)].map((c) => ({
                  value: c.id,
                  label: c.start + ' – ' + c.end + ' · ' + c.batch + ' · ' + c.subject,
                }))}
                onValueChange={setChoice}
              />
            )}
          </fieldset>
          {error ? (
            <Notice>{error}</Notice>
          ) : !day ? (
            <p className="mt-4 h-20 rounded-xl bg-slate-50 p-4 motion-safe:animate-pulse">
              Loading attendance…
            </p>
          ) : !slot ? (
            <p className="mt-4 break-words rounded-xl bg-slate-50 p-5 text-center text-sm">
              {day.holiday ? 'Holiday · ' + day.holiday : 'No classes scheduled for this date.'}
            </p>
          ) : day.family ? (
            <FamilyDay classes={day.classes} />
          ) : (
            <Register key={slot.id + date} date={date} slot={slot} lock={lock} reload={reload} />
          )}
        </Panel>
      )}
    </>
  );
}
