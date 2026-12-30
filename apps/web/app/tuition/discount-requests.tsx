'use client';
import { useEffect, useState } from 'react';
import { BellRing, Check, Eye, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Modal } from '../students/modal';
import { money } from './installment';

export type DiscountRequest = { id: string; batchId: string; batchName: string; studentName: string; requestedBy: string; listFeePaise: number; discountPaise: number; reason: string; status: string; createdAt: string; expiresAt: string };
export const pendingDiscounts = (rows: DiscountRequest[]) => rows.filter(row => row.status === 'PENDING' && new Date(row.expiresAt).getTime() > Date.now());
export const getDiscountRequests = () => api<DiscountRequest[]>('admission-discounts');

export function DiscountReview({ request, batch, close, decided }: { request: DiscountRequest; batch: string; close: () => void; decided: () => void }) {
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState((request.discountPaise / 100).toFixed(2));
  const parsed = /^\d+(?:\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : 0;
  const valid = parsed > 0 && parsed < request.listFeePaise;
  async function decide(approve: boolean) {
    if (approve && !valid) { toast.error('Discount must be greater than zero and below the program fee.'); return; }
    setBusy(true);
    try {
      await api('admission-discounts/' + request.id + '/decision', 'POST', { approve, ...(approve ? { amount } : {}) });
      toast.success(approve ? 'Discount approved' : 'Discount rejected');
      window.dispatchEvent(new Event('discount-requests-changed'));
      decided();
    } catch (error) { toast.error((error as Error).message); }
    finally { setBusy(false); }
  }
  return <Modal title="Review admission discount" busy={busy} close={close}
    button={<><Check size={16} /> Approve {valid ? money(parsed) : 'discount'}</>}
    submit={event => { event.preventDefault(); void decide(true); }}>
    <p className="text-sm text-slate-600">Check this staff request before allowing the discount.</p>
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-slate-600">Batch</span><strong>{batch}</strong></div>
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-slate-600">Student</span><strong>{request.studentName}</strong></div>
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-slate-600">Requested by</span><strong>{request.requestedBy}</strong></div>
      <div className="border-t border-slate-200 pt-3"><span className="text-slate-600">Reason</span><p className="mt-1 break-words font-medium">{request.reason}</p></div>
    </div>
    <label className="grid gap-1.5 text-sm font-medium text-slate-700">Approved discount (₹)
      <input value={amount} onChange={event => setAmount(event.target.value)} inputMode="decimal" placeholder="Enter approved amount in rupees" aria-invalid={!valid} className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] aria-[invalid=true]:border-rose-500" />
      <span className="text-xs font-normal text-slate-600">You may increase or reduce the requested amount before approval.</span>
      {!valid && <span role="alert" className="text-xs text-rose-700">Enter an amount above ₹0 and below the program fee.</span>}
    </label>
    <div className="grid grid-cols-3 gap-2 text-center text-xs sm:text-sm">
      <div className="rounded-xl border p-3"><span className="block text-slate-600">Program fee</span><strong className="mt-1 block break-words">{money(request.listFeePaise)}</strong></div>
      <div className="rounded-xl border border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_7%,white)] p-3"><span className="block text-slate-600">Discount</span><strong className="mt-1 block break-words text-[var(--brand)]">−{money(parsed)}</strong></div>
      <div className="rounded-xl border p-3"><span className="block text-slate-600">Net fee</span><strong className="mt-1 block break-words">{money(Math.max(0, request.listFeePaise - parsed))}</strong></div>
    </div>
    <p className="text-xs text-slate-600">Approval is valid only for the requested student mobile and batch. It expires {new Date(request.expiresAt).toLocaleString('en-IN')} and can be used once.</p>
    <button type="button" disabled={busy} onClick={() => void decide(false)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><X size={16} /> Reject request</button>
  </Modal>;
}

export function DiscountRequests({ batches }: { batches: { id: string; name: string }[] }) {
  const [rows, setRows] = useState<DiscountRequest[]>([]);
  const [selected, setSelected] = useState<DiscountRequest>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function load() {
    try { setRows(await getDiscountRequests()); setError(''); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    void load();
    window.addEventListener('discount-requests-changed', load);
    return () => window.removeEventListener('discount-requests-changed', load);
  }, []);
  const pending = pendingDiscounts(rows);
  return <section className="mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
      <div className="flex min-w-0 items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,white)] text-[var(--brand)]"><BellRing size={19} /></span><div><h2 className="font-semibold text-slate-900">Discount requests {pending.length > 0 && <span className="ml-1 rounded-full bg-[var(--brand)] px-2 py-0.5 text-xs text-[var(--ink)]">{pending.length}</span>}</h2><p className="mt-0.5 text-sm text-slate-600">Staff requests awaiting your decision</p></div></div>
      <button type="button" onClick={() => void load()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium hover:bg-slate-50"><RefreshCw size={15} /> Refresh</button>
    </div>
    {error && <p role="alert" className="p-4 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="p-5 text-sm text-slate-600">Loading requests…</p>
      : !pending.length ? <p className="p-5 text-sm text-slate-600">No discount requests need approval.</p>
      : <div className="divide-y divide-slate-100">{pending.map(row => <article key={row.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-900">{batches.find(b => b.id === row.batchId)?.name ?? 'Batch'}</h3><span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">Pending</span></div><p className="mt-1 text-sm text-slate-600">{row.requestedBy} · {row.reason}</p><p className="mt-2 text-sm"><span className="text-slate-600">Fee {money(row.listFeePaise)}</span><span className="mx-2 text-slate-300">/</span><strong className="text-[var(--brand)]">Discount {money(row.discountPaise)}</strong><span className="mx-2 text-slate-300">/</span><span>Net {money(row.listFeePaise - row.discountPaise)}</span></p></div>
          <button type="button" onClick={() => setSelected(row)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold hover:border-[var(--brand)] hover:text-[var(--brand)]"><Eye size={16} /> Review request</button>
        </article>)}</div>}
    {selected && <DiscountReview request={selected} batch={batches.find(b => b.id === selected.batchId)?.name ?? 'Batch'} close={() => setSelected(undefined)} decided={() => { setSelected(undefined); void load(); }} />}
  </section>;
}
