import { useState, useRef, useEffect, useMemo, type ReactNode } from 'react';
import { animate } from 'motion/mini';
import {
  BarChart3,
  Table2,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Layers,
  ClipboardList,
  Users,
  CalendarDays,
  GraduationCap,
  Plus,
  ChevronDown,
  Check,
} from 'lucide-react';
import { Notice } from '../shared/feedback';

type Day = { date: string; checkins: number; checkouts: number; results: number };
type Program = { name: string; count: number };
type Stats = { days: Day[]; programs: Program[]; materials: number };
type Destination = 'Students' | 'Batches' | 'Results' | 'Attendance' | 'Learning';
const palette = ['var(--brand)', 'var(--brand2)', '#c18710', '#6658da', '#bd517e', '#247a88'];
const card = 'rounded-[20px] border border-black/[.065] bg-white shadow-[0_2px_3px_#14141006]';
const action =
  'flex items-center justify-center gap-2 rounded-[13px] border border-black/[.09] bg-white px-3.5 py-2.5 text-[13px] font-semibold shadow-sm hover:bg-stone-50';
const dateLabel = (date: string) =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

function Counter({ value }: { value: number }) {
  const node = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = node.current!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches || !value) return;
    const start = performance.now();
    let frame = 0;
    function update(t: number) {
      const p = Math.max(0, Math.min(1, (t - start) / 520));
      el.textContent = Math.round(value * (1 - (1 - p) ** 3)).toLocaleString('en-IN');
      if (p < 1 && !reduce.matches) frame = requestAnimationFrame(update);
      else el.textContent = value.toLocaleString('en-IN');
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <span className="tabular-nums">
      <span aria-hidden ref={node}>
        {value.toLocaleString('en-IN')}
      </span>
      <span className="sr-only">{value}</span>
    </span>
  );
}

function View({
  title,
  description,
  table,
  children,
}: {
  title: string;
  description: string;
  table: ReactNode;
  children: ReactNode;
}) {
  const [tabular, setTabular] = useState(false);
  return (
    <section className={card + ' min-w-0 p-4 sm:p-5'}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-tight">{title}</h2>
          <p className="mt-1 text-xs text-zinc-500">{description}</p>
        </div>
        <div className="flex rounded-xl border border-black/5 bg-stone-100 p-0.5">
          {[BarChart3, Table2].map((Icon, i) => (
            <button
              key={i}
              aria-label={title + (i ? ' table' : ' chart')}
              aria-pressed={tabular === !!i}
              onClick={() => setTabular(!!i)}
              className="rounded-[9px] p-2 text-zinc-500 aria-pressed:bg-white aria-pressed:text-zinc-950 aria-pressed:shadow-sm"
            >
              <Icon size={15} />
            </button>
          ))}
        </div>
      </div>
      <div hidden={tabular}>{children}</div>
      {tabular && (
        <div className="max-h-72 overflow-auto text-left text-sm motion-safe:animate-fade [&_table]:w-full [&_td]:border-b [&_td]:py-2 [&_th]:sticky [&_th]:top-0 [&_th]:bg-white [&_th]:py-2">
          {table}
        </div>
      )}
    </section>
  );
}

function Activity({ days }: { days: Day[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const plot = useRef<SVGSVGElement>(null);
  const peak = Math.max(1, ...days.flatMap((d) => [d.checkins, d.checkouts]));
  const ticks = Math.min(peak, 4);
  const max = Math.ceil(peak / ticks) * ticks;
  const x = (i: number) => (i * 600) / Math.max(1, days.length - 1);
  const y = (v: number) => 200 - (196 * v) / max;
  const path = (k: 'checkins' | 'checkouts') =>
    days
      .map((d, i) => {
        if (!i) return 'M0 ' + y(d[k]);
        const midpoint = (x(i - 1) + x(i)) / 2;
        return (
          'C' +
          midpoint +
          ' ' +
          y(days[i - 1][k]) +
          ' ' +
          midpoint +
          ' ' +
          y(d[k]) +
          ' ' +
          x(i) +
          ' ' +
          y(d[k])
        );
      })
      .join(' ');
  const d = hover === null ? null : days[hover];
  useEffect(() => {
    if (!plot.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = animate(
      plot.current,
      { clipPath: ['inset(-4px 100% -4px -4px)', 'inset(-4px -4px -4px -4px)'] },
      { duration: 0.65, ease: 'easeOut' },
    );
    return () => animation.cancel();
  }, [days]);
  return (
    <View
      title="Campus activity"
      description="Daily check-ins and check-outs · IST"
      table={
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Check-ins</th>
              <th>Check-outs</th>
            </tr>
          </thead>
          <tbody>
            {days
              .slice()
              .reverse()
              .map((row) => (
                <tr key={row.date}>
                  <td>{dateLabel(row.date)}</td>
                  <td>{row.checkins}</td>
                  <td>{row.checkouts}</td>
                </tr>
              ))}
          </tbody>
        </table>
      }
    >
      <div className="flex gap-5 text-xs font-medium">
        <span>
          <i className="mr-1.5 inline-block size-2 rounded-sm bg-[var(--brand)]" />
          Check-ins
        </span>
        <span>
          <i className="mr-1.5 inline-block w-3 border-t-2 border-dashed border-[var(--brand2)] align-middle" />
          Check-outs
        </span>
      </div>
      <div className="relative mb-9 ml-8 mr-3 mt-7 h-52 text-[11px] text-zinc-500">
        {Array.from({ length: ticks + 1 }, (_, i) => (
          <div
            key={i}
            className="absolute w-full border-t border-stone-200"
            style={{ top: 100 - (i * 98) / ticks + '%' }}
          >
            <span className="absolute right-full mr-2 -translate-y-1/2">{(max * i) / ticks}</span>
          </div>
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="absolute top-full mt-2 -translate-x-1/2 whitespace-nowrap"
            style={{ left: i * 25 + '%' }}
          >
            {dateLabel(days[Math.round(((days.length - 1) * i) / 4)].date)}
          </span>
        ))}
        <svg
          ref={plot}
          viewBox="0 0 600 200"
          preserveAspectRatio="none"
          aria-hidden
          className="absolute inset-0 size-full overflow-visible"
        >
          <defs>
            <linearGradient id="activityFill" x2="0%" y2="100%">
              <stop stopColor="var(--brand)" stopOpacity=".18" />
              <stop offset="1" stopColor="var(--brand)" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <path d={path('checkins') + ' L600 200 L0 200 Z'} fill="url(#activityFill)" />
          <path
            d={path('checkins')}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          <path
            d={path('checkouts')}
            fill="none"
            stroke="var(--brand2)"
            strokeWidth="2"
            strokeDasharray="5 4"
            vectorEffect="non-scaling-stroke"
          />
          {days.map(
            (day, i) =>
              day.checkins > 0 && (
                <circle key={day.date} cx={x(i)} cy={y(day.checkins)} r="3" fill="var(--brand)" />
              ),
          )}
        </svg>
        <div
          className="absolute inset-0 cursor-crosshair rounded focus-visible:outline-indigo-500"
          role="slider"
          tabIndex={0}
          aria-label="Activity date"
          aria-valuemin={1}
          aria-valuemax={days.length}
          aria-valuenow={(hover ?? days.length - 1) + 1}
          aria-valuetext={
            d
              ? dateLabel(d.date) + ', ' + d.checkins + ' in, ' + d.checkouts + ' out'
              : 'Latest activity'
          }
          onFocus={() => setHover(days.length - 1)}
          onBlur={() => setHover(null)}
          onPointerLeave={(e) => {
            if (e.pointerType !== 'touch') setHover(null);
          }}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setHover(
              Math.min(
                days.length - 1,
                Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (days.length - 1))),
              ),
            );
          }}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setHover(
              Math.min(
                days.length - 1,
                Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (days.length - 1))),
              ),
            );
          }}
          onKeyDown={(e) => {
            if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
              e.preventDefault();
              setHover(
                Math.min(
                  days.length - 1,
                  Math.max(0, (hover ?? days.length - 1) + (e.key === 'ArrowRight' ? 1 : -1)),
                ),
              );
            }
            if (e.key === 'Escape') setHover(null);
          }}
        />
        {d && hover !== null && (
          <div
            className="pointer-events-none absolute inset-y-0 border-l border-dashed border-zinc-400"
            style={{ left: x(hover) / 6 + '%' }}
          >
            <div
              className={
                'absolute top-3 z-10 w-32 rounded-xl bg-zinc-950 p-3 text-white shadow-lg ' +
                (hover >= days.length / 2 ? 'right-1' : 'left-1')
              }
            >
              <b>{dateLabel(d.date)}</b>
              <p>{d.checkins} check-ins</p>
              <p>{d.checkouts} check-outs</p>
            </div>
          </div>
        )}
        {!days.some((row) => row.checkins || row.checkouts) && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center">
            No campus events in this period
          </span>
        )}
      </div>
    </View>
  );
}

function Distribution({ programs }: { programs: Program[] }) {
  const [focus, setFocus] = useState<number | null>(null);
  const total = programs.reduce((sum, p) => sum + p.count, 0);
  const ring = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ring.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const controls = Array.from(ring.current.querySelectorAll('circle')).map((c) =>
      animate(
        c,
        { strokeDasharray: ['0 100', c.getAttribute('stroke-dasharray')!] },
        { duration: 0.65, ease: 'easeOut' },
      ),
    );
    return () => controls.forEach((c) => c.cancel());
  }, [programs]);
  const current = focus === null ? null : programs[focus];
  let offset = 0;
  return (
    <View
      title="Students by program"
      description="Current enrollment"
      table={
        <table>
          <thead>
            <tr>
              <th>Program</th>
              <th>Students</th>
            </tr>
          </thead>
          <tbody>
            {programs.map((p) => (
              <tr key={p.name}>
                <td>{p.name}</td>
                <td>{p.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      {!total ? (
        <p className="py-20 text-center text-sm text-zinc-500">No students enrolled yet.</p>
      ) : (
        <>
          <div className="relative mx-auto mb-3 size-44">
            <svg
              ref={ring}
              viewBox="0 0 120 120"
              className="size-full -rotate-90"
              aria-label="Enrollment distribution"
            >
              {programs.map((p, i) => {
                const size = (p.count * 100) / total,
                  start = offset;
                offset += size;
                return (
                  <circle
                    key={p.name}
                    cx="60"
                    cy="60"
                    r="49"
                    pathLength={100}
                    fill="none"
                    stroke={palette[i % palette.length]}
                    strokeDasharray={
                      Math.max(size * 0.9, size - (programs.length === 1 ? 0 : 0.75)) + ' 100'
                    }
                    strokeDashoffset={-start}
                    strokeWidth={focus === i ? 19 : 15}
                    className="motion-safe:transition-[stroke-width,opacity]"
                    opacity={current && focus !== i ? 0.45 : 1}
                    onPointerEnter={() => setFocus(i)}
                    onPointerLeave={() => setFocus(null)}
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-8 flex flex-col items-center justify-center text-center">
              <b className="text-3xl tracking-tight">
                {current ? current.count : <Counter value={total} />}
              </b>
              <span className="line-clamp-2 max-w-full break-words text-xs text-zinc-500">
                {current?.name ?? 'students'}
              </span>
            </div>
          </div>
          <div className="max-h-28 overflow-y-auto">
            {programs.map((p, i) => (
              <button
                key={p.name}
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus(null)}
                onFocus={() => setFocus(i)}
                onBlur={() => setFocus(null)}
                onClick={() => setFocus(i)}
                className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-xs hover:bg-stone-50"
              >
                <i
                  className="size-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: palette[i % palette.length] }}
                />
                <span className="flex-1 break-words">{p.name}</span>
                <b>{p.count}</b>
                <span className="w-12 text-right text-zinc-500">
                  {Math.round((p.count * 100) / total)}%
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </View>
  );
}

function Trend({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  if (!values.some(Boolean)) return null;
  const path = values
    .map((v, i) => (i ? 'L' : 'M') + (i * 94) / (values.length - 1) + ' ' + (35 - (31 * v) / max))
    .join(' ');
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 40"
      className="absolute bottom-7 right-4 hidden w-1/3 text-[var(--brand)] xl:block motion-safe:animate-trace"
    >
      <path d={path} stroke="currentColor" fill="none" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="94" cy={35 - (31 * values[values.length - 1]) / max} r="3" fill="currentColor" />
    </svg>
  );
}

export default function Dashboard({
  name,
  counts,
  refreshKey,
  navigate,
  newBatch,
}: {
  name: string;
  counts: Record<string, number>;
  refreshKey: object;
  navigate: (t: Destination) => void;
  newBatch: () => void;
}) {
  const [stats, setStats] = useState<Stats>();
  const [period, setPeriod] = useState(30);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const range = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    fetch('/backend/dashboard', { signal: controller.signal, cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setStats)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [refreshKey, retry]);
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!range.current?.contains(e.target as Node)) setExpanded(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  const clock = new Date();
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: 'Asia/Kolkata',
    }).format(clock),
  );
  const date = clock.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
  const greeting = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const days = useMemo(() => stats?.days.slice(-period) ?? [], [stats, period]);
  const total = (key: 'checkins' | 'checkouts' | 'results') => days.reduce((n, d) => n + d[key], 0);
  const incoming = total('checkins'),
    outgoing = total('checkouts');
  const programs = stats?.programs ?? [];
  const metrics = [
    {
      title: 'Total students',
      value: counts.students,
      icon: Users,
      to: 'Students',
      detail: 'Student directory',
      tone: 'bg-[var(--brand)] text-[var(--ink)]',
    },
    {
      title: 'Batches',
      value: counts.batches,
      icon: Layers,
      to: 'Batches',
      detail: 'Across ' + programs.length + ' program' + (programs.length === 1 ? '' : 's'),
      tone: 'bg-white',
    },
    {
      title: 'Published results',
      value: counts.results,
      icon: ClipboardList,
      to: 'Results',
      detail: total('results') + ' in ' + period + ' days',
      tone: 'bg-white',
      series: days.map((d) => d.results),
    },
    {
      title: 'Campus events',
      value: incoming + outgoing,
      icon: CalendarDays,
      to: 'Attendance',
      detail: 'Last ' + period + ' days',
      tone: 'bg-[var(--brand2)] text-[var(--ink2)] [&_svg]:text-current',
      series: days.map((d) => d.checkins + d.checkouts),
    },
  ] as const;
  const extras = [
    { title: 'Check-ins', value: incoming, icon: ArrowDownLeft, to: 'Attendance' },
    { title: 'Check-outs', value: outgoing, icon: ArrowUpRight, to: 'Attendance' },
    ...programs
      .slice(0, 3)
      .map((p) => ({ title: p.name, value: p.count, icon: GraduationCap, to: 'Students' as const })),
    { title: 'Study materials', value: stats?.materials ?? 0, icon: BookOpen, to: 'Learning' },
  ] as const;
  return (
    <div className="mb-4 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-1 pt-2">
        <div>
          <h1 className="font-display text-[clamp(24px,2.2vw,34px)] font-bold leading-tight tracking-[-0.045em]">
            Good {greeting},{' '}
            {name.toLowerCase() === 'academy administrator' ? 'Admin' : name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-[13px] text-zinc-600">Your academy at a glance · {date}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div
            className="relative z-[5]"
            ref={range}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setExpanded(false);
            }}
          >
            <button className={action} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              <CalendarDays size={15} />
              Last {period} days
              <ChevronDown size={14} />
            </button>
            {expanded && (
              <div className="absolute left-0 top-full mt-2 w-44 rounded-xl border bg-white p-1 shadow-xl motion-safe:animate-dropdown">
                {[7, 30, 90].map((v) => (
                  <button
                    key={v}
                    className="flex w-full items-center justify-between rounded-lg p-3 text-sm hover:bg-stone-100"
                    onClick={() => {
                      setPeriod(v);
                      setExpanded(false);
                    }}
                  >
                    Last {v} days{period === v && <Check size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className={action} onClick={newBatch}>
            <Plus size={16} />
            New batch
          </button>
        </div>
      </div>
      {failed ? (
        <Notice>
          Unable to load dashboard statistics.{' '}
          <button className="underline" onClick={() => setRetry(retry + 1)}>
            Try again
          </button>
        </Notice>
      ) : !stats ? (
        <DashboardSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {metrics.map(({ title, value, icon: Icon, to, detail, tone, ...rest }, i) => (
              <button
                key={title}
                onClick={() => navigate(to)}
                className={
                  'relative flex min-h-36 flex-col items-start justify-between gap-4 rounded-[20px] border border-black/5 p-4 text-left shadow-sm motion-safe:animate-reveal motion-safe:[animation-fill-mode:backwards] motion-safe:hover:-translate-y-0.5 hover:shadow-md md:p-3.5 xl:p-5 ' +
                  tone
                }
                style={{ animationDelay: i * 45 + 'ms' }}
              >
                <span className="flex w-full items-center justify-between gap-1 text-[13px] font-medium">
                  <span>{title}</span>
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-zinc-500/10 bg-zinc-500/10">
                    <Icon size={17} />
                  </span>
                </span>
                <span>
                  <span className="block font-display text-[34px] font-bold leading-none tracking-tight">
                    <Counter value={value} />
                  </span>
                  <span
                    className={
                      'mt-3 flex items-center gap-1.5 text-xs ' +
                      (i === 0 || i === 3 ? 'text-current' : 'text-zinc-700')
                    }
                  >
                    {i === 0 && (
                      <i className="size-2 rounded-full bg-[var(--brand2)] ring-1 ring-current" />
                    )}
                    {detail}
                  </span>
                </span>
                {'series' in rest && <Trend key={period} values={rest.series} />}
              </button>
            ))}
          </div>
          <div
            className={
              'grid grid-cols-2 gap-3 xl:flex ' +
              (extras.length === 4
                ? 'sm:grid-cols-4'
                : extras.length === 5
                  ? 'sm:grid-cols-5'
                  : 'sm:grid-cols-3')
            }
          >
            {extras.map(({ title, value, icon: Icon, to }, i) => (
              <button
                key={i}
                onClick={() => navigate(to)}
                title={title}
                className={
                  card +
                  ' min-w-0 flex-1 p-3.5 text-left motion-safe:animate-reveal motion-safe:hover:-translate-y-0.5 hover:shadow-md'
                }
              >
                <span className="flex items-center gap-2 text-xs text-zinc-600">
                  <Icon
                    size={26}
                    className="shrink-0 rounded-lg border border-black/5 bg-stone-100 p-1.5"
                  />
                  <span className="truncate">{title}</span>
                </span>
                <span className="mt-2 block text-xl font-semibold tracking-tight">
                  <Counter value={value} />
                </span>
              </button>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:grid-cols-[1.95fr_1fr]">
            <Activity key={period} days={days} />
            <Distribution programs={programs} />
          </div>
        </>
      )}
    </div>
  );
}
export function DashboardSkeleton() {
  return (
    <div role="status" className="grid grid-cols-2 gap-3 motion-safe:animate-pulse xl:grid-cols-4">
      <span className="sr-only">Loading academy overview</span>
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="h-36 rounded-2xl bg-white" />
      ))}
      <div className="col-span-full h-80 rounded-2xl bg-white" />
    </div>
  );
}
