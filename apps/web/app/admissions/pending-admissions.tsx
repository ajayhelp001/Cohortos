'use client';
import { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { getDiscountRequests, type DiscountRequest } from '../tuition/discount-requests';
import { money } from '../tuition/installment';

export function PendingAdmissions({ open }: { open: (id: string) => void }) {
  const [rows, setRows] = useState<DiscountRequest[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function load() {
    try { setRows(await getDiscountRequests()); setError(''); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const active = rows.filter(row => row.status !== 'CONSUMED' && row.status !== 'REJECTED');
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5"><div><h2 className="font-semibold">Pending registrations</h2><p className="mt-1 text-sm text-slate-600">Continue a saved admission after approval, refresh or sign in.</p></div><button type="button" onClick={() => void load()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium hover:bg-slate-50"><RefreshCw size={15} /> Refresh</button></div>
    {error && <p role="alert" className="p-4 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="p-5 text-sm text-slate-600">Loading saved registrations…</p> : !active.length ? <p className="p-5 text-sm text-slate-600">No pending registration. Use Register student to begin.</p> : <div className="divide-y divide-slate-100">{active.map(row => {
      const expired = new Date(row.expiresAt).getTime() <= Date.now();
      return <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{row.batchName}</h3><span className={'rounded-full px-2 py-1 text-xs font-semibold ' + (row.status === 'APPROVED' && !expired ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800')}>{expired ? 'Approval expired' : row.status === 'APPROVED' ? 'Discount approved' : 'Awaiting Admin'}</span></div><p className="mt-1 text-sm text-slate-600">Requested discount {money(row.discountPaise)} · Net fee {money(row.listFeePaise - row.discountPaise)}</p><p className="mt-1 text-xs text-slate-500">{row.reason}</p></div><button type="button" onClick={() => open(row.id)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)]"><span>Continue registration</span><ArrowRight size={16} /></button></article>;
    })}</div>}
  </section>;
}
