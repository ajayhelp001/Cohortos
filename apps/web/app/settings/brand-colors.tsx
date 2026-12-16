'use client';
import { Palette } from 'lucide-react';
import { lightness } from '../shared/color';
import { type Branding } from '../shared/types';
import { foreground } from '../shared/theme';
import { labelStyle } from '../shared/field';
export function BrandColors({ draft, update }: { draft: Branding; update: (b: Branding) => void }) {
  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
      {(['primary', 'secondary'] as const).map((key) => {
        const title = key === 'primary' ? 'Primary' : 'Secondary';
        const field = key === 'primary' ? 'primaryText' : 'secondaryText';
        const ink = foreground(draft, key);
        const a = lightness(draft[key]),
          b = lightness(ink);
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        return (
          <div key={key} className="grid min-w-0 content-start gap-3">
            {([key, field] as const).map((k) => {
              const value = k === key ? draft[key] : ink;
              return (
                <label key={k} className={labelStyle}>
                  <span>
                    {title} {k === key ? 'color' : 'text & icons'}
                  </span>
                  <span className="flex h-11 items-center gap-3 rounded-xl border border-slate-300 px-2 font-mono focus-within:ring-2 focus-within:ring-[var(--brand)]">
                    <input
                      className="h-8 w-12 cursor-pointer"
                      type="color"
                      value={value}
                      onChange={(e) => update({ ...draft, [k]: e.target.value })}
                    />
                    {value.toUpperCase()}
                  </span>
                </label>
              );
            })}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span
                style={{ backgroundColor: draft[key], color: ink }}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 font-semibold"
              >
                <Palette size={15} />
                Aa
              </span>
              <button
                type="button"
                aria-label={'Reset ' + title + ' text to automatic'}
                disabled={!draft[field]}
                onClick={() => update({ ...draft, [field]: null })}
                className="rounded-lg px-2 py-2 font-medium text-slate-700 hover:bg-slate-100 disabled:text-slate-500"
              >
                {draft[field] ? 'Reset to auto' : 'Auto'}
              </button>
            </div>
            {ratio < 4.5 && (
              <p role="status" className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                Contrast {ratio.toFixed(2)}:1. For small text, aim for 4.5:1 or higher.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
