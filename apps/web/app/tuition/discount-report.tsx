'use client';
import { useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { api } from '../shared/request';
import { SelectField } from '../shared/select-field';
import { Notice } from '../shared/feedback';
import { money } from './installment';

type Row = { program: string; actor: string; source: string; admissions: number; discountPaise: number };
type Report = { month: string; rows: Row[] };
const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
const thisMonth = `${parts.find(p => p.type === 'year')?.value}-${parts.find(p => p.type === 'month')?.value}`;
const months = Array.from({ length: 24 }, (_, index) => {
  const [year, month] = thisMonth.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - index - 1, 1));
  return { value: date.toISOString().slice(0, 7), label: date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) };
});

export function DiscountReport() {
  const [month, setMonth] = useState(thisMonth);
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setReport(undefined); setError('');
    api<Report>('admission-discounts/report?month=' + encodeURIComponent(month))
      .then(value => { if (live) setReport(value); })
      .catch(cause => { if (live) setError((cause as Error).message); });
    return () => { live = false; };
  }, [month, revision]);
  const count = report?.rows.reduce((sum, row) => sum + row.admissions, 0) ?? 0;
  const total = report?.rows.reduce((sum, row) => sum + row.discountPaise, 0) ?? 0;
  return <section className="mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
      <div className="flex items-start gap-2"><BarChart3 size={19} className="mt-0.5 text-[var(--brand)]" /><div><h2 className="font-semibold">Admission discounts</h2><p className="text-xs text-slate-600">Applied staff approvals and direct Admin discounts, by admission month and program. Earlier direct discounts without an actor snapshot cannot be reconstructed.</p></div></div>
      <div className="flex min-w-44 items-end gap-2"><SelectField name="discountReportMonth" label="Admission month (IST)" defaultValue={month} options={months} onValueChange={setMonth} /><button type="button" onClick={() => setRevision(value => value + 1)} aria-label="Refresh discount report" className="mb-0.5 inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50"><RefreshCw size={16} /></button></div>
    </header>
    {error ? <div className="p-4"><Notice>{error}</Notice></div> : !report ? <p role="status" className="p-4 text-sm text-slate-500 motion-safe:animate-pulse">Loading discounts…</p> : <>
      <div className="grid gap-2 border-b border-slate-200 p-4 text-sm sm:grid-cols-2"><p>Admissions with discount <strong className="ml-1">{count}</strong></p><p>Total discount <strong className="ml-1 text-[var(--brand)]">{money(total)}</strong></p></div>
      {report.rows.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-600"><tr><th className="p-3">Program</th><th className="p-3">Source</th><th className="p-3">Staff member</th><th className="p-3 text-right">Admissions</th><th className="p-3 text-right">Discount</th></tr></thead><tbody className="divide-y divide-slate-100">{report.rows.map((row, index) => <tr key={`${row.program}-${row.actor}-${index}`}><td className="p-3 font-medium">{row.program}</td><td className="p-3">{row.source}</td><td className="p-3">{row.actor}</td><td className="p-3 text-right">{row.admissions}</td><td className="p-3 text-right font-semibold">{money(row.discountPaise)}</td></tr>)}</tbody></table></div> : <p className="p-4 text-sm text-slate-500">No completed discounted admissions in this month.</p>}
    </>}
  </section>;
}
