'use client';
import { useEffect, useState } from 'react';
import { Copy, RefreshCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';

type Account = { role: 'STUDENT' | 'PARENT'; name: string; id: string | null; mobileLast4: string | null };
type Pending = { academy: string; accounts: Account[]; hasMore: boolean };

export function PendingActivation() {
  const [data, setData] = useState<Pending>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  async function load() {
    setLoading(true);
    setError('');
    try { setData(await api<Pending>('activation/pending')); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const visible = data?.accounts.filter(account => (account.name + ' ' + account.id + ' ' + account.role).toLowerCase().includes(query.toLowerCase().trim())) ?? [];
  async function copy(account: Account) {
    if (!account.id || !data) return;
    const url = new URL(window.location.origin);
    url.searchParams.set('academy', data.academy);
    url.searchParams.set('setup', account.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      toast.success('Setup link copied. Share it privately with this account owner.');
    } catch { toast.error('Could not copy the link. Check clipboard access.'); }
  }
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-semibold text-slate-900">Pending family activation</h2>
        <p className="mt-1 text-sm text-slate-600">Each person verifies their registered mobile and creates their own password.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={16} /> Refresh</button>
    </div>
    <label className="relative mt-4 block max-w-md">
      <Search size={17} className="absolute left-3 top-3.5 text-slate-500" />
      <input aria-label="Filter pending verification" value={query} onChange={event => setQuery(event.target.value)} placeholder="Filter name, ID or role" className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]" />
    </label>
    {loading ? <p className="mt-4 text-sm text-slate-500" role="status">Loading pending accounts…</p>
      : error ? <p className="mt-4 text-sm text-rose-700" role="alert">{error}</p>
      : !visible.length ? <p className="mt-4 text-sm text-slate-600">{query ? 'No matching pending accounts.' : 'No pending student or parent accounts.'}</p>
      : <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
        {visible.map((account, index) => <div key={`${account.role}-${account.id}-${index}`} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <div className="min-w-0"><p className="font-medium text-slate-900">{account.name} <span className="font-normal text-slate-500">· {account.role === 'PARENT' ? 'Parent' : 'Student'}</span></p>
            <p className="text-slate-600">{account.id || 'ID unavailable'} · Mobile ending {account.mobileLast4 || 'unavailable'}</p></div>
          <button type="button" disabled={!account.id} onClick={() => void copy(account)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 font-medium hover:bg-slate-50 disabled:opacity-50"><Copy size={16} /> Copy setup link</button>
        </div>)}
        {data?.hasMore && <p className="py-3 text-sm text-slate-600">Showing the first 100 pending accounts.</p>}
      </div>}
    <p className="mt-3 text-xs text-slate-500">This link contains an ID only. It cannot activate an account without the registered mobile and its OTP. Automatic SMS delivery awaits the approved 2Factor connection.</p>
  </section>;
}
