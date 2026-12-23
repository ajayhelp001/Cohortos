'use client';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Input, Hint, Notice, ValidatedForm } from '../shared/feedback';

export type InstallmentTemplate = { due: string; shareBps: number }[] | null;
type Row = { due: string; percent: string };
const input = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]';
const button = 'inline-flex min-h-10 items-center gap-2 rounded-xl border bg-white px-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50';

export function InstallmentTemplateForm({ program, back, saved }: { program: { id: string; name: string; installmentTemplate: InstallmentTemplate }; back: () => void; saved: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => Array.isArray(program.installmentTemplate) ? program.installmentTemplate.map(row => ({ due: row.due, percent: (row.shareBps / 100).toFixed(2) })) : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const total = rows.reduce((sum, row) => sum + (Number(row.percent) || 0), 0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    if (rows.length && Math.round(total * 100) !== 10000) { setError('Percentages must total exactly 100%.'); return; }
    setBusy(true); setError('');
    try {
      await api('academics/programs/' + encodeURIComponent(program.id) + '/installments', 'PATCH', { rows });
      toast.success(rows.length ? 'Installment template saved' : 'Installment template cleared', { description: 'Only future admissions use this template.' });
      saved();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-3xl space-y-4 motion-safe:animate-reveal">
    <button type="button" className={button} onClick={back}><ArrowLeft size={16} /> Academic setup</button>
    <ValidatedForm onSubmit={submit} className="overflow-hidden rounded-3xl border bg-white shadow-sm">
      <header className="border-b p-5 sm:p-6"><h1 className="font-display text-xl font-bold">Installment template</h1><p className="mt-1 text-sm text-slate-600">{program.name} · Set due dates and shares. Admissions can adjust both before saving.</p></header>
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm"><span>Template: {rows.length} installments</span><strong className={rows.length && Math.round(total * 100) !== 10000 ? 'text-amber-700' : 'text-slate-900'}>{total.toFixed(2)}% of net fee</strong></div>
        {rows.map((row, index) => <div key={index} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label className="grid gap-1.5 text-sm font-medium">Due date<Input name={'due' + index} type="date" required value={row.due} onChange={event => setRows(old => old.map((item, i) => i === index ? { ...item, due: event.target.value } : item))} className={input} /><Hint name={'due' + index} /></label><label className="grid gap-1.5 text-sm font-medium">Share (%)<Input name={'percent' + index} inputMode="decimal" required value={row.percent} onChange={event => setRows(old => old.map((item, i) => i === index ? { ...item, percent: event.target.value } : item))} className={input} /><Hint name={'percent' + index} /></label><button type="button" className={button} aria-label={'Remove installment ' + (index + 1)} onClick={() => setRows(old => old.filter((_, i) => i !== index))}><Trash2 size={16} /> Remove</button></div>)}
        <button type="button" className={button} disabled={rows.length >= 24} onClick={() => setRows(old => [...old, { due: '', percent: old.length ? '' : '100.00' }])}><Plus size={16} /> Add installment</button>
        {!rows.length && <p className="text-sm text-slate-600">No template. Staff can enter installments manually at admission.</p>}
        {error && <Notice>{error}</Notice>}
      </div>
      <footer className="flex justify-end gap-2 border-t bg-slate-50 p-4"><button type="button" className={button} disabled={busy} onClick={back}>Cancel</button><button disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"><Save size={16} /> {busy ? 'Saving…' : 'Save template'}</button></footer>
    </ValidatedForm>
  </div>;
}
