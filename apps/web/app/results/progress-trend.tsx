import { useEffect, useRef, useState } from 'react';

export type TrendPoint = { id: string; title: string; date: string; score: number; maximum: number };
export const assessmentPercent = (point: TrendPoint) =>
  point.maximum ? (100 * point.score) / point.maximum : 0;

const shortDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Kolkata',
});

export function ProgressTrend({
  points,
  previousPoint,
  selectedId,
  select,
}: {
  points: TrendPoint[];
  previousPoint?: TrendPoint;
  selectedId?: string;
  select: (id: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(480);
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(220, Math.round(entry.contentRect.width))),
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const height = width < 360 ? 184 : 220;
  const right = width - 17,
    top = 43,
    bottom = height - 30;
  const values = points.map(assessmentPercent);
  const previousValue = previousPoint ? assessmentPercent(previousPoint) : values[0];
  const floor = Math.floor(Math.min(0, previousValue ?? 0, ...values) / 25) * 25;
  const guides = floor < 0 ? [100, 50, 0, floor] : [100, 75, 50, 25, 0];
  const left = Math.max(45, String(floor).length * 7 + 16);
  const step = (right - left) / Math.max(points.length, 1);
  const bodyWidth = Math.max(5, Math.min(30, step * 0.58));
  const x = (index: number) => left + (index + 0.5) * step;
  const y = (value: number) => top + ((100 - value) / (100 - floor)) * (bottom - top);
  const active = points.findIndex((point) => point.id === selectedId);
  const axisIndexes =
    points.length <= 2
      ? points.map((_, index) => index)
      : [0, Math.floor((points.length - 1) / 2), points.length - 1];
  return (
    <div
      ref={container}
      className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-[color-mix(in_srgb,var(--brand)_4%,white)]"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="block w-full text-slate-600"
        role="img"
        aria-label="Assessment score changes, oldest to newest"
      >
        {guides.map((value) => (
          <g key={value}>
            <line
              x1={left}
              x2={right}
              y1={y(value)}
              y2={y(value)}
              stroke="#cbd5e1"
              strokeDasharray={value === 0 ? undefined : '4 4'}
            />
            <text x={left - 7} y={y(value) + 4} textAnchor="end" fill="#475569" fontSize="11">
              {value}%
            </text>
          </g>
        ))}
        {active >= 0 && (
          <rect
            x={x(active) - Math.min(step - 2, bodyWidth + 14) / 2}
            y={top}
            width={Math.min(step - 2, bodyWidth + 14)}
            height={bottom - top}
            rx="5"
            fill="var(--brand)"
            fillOpacity=".075"
          />
        )}
        {points.map((point, index) => {
          const value = values[index];
          const previous = index > 0 ? values[index - 1] : (previousValue ?? value);
          const delta = value - previous;
          const flat = Math.abs(delta) < 0.000001;
          const color = delta < 0 ? 'var(--brand2)' : 'var(--brand)';
          const bodyHeight = Math.max(3, Math.abs(y(value) - y(previous)));
          const bodyTop = flat ? y(value) - bodyHeight / 2 : Math.min(y(value), y(previous));
          const first = index === 0 && !previousPoint;
          const selected = point.id === selectedId;
          // Keep labels readable on narrow charts with many results.
          const labelEvery = Math.max(1, Math.ceil(48 / step));
          const showLabel =
            selected ||
            (index % labelEvery === 0 &&
              (labelEvery === 1 || active < 0 || Math.abs(index - active) >= labelEvery));
          const captionY = Math.min(y(previous), y(value)) - (step >= 52 ? 21 : 10);
          const percent = Number(value.toFixed(1)) + '%';
          const change = flat
            ? 'No change'
            : (delta > 0 ? '+' : '') + delta.toFixed(1) + ' percentage points';
          return (
            <g key={point.id} className="cursor-pointer" onClick={() => select(point.id)}>
              <rect
                x={x(index) - step / 2}
                y={top - 4}
                width={step}
                height={bottom - top + 8}
                fill="transparent"
              />
              <rect
                data-candle={first ? 'first' : flat ? 'flat' : delta < 0 ? 'down' : 'up'}
                x={x(index) - bodyWidth / 2}
                y={bodyTop}
                width={bodyWidth}
                height={bodyHeight}
                rx={flat ? 1.5 : 3}
                fill={color}
                fillOpacity={delta < 0 ? 0.58 : 0.95}
                stroke={color}
                strokeWidth={delta < 0 ? 1.5 : 0}
              />
              <circle
                cx={x(index)}
                cy={y(value)}
                r={selected ? 4 : 3}
                fill="white"
                stroke={color}
                strokeWidth={selected ? 2 : 1.5}
              />
              {showLabel && (
                <text
                  data-score-label={point.id}
                  x={x(index)}
                  y={captionY}
                  textAnchor="middle"
                  className="pointer-events-none fill-slate-900 font-semibold"
                  fontSize={step >= 52 ? 13 : 11}
                >
                  {percent}
                  {step >= 52 && (
                    <tspan
                      data-marks-label={point.id}
                      x={x(index)}
                      dy="12"
                      className="fill-slate-600 font-medium"
                      fontSize="10"
                    >
                      {point.score} / {point.maximum}
                    </tspan>
                  )}
                </text>
              )}
              <title>
                {point.title}: {point.score} / {point.maximum} marks ({percent}).{' '}
                {first ? 'First result' : change}
              </title>
            </g>
          );
        })}
        {axisIndexes.map((index) => (
          <text
            key={points[index].id}
            x={x(index)}
            y={height - 9}
            fill="#475569"
            fontSize="11"
            textAnchor={
              axisIndexes.length === 1
                ? 'middle'
                : index === 0
                  ? 'start'
                  : index === points.length - 1
                    ? 'end'
                    : 'middle'
            }
          >
            {shortDate.format(new Date(points[index].date))}
          </text>
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <i aria-hidden="true" className="size-2 rounded-sm bg-[var(--brand)]" />
          Score increased
        </span>
        <span className="flex items-center gap-1.5">
          <i
            aria-hidden="true"
            className="size-2 rounded-sm border border-[var(--brand2)] bg-[color-mix(in_srgb,var(--brand2)_58%,white)]"
          />
          Score decreased
        </span>
        <span className="flex items-center gap-1.5">
          <i aria-hidden="true" className="h-0.5 w-2 rounded-full bg-[var(--brand)]" />
          First result or unchanged
        </span>
      </div>
    </div>
  );
}
