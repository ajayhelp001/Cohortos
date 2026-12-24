'use client';
import { useEffect, useState } from 'react';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { api } from '../shared/request';
import { money } from './installment';

type Row = { program: string; admissions: number; knownFeeAdmissions: number; programFee: number; discounts: number; netFee: number;
  scheduled: number; collected: number; remaining: number; overdue: number; duePeriod: number };
type Report = { period: 'week' | 'month'; today: string; through: string; rows: Row[] };

export function ProgramReport() {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  useEffect(() => { let live = true; setReport(undefined); setError('');
    api<Report>('tuition/program-report?period=' + period).then(value => { if (live) setReport(value); })
      .catch(cause => { if (live) setError((cause as Error).message); });
    return () => { live = false; };
  }, [period, revision]);
  return <section className="mb-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm" aria-label="Program fee report">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
      <div><h2 className="font-display text-lg font-semibold">Program fee report</h2><p className="text-xs text-slate-600">Confirmed admissions and collections to date, grouped by original program.</p></div>
      <div className="flex items-center gap-2"><div className="flex rounded-xl bg-slate-100 p-1" aria-label="Upcoming dues period">{(['week','month'] as const).map(value => <button key={value} type="button" aria-pressed={period === value} className={'min-h-9 rounded-lg px-3 text-xs font-semibold transition ' + (period === value ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950')} onClick={() => setPeriod(value)}>{value === 'week' ? 'This week' : 'This month'}</button>)}</div><button type="button" aria-label="Refresh program report" className="grid size-10 place-items-center rounded-xl border border-slate-200 hover:bg-slate-50" onClick={() => setRevision(v => v + 1)}><RefreshCw size={16} /></button></div>
    </header>
    {error && <p className="p-5 text-sm text-rose-700" role="alert">{error}</p>}
    {!report && !error && <p className="p-5 text-sm text-slate-600" role="status">Loading program totals…</p>}
    {report && <div className="p-4 sm:p-5"><p className="mb-3 flex items-center gap-2 text-xs text-slate-600"><CalendarDays size={15} /> Upcoming unpaid dues through {report.through} · IST</p>
      {!report.rows.length ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No confirmed admissions yet.</p> : <>
        <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[1000px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-600"><tr>{['Program','Admissions','Program fees','Discounts','Net fees','Installments scheduled','Collected','Installments outstanding','Overdue','Due in period'].map(label => <th key={label} scope="col" className="px-3 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-200">{report.rows.map(row => <tr key={row.program} className="hover:bg-slate-50"><th scope="row" className="px-3 py-3 font-semibold">{row.program}</th><td className="px-3 py-3 tabular-nums">{row.admissions}</td>{([row.programFee,row.discounts,row.netFee,row.scheduled,row.collected,row.remaining,row.overdue,row.duePeriod]).map((amount,index) => <td key={index} className="whitespace-nowrap px-3 py-3 tabular-nums">{money(amount)}</td>)}</tr>)}</tbody></table></div>
        {report.rows.some(row => row.knownFeeAdmissions < row.admissions) && <p className="mt-3 text-xs text-slate-600">Program fees, discounts and net fees include only admissions with a saved fee breakdown. Installment totals include all students, including older records. See each student's fee schedule before reconciling historical balances.</p>}
      </>}
    </div>}
  </section>;
}
