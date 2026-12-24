'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Download, Pencil, RefreshCw, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { download, getReport, statuses, type Report, type Row } from './report';
import { FeeTotals } from './fee-totals';
import { FeeDialog } from './fee-dialog';
import { money } from './installment';
import { Input, Notice, ValidatedForm } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { Checkbox } from '../shared/checkbox';
import { api } from '../shared/request';
import { DiscountReport } from './discount-report';
import { Field } from '../shared/field';

const control = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]';
const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold hover:bg-slate-50';

export default function StaffFees({ canCollect, canReport, canEdit, canExport }: { canCollect: boolean; canReport: boolean; canEdit: boolean; canExport: boolean }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Row>();
  const [editing, setEditing] = useState<Row>();
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    let live = true;
    setReport(undefined); setError('');
    const timer = setTimeout(() => {
      getReport({ q: query, batch: '', status, from: '', to: '' }, page, 'list')
        .then(value => { if (live) setReport(value); })
        .catch(cause => { if (live) setError((cause as Error).message); });
    }, query ? 250 : 0);
    return () => { live = false; clearTimeout(timer); };
  }, [query, status, page, revision]);
  async function collect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected?.id || selected.version == null || !confirmed || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const result = await api<{ receiptNumber: number }>('tuition/manual', 'POST', {
        studentId: selected.studentId, installmentId: selected.id, version: selected.version,
        amount: String(form.get('amount') ?? ''), channel: String(form.get('channel') ?? ''),
        reference: String(form.get('reference') ?? ''), confirmed: true,
      });
      toast.success('Payment recorded', { description: `Receipt #${result.receiptNumber}. The student and parent can see this payment.` });
      setSelected(undefined); setConfirmed(false); setRevision(value => value + 1);
    } catch (cause) { toast.error((cause as Error).message); setRevision(value => value + 1); }
    finally { setBusy(false); }
  }
  async function reschedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing?.id || editing.version == null || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await api('tuition/revise', 'POST', {
        action: 'edit', confirmed: true, studentId: editing.studentId,
        installmentId: editing.id, version: editing.version, expectedPaid: editing.paid,
        due: String(form.get('due') ?? ''), amount: (editing.scheduled / 100).toFixed(2),
        reason: String(form.get('reason') ?? ''),
      });
      toast.success('Installment due date updated');
      setEditing(undefined); setRevision(value => value + 1);
    } catch (cause) { toast.error((cause as Error).message); setRevision(value => value + 1); }
    finally { setBusy(false); }
  }
  return <div className="space-y-4">
    {canReport && <DiscountReport />}
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold"><Wallet size={18} className="text-[var(--brand)]" /> Fee collections</h2><p className="mt-1 text-sm text-slate-600">Find an installment and record money only after checking the actual payment.</p></div><div className="flex flex-wrap gap-2">{canExport && <button type="button" className={button} onClick={() => void download({ q: query, batch: '', status, from: '', to: '' }).then(() => toast.success('Fee CSV downloaded')).catch(cause => toast.error((cause as Error).message))}><Download size={15} /> Export CSV</button>}<button type="button" className={button} onClick={() => setRevision(value => value + 1)}><RefreshCw size={15} /> Refresh</button></div></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]"><label className="grid gap-1.5 text-sm font-medium">Student name, roll number or batch<Input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} className={control} maxLength={120} placeholder="Search fee register" /></label><SelectField name="staffFeeStatus" label="Payment status" defaultValue={status} options={Object.entries(statuses).map(([value,label]) => ({ value,label }))} onValueChange={value => { setStatus(value); setPage(1); }} /></div>
    </div>
    {error ? <Notice>{error}</Notice> : !report ? <p role="status" className="rounded-2xl bg-white p-5 text-sm motion-safe:animate-pulse">Loading fee register…</p> : <>
      <FeeTotals totals={report.totals} />
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-600"><tr><th className="p-3">Student</th><th className="p-3">Due</th><th className="p-3 text-right">Scheduled</th><th className="p-3 text-right">Paid</th><th className="p-3 text-right">Remaining</th><th className="p-3">Status</th>{(canCollect || canEdit) && <th className="p-3">Actions</th>}</tr></thead><tbody className="divide-y divide-slate-100">{report.rows.map(row => <tr key={row.id ?? row.studentId}><td className="p-3"><strong className="block">{row.name}</strong><span className="text-xs text-slate-600">{row.code} · {row.batch}</span></td><td className="whitespace-nowrap p-3">{row.due ?? '—'}</td><td className="p-3 text-right">{money(row.scheduled)}</td><td className="p-3 text-right">{money(row.paid)}</td><td className="p-3 text-right font-semibold">{money(row.remaining)}</td><td className="p-3">{row.status}</td>{(canCollect || canEdit) && <td className="p-3"><div className="flex flex-wrap gap-2">{canCollect && row.id && row.remaining > 0 && <button type="button" className={button} onClick={() => setSelected(row)}><Wallet size={15} /> Record payment</button>}{canEdit && row.id && <button type="button" className={button} onClick={() => setEditing(row)}><Pencil size={15} /> Reschedule</button>}</div></td>}</tr>)}</tbody></table></div>
        {!report.rows.length && <p className="p-5 text-sm text-slate-600">No matching installments.</p>}
      </div>
      {report.count > 20 && <div className="flex items-center justify-center gap-3 text-sm"><button type="button" className={button} disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button><span>{page} of {Math.ceil(report.count / 20)}</span><button type="button" className={button} disabled={page * 20 >= report.count} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight size={16} /></button></div>}
    </>}
    {editing && <FeeDialog title="Reschedule installment" close={() => { if (!busy) setEditing(undefined); }}>
      <ValidatedForm onSubmit={reschedule} className="grid gap-4 p-5">
        <div className="rounded-xl bg-slate-50 p-3 text-sm"><strong>{editing.name} · {editing.code}</strong><p>Scheduled {money(editing.scheduled)} · Received {money(editing.paid)}</p></div>
        <Notice>Only the due date can change here. The installment amount remains fixed.</Notice>
        <Field name="due" label="New due date" type="date" defaultValue={editing.due ?? ''} />
        <Field name="reason" label="Reason for rescheduling" />
        <div className="flex justify-end gap-2 border-t pt-4"><button type="button" className={button} disabled={busy} onClick={() => setEditing(undefined)}>Cancel</button><button type="submit" disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"><Pencil size={15} /> Save due date</button></div>
      </ValidatedForm>
    </FeeDialog>}
    {selected && <FeeDialog title="Record verified payment" close={() => { if (!busy) { setSelected(undefined); setConfirmed(false); } }}>
      <ValidatedForm onSubmit={collect} className="grid gap-4 p-5">
        <div className="rounded-xl bg-slate-50 p-3 text-sm"><strong className="block">{selected.name} · {selected.code}</strong><span>{selected.batch} · Due {selected.due}</span><span className="mt-1 block font-semibold">Remaining {money(selected.remaining)}</span></div>
        <label className="grid gap-1.5 text-sm font-medium">Amount received (₹)<Input name="amount" required inputMode="decimal" className={control} placeholder="0.00" /></label>
        <SelectField name="channel" label="Payment method" required options={[{value:'CASH',label:'Cash'},{value:'UPI',label:'UPI'},{value:'BANK',label:'Bank transfer'}]} />
        <label className="grid gap-1.5 text-sm font-medium">Unique payment reference<Input name="reference" required className={control} placeholder="Cash voucher or transaction ID" maxLength={80} /></label>
        <Checkbox name="confirmed" label="I checked that this money was actually received" checked={confirmed} onChange={setConfirmed} />
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4"><button type="button" className={button} disabled={busy} onClick={() => { setSelected(undefined); setConfirmed(false); }}>Cancel</button><button type="submit" disabled={busy || !confirmed} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"><Wallet size={16} />{busy ? 'Recording…' : 'Confirm payment'}</button></div>
      </ValidatedForm>
    </FeeDialog>}
  </div>;
}
