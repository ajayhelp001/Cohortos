import { money } from './installment';
import type { Report } from './report';
export function FeeTotals({ totals: t }: { totals: Report['totals'] }) {
  const percent = t.scheduled ? (100 * t.paid) / t.scheduled : 0;
  return (
    <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-5">
      {Object.entries({
        'Total fees': t.scheduled,
        Received: t.paid,
        Remaining: t.remaining,
        'Due today': t.today,
        Overdue: t.overdue,
      }).map(([label, value], i) => (
        <div
          key={label}
          className={
            'grid min-w-0 content-start gap-1 rounded-2xl border p-3 sm:p-4 ' +
            (i === 0
              ? 'col-span-2 border-transparent bg-[var(--brand)] text-[var(--ink)] xl:col-span-1'
              : 'border-black/5 bg-white')
          }
        >
          <span className="text-xs font-medium">{label}</span>
          <strong
            className={
              'break-words text-base tabular-nums sm:text-xl ' +
              (i === 4 && value ? 'text-rose-700' : i === 1 ? 'text-emerald-700' : '')
            }
          >
            {money(value)}
          </strong>
          {i === 0 && (
            <>
              <span className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/30">
                <span className="block h-full bg-current" style={{ width: percent + '%' }} />
              </span>
              <small>{t.scheduled ? percent.toFixed(1) + '% collected' : 'No fees scheduled'}</small>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
