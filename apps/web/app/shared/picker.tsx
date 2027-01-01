'use client';
import { useState, useRef, useLayoutEffect, useId, type ComponentProps, type ReactNode } from 'react';
import { CalendarDays, Clock3, ChevronLeft, ChevronRight } from 'lucide-react';
import { dateLabel, shift, today } from '../timetable/calendar';

type Options = {
  value: string;
  choose: (v: string) => void;
  min?: string;
  max?: string;
  optional?: boolean;
};
const button =
  'rounded-lg text-sm font-medium transition hover:bg-slate-100 focus-visible:outline-[var(--brand)] disabled:opacity-30 aria-pressed:bg-[var(--brand)] aria-pressed:text-[var(--ink)]';
const pad = (v: number) => String(v).padStart(2, '0');

function Calendar({ value, choose, min = '1001-01-01', max = '9998-12-31', optional }: Options) {
  const [month, setMonth] = useState((value || today()).slice(0, 7) + '-01');
  const [years, setYears] = useState(false);
  const year = Number(month.slice(0, 4));
  const offset = (new Date(month).getUTCDay() + 6) % 7;
  const move = (n: number) =>
    setMonth(
      years ? String(year + n * 12) + month.slice(4) : shift(month, n > 0 ? 32 : -1).slice(0, 7) + '-01',
    );
  const valid = (date: string) => date >= min && date <= max;
  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          className={button + ' grid size-9 place-items-center'}
          aria-label={years ? 'Previous years' : 'Previous month'}
          disabled={years ? year < 1013 : month.slice(0, 7) <= min.slice(0, 7)}
          onClick={() => move(-1)}
        >
          <ChevronLeft size={17} />
        </button>
        <button type="button" className={button + ' h-9 px-3'} onClick={() => setYears(!years)}>
          {years
            ? 'Choose year'
            : new Date(month).toLocaleDateString('en-IN', {
                timeZone: 'UTC',
                month: 'long',
                year: 'numeric',
              })}
        </button>
        <button
          type="button"
          className={button + ' grid size-9 place-items-center'}
          aria-label={years ? 'Next years' : 'Next month'}
          disabled={years ? year > 9986 : month.slice(0, 7) >= max.slice(0, 7)}
          onClick={() => move(1)}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      {years ? (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, i) => year - 6 + i).map((y) => (
            <button
              type="button"
              key={y}
              disabled={y < Number(min.slice(0, 4)) || y > Number(max.slice(0, 4))}
              aria-pressed={year === y}
              className={button + ' h-11'}
              onClick={() => {
                setMonth(y + month.slice(4));
                setYears(false);
              }}
            >
              {y}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-0.5 text-center">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => (
            <span key={x} className="py-1 text-xs font-medium text-slate-500">
              {x}
            </span>
          ))}
          {Array.from({ length: 42 }, (_, i) => shift(month, i - offset)).map((date) => (
            <button
              key={date}
              type="button"
              disabled={!valid(date)}
              aria-label={dateLabel(date)}
              aria-pressed={date === value}
              className={
                button +
                ' h-9 tabular-nums ' +
                (date === today()
                  ? 'border border-[var(--brand)]'
                  : date.slice(0, 7) !== month.slice(0, 7)
                    ? 'text-slate-400'
                    : '')
              }
              onClick={() => choose(date)}
            >
              {Number(date.slice(-2))}
            </button>
          ))}
        </div>
      )}
      <div className="mt-2 flex justify-between border-t pt-2">
        {optional && (
          <button type="button" className={button + ' px-3'} onClick={() => choose('')}>
            Clear
          </button>
        )}
        <button
          type="button"
          className={button + ' ml-auto h-9 px-3'}
          disabled={!valid(today())}
          onClick={() => choose(today())}
        >
          Today
        </button>
      </div>
    </>
  );
}

function Clock({ value, choose }: Options) {
  const [parts, setParts] = useState((value || '09:00').split(':'));
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {['Hour', 'Minute'].map((label, i) => (
          <div key={label} className="text-center">
            <p className="mb-2 text-xs font-semibold text-slate-500">{label}</p>
            <div className="grid max-h-44 gap-1 overflow-y-auto overscroll-contain rounded-xl bg-slate-50 p-1">
              {Array.from({ length: i ? 60 : 24 }, (_, j) => pad(j)).map((x) => (
                <button
                  type="button"
                  key={x}
                  aria-label={label + ' ' + x}
                  aria-pressed={x === parts[i]}
                  className={button + ' h-9 tabular-nums'}
                  onClick={() => setParts(parts.map((n, k) => (k === i ? x : n)))}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-3 h-10 w-full rounded-xl bg-[var(--brand)] text-sm font-semibold text-[var(--ink)]"
        onClick={() => choose(parts.join(':'))}
      >
        Set time · {parts.join(':')}
      </button>
    </>
  );
}

function MonthCalendar({ value, choose }: Options) {
  const selectedYear = Number(value.slice(0, 4)) || new Date().getFullYear();
  const [year, setYear] = useState(selectedYear);
  const months = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, index, 1))),
  );
  return <>
    <div className="mb-3 flex items-center justify-between">
      <button type="button" aria-label="Previous year" disabled={year <= 1970} onClick={() => setYear(year - 1)} className={button + ' grid size-9 place-items-center'}><ChevronLeft size={17} /></button>
      <span className="text-sm font-semibold text-slate-900">{year}</span>
      <button type="button" aria-label="Next year" disabled={year >= 2199} onClick={() => setYear(year + 1)} className={button + ' grid size-9 place-items-center'}><ChevronRight size={17} /></button>
    </div>
    <div className="grid grid-cols-3 gap-2">
      {months.map((label, index) => {
        const monthValue = `${year}-${String(index + 1).padStart(2, '0')}`;
        return <button key={monthValue} type="button" aria-label={`${label} ${year}`} aria-pressed={monthValue === value} onClick={() => choose(monthValue)} className={button + ' h-11 border border-slate-200'}>{label}</button>;
      })}
    </div>
    <div className="mt-3 flex justify-end border-t border-slate-200 pt-2"><button type="button" onClick={() => choose(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()))} className={button + ' min-h-9 px-3'}>Current month</button></div>
  </>;
}

export function Picker({
  time = false,
  month = false,
  children,
  ...options
}: Options & {
  time?: boolean;
  month?: boolean;
  children: (props: {
    onClick: () => void;
    'aria-expanded': boolean;
    'aria-controls': string;
    'aria-haspopup': 'dialog';
  }) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  function close() {
    const el = panel.current;
    el?.hidePopover();
    (el?.previousElementSibling as HTMLElement)?.focus({ preventScroll: true });
    setOpen(false);
  }
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || !open) return;
    const anchor = el.previousElementSibling!;
    function position() {
      if (!el) return;
      const box = anchor.getBoundingClientRect();
      const below = innerHeight - box.bottom - 14,
        above = box.top - 14;
      const up = below < el.scrollHeight && above > below;
      el.style.maxHeight = Math.min(innerHeight - 16, Math.max(200, up ? above : below)) + 'px';
      el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, box.left)) + 'px';
      el.style.top =
        Math.max(
          8,
          Math.min(
            innerHeight - el.offsetHeight - 8,
            up ? box.top - el.offsetHeight - 6 : box.bottom + 6,
          ),
        ) + 'px';
    }
    el.showPopover();
    position();
    el.querySelectorAll<HTMLElement>('[aria-pressed=true]').forEach((b) => {
      if (time) b.parentElement!.scrollTop = b.offsetTop - b.parentElement!.offsetTop - 66;
    });
    (
      el.querySelector<HTMLElement>('[aria-pressed=true]') ||
      (el.querySelector('button:enabled') as HTMLElement)
    )?.focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    observer.observe(el);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open, time]);
  const Body = month ? MonthCalendar : time ? Clock : Calendar;
  return (
    <>
      {children({
        onClick: () => setOpen(!open),
        'aria-expanded': open,
        'aria-controls': id,
        'aria-haspopup': 'dialog',
      })}
      {open && (
        <div
          ref={panel}
          id={id}
          popover="auto"
          role="dialog"
          aria-label={month ? 'Choose month' : time ? 'Choose time' : 'Choose date'}
          onToggle={(e) => {
            if (e.newState === 'closed') setOpen(false);
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              e.preventDefault();
              close();
            }
          }}
          className="fixed inset-auto m-0 w-80 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-3 text-left text-slate-900 shadow-xl motion-safe:animate-fade"
        >
          <Body
            {...options}
            choose={(v) => {
              options.choose(v);
              close();
            }}
          />
        </div>
      )}
    </>
  );
}

export function PickerInput(props: ComponentProps<'input'>) {
  const input = useRef<HTMLInputElement>(null);
  const time = props.type === 'time';
  const Icon = time ? Clock3 : CalendarDays;
  const [local, setLocal] = useState(String(props.defaultValue ?? ''));
  const value = String(props.value ?? local);
  function choose(v: string) {
    const el = input.current!;
    setLocal(v);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  return (
    <span className="relative block min-w-0">
      <Icon
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 z-10 -translate-y-1/2 text-slate-500"
      />
      <Picker
        time={time}
        optional={!props.required}
        min={props.min?.toString()}
        max={props.max?.toString()}
        value={value}
        choose={choose}
      >
        {(trigger) => (
          <input
            {...props}
            {...trigger}
            ref={input}
            type="text"
            readOnly
            autoComplete="off"
            placeholder={time ? 'Select time' : 'Select date'}
            className={props.className + ' cursor-pointer !pr-9'}
            onKeyDown={(e) => {
              if (['Enter', ' ', 'ArrowDown'].includes(e.key)) {
                e.preventDefault();
                trigger.onClick();
              }
            }}
          />
        )}
      </Picker>
    </span>
  );
}
