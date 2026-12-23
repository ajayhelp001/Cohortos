'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Modal } from '../students/modal';
import { getDiscountRequests, type DiscountRequest } from '../tuition/discount-requests';
import { money } from '../tuition/installment';

type Row = { id: string; name: string; batchName: string; ownerName: string; own: boolean; discount: { id: string; status: string; discountPaise: number; expiresAt: string } | null; updatedAt: string };
export function PendingAdmissions({ open, admin = false }: { open: (id: string) => void; admin?: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [legacy, setLegacy] = useState<DiscountRequest[]>([]);
  const [query, setQuery] = useState('');
  const [cancel, setCancel] = useState<Row>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function load() {
    try {
      const [drafts, discounts] = await Promise.all([api<Row[]>('admission-work-drafts'), getDiscountRequests()]);
      setRows(drafts);
      const linked = new Set(drafts.map(row => row.discount?.id));
      setLegacy(discounts.filter(row => row.status !== 'CONSUMED' && !linked.has(row.id)));
      setError('');
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const matches = (name: string, batch: string) => (name + ' ' + batch).toLowerCase().includes(query.toLowerCase().trim());
  const visible = rows.filter(row => matches(row.name, row.batchName));
  const old = legacy.filter(row => matches(row.studentName, row.batchName));
  async function cancelDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!cancel) return;
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    if (reason.length < 3) { setError('Give a reason of at least 3 characters.'); return; }
    setBusy(true);
    try { await api('admission-work-drafts/' + cancel.id + '/cancel', 'POST', { confirmed: true, reason }); toast.success('Incomplete admission cancelled'); setCancel(undefined); await load(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5"><div><h2 className="font-semibold">Pending admissions</h2><p className="mt-1 text-sm text-slate-600">Saved admissions without a completed student account or roll number.</p></div><button type="button" onClick={() => void load()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium hover:bg-slate-50"><RefreshCw size={15} /> Refresh</button></div>
    <div className="border-b p-4 sm:p-5"><input aria-label="Filter pending admissions" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search student or batch" className="h-11 w-full max-w-md rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]" /></div>
    {error && <p role="alert" className="p-4 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="p-5 text-sm text-slate-600">Loading admissions…</p> : !visible.length && !old.length ? <p className="p-5 text-sm text-slate-600">{query ? 'No matching admissions.' : 'No incomplete admissions.'}</p> : <div className="divide-y divide-slate-100">
      {visible.map(row => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{row.name} · {row.batchName}</h3><span className={'rounded-full px-2 py-1 text-xs font-semibold ' + (row.discount?.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : row.discount?.status === 'PENDING' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600')}>{row.discount?.status === 'APPROVED' ? 'Discount approved' : row.discount?.status === 'PENDING' ? 'Approval pending' : 'Draft'}</span></div><p className="mt-1 text-sm text-slate-600">Started by {row.ownerName}{row.discount ? ` · Discount ${money(row.discount.discountPaise)}` : ''}</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => open('work:' + row.id)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)]">Edit admission <ArrowRight size={16} /></button><button type="button" onClick={() => { setError(''); setCancel(row); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200 px-3 text-sm font-medium text-rose-700"><Trash2 size={15} /> Cancel</button></div></article>)}
      {old.map(row => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"><div><h3 className="font-semibold">{row.studentName === 'Student' ? 'Name missing · update admission' : row.studentName} · {row.batchName}</h3><p className="mt-1 text-sm text-slate-600">Earlier discount request · {row.status} · {money(row.discountPaise)}</p></div><button type="button" onClick={async () => { try { const adopted = await api<{ id: string }>('admission-work-drafts/adopt/' + row.id, 'POST'); open('work:' + adopted.id); } catch (e) { setError((e as Error).message); } }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold">Edit admission <ArrowRight size={16} /></button></article>)}
    </div>}
    {cancel && <Modal title="Cancel incomplete admission?" busy={busy} close={() => setCancel(undefined)} danger button={<><Trash2 size={16} /> Cancel admission</>} submit={cancelDraft}><p className="text-sm text-slate-700">{cancel.name} has no completed student account. Cancelling removes the saved personal details and invalidates its discount request. This action is audited.</p><label className="grid gap-2 text-sm font-medium">Reason<input name="reason" required minLength={3} maxLength={200} className="h-11 rounded-xl border border-slate-300 px-3 outline-none focus:border-[var(--brand)]" placeholder="For example, enrolled elsewhere" /></label>{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}</Modal>}
  </section>;
}
