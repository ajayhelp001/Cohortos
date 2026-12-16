import { Picker } from '../shared/picker';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { shift, today } from './calendar';
export function DateNavigation({ day, select }: { day: string; select: (date: string) => void }) {
  const arrow =
    'grid size-9 place-items-center rounded-lg transition hover:bg-white focus-visible:ring-2 focus-visible:ring-[var(--brand)]';
  return (
    <div className="flex w-full min-w-0 items-center justify-between gap-1 sm:max-w-sm">
      <Picker value={day} choose={select}>
        {(trigger) => (
          <button
            {...trigger}
            aria-label="Jump to date"
            className="flex min-h-11 items-center gap-1 text-sm font-semibold sm:text-lg"
          >
            {new Date(day).toLocaleDateString('en-IN', {
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
            })}
            <ChevronDown size={15} className={trigger['aria-expanded'] ? 'rotate-180' : ''} />
          </button>
        )}
      </Picker>
      <div className="flex items-center rounded-xl bg-slate-100 p-1">
        <button className={arrow} aria-label="Previous week" onClick={() => select(shift(day, -7))}>
          <ChevronLeft size={16} />
        </button>
        <button
          className="h-9 rounded-lg bg-white px-2 text-xs font-semibold shadow-sm"
          onClick={() => select(today())}
        >
          Today
        </button>
        <button className={arrow} aria-label="Next week" onClick={() => select(shift(day, 7))}>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
