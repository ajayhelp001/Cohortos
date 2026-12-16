'use client';
import { type ReactNode } from 'react';
import { Layers } from 'lucide-react';
export function Panel({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="motion-safe:animate-fade mb-4 min-w-0 rounded-[20px] border border-black/[.065] bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 [&_h2]:text-base [&_h2]:font-semibold [&_p]:mt-1 [&_p]:text-xs [&_p]:text-slate-500">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return rows.length ? (
    <div className="overflow-x-auto [&_table]:w-full [&_table]:text-left [&_table]:text-sm [&_th]:bg-slate-50 [&_th]:p-3 [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:text-slate-500 [&_td]:border-b [&_td]:border-slate-100 [&_td]:p-3 [&_td]:whitespace-nowrap [&_tbody_tr:hover]:bg-slate-50">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="flex flex-col items-center gap-2 py-9 text-center text-sm text-slate-500">
      <Layers size={27} />
      <b>No records yet</b>
      <span>New records will appear here.</span>
    </div>
  );
}
