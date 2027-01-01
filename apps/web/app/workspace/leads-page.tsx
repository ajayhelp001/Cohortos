'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { api } from '../shared/request';
import { Hint, Input, Notice, ValidatedForm } from '../shared/feedback';
import { SelectField } from '../shared/select-field';

type Status = 'NEW' | 'CONTACTED' | 'DEMO_BOOKED' | 'QUALIFIED' | 'LOST';
type Lead = { id: string; name: string; academyName: string; email: string; mobile: string | null; interest: string;
  estimatedStudents: number | null; source: string; status: Status; assignedToId: string | null;
  nextFollowUpAt: string | null; outcomeNote: string | null; consentAt: string; createdAt: string };
type Page = { items: Lead[]; nextCursor: string | null };
const statuses: { value: Status; label: string }[] = [
  { value: 'NEW', label: 'New' }, { value: 'CONTACTED', label: 'Contacted' },
  { value: 'DEMO_BOOKED', label: 'Demo booked' }, { value: 'QUALIFIED', label: 'Qualified' },
  { value: 'LOST', label: 'Lost' },
];
const statusLabel = (status: Status) => statuses.find(item => item.value === status)?.label ?? status;
const date = (value: string) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }).format(new Date(value));
const field = 'mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-indigo-100';

export default function LeadsPage() {
  const [filter, setFilter] = useState('ALL');
  const [rows, setRows] = useState<Lead[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [status, setStatus] = useState<Status>('NEW');
  const [followUp, setFollowUp] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (next?: string) => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams();
      if (filter !== 'ALL') params.set('status', filter);
      if (next) params.set('cursor', next);
      const page = await api<Page>('company/leads' + (params.size ? '?' + params : ''));
      setRows(current => next ? [...current, ...page.items] : page.items);
      setCursor(page.nextCursor);
    } catch (cause) { setError((cause as Error).message); }
    finally { setLoading(false); }
  }, [filter]);
  useEffect(() => { void load(); }, [load]);
  function open(row: Lead) {
    setSelected(row); setStatus(row.status); setNote(row.outcomeNote ?? '');
    setFollowUp(row.nextFollowUpAt ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(row.nextFollowUpAt)) : '');
    setError('');
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected || busy) return;
    setBusy(true); setError('');
    try {
      await api(`company/leads/${encodeURIComponent(selected.id)}`, 'PATCH', { status,
        nextFollowUpAt: followUp ? new Date(`${followUp}T09:00:00+05:30`).toISOString() : null,
        outcomeNote: note.trim() || null });
      toast.success('Lead updated'); setSelected(null); await load();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="space-y-4">
    {selected ? <><button type="button" onClick={() => { setSelected(null); setError(''); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold"><ArrowLeft size={16}/> All leads</button>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="font-display text-xl font-semibold">{selected.academyName}</h2><p className="mt-1 text-sm text-slate-600">Request from {selected.name} · {date(selected.createdAt)}</p>
        <dl className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3"><div><dt className="text-slate-500">Email</dt><dd className="break-all font-medium">{selected.email}</dd></div><div><dt className="text-slate-500">Mobile</dt><dd className="font-medium">{selected.mobile || 'Not provided'}</dd></div><div><dt className="text-slate-500">Plan interest</dt><dd className="font-medium">{selected.interest}</dd></div><div><dt className="text-slate-500">Estimated students</dt><dd className="font-medium">{selected.estimatedStudents ?? 'Not provided'}</dd></div><div><dt className="text-slate-500">Source</dt><dd className="font-medium">Plans page</dd></div><div><dt className="text-slate-500">Contact consent</dt><dd className="font-medium">Recorded {date(selected.consentAt)}</dd></div></dl>
        <ValidatedForm onSubmit={save} className="mt-6 grid gap-4 sm:grid-cols-2"><SelectField key={selected.id} name="leadStatus" label="Follow-up status" defaultValue={status} options={statuses} onValueChange={value => setStatus(value as Status)}/><label className="text-sm font-medium">Next follow-up (IST)<Input name="nextFollowUp" type="date" value={followUp} onChange={event => setFollowUp(event.target.value)} className={field}/><Hint name="nextFollowUp"/></label><label className="text-sm font-medium sm:col-span-2">Outcome or follow-up note<textarea name="outcomeNote" value={note} onChange={event => setNote(event.target.value)} maxLength={1000} placeholder="Record the conversation, next step or lost reason" className="mt-1 min-h-24 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-indigo-100"/><Hint name="outcomeNote"/></label>{error && <div className="sm:col-span-2"><Notice>{error}</Notice></div>}<button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-[var(--brand)] px-5 text-sm font-semibold text-[var(--ink)] disabled:opacity-50 sm:col-span-2 sm:justify-self-start">{busy ? 'Saving…' : 'Save follow-up'}</button></ValidatedForm>
      </section></> : <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Company leads</h2><p className="mt-1 text-sm text-slate-600">Requests from the public plans page. Only Company Owner can see contact details.</p></div><button type="button" onClick={() => void load()} disabled={loading} className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold disabled:opacity-50">Refresh</button></div>
      <div role="group" aria-label="Lead status" className="mt-5 flex flex-wrap gap-2">{['ALL', ...statuses.map(item => item.value)].map(value => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={'min-h-9 rounded-full border px-3 text-xs font-semibold ' + (filter === value ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--ink)]' : 'border-slate-200 bg-white text-slate-700')}>{value === 'ALL' ? 'All' : statusLabel(value as Status)}</button>)}</div>
      {error && <Notice>{error}</Notice>}
      <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">{rows.map(row => <button type="button" key={row.id} onClick={() => open(row)} className="flex w-full flex-wrap items-center gap-3 p-3 text-left hover:bg-slate-50 focus-visible:outline-[var(--brand)] sm:p-4"><span className="min-w-0 flex-1"><span className="block font-semibold text-slate-950">{row.academyName}</span><span className="block text-xs text-slate-600">{row.name} · {row.interest} · {date(row.createdAt)}</span></span><span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800">{statusLabel(row.status)}</span>{row.nextFollowUpAt && <span className="text-xs text-slate-600">Follow up {date(row.nextFollowUpAt)}</span>}<ArrowRight size={16} className="text-slate-500"/></button>)}{!loading && !rows.length && !error && <p className="p-5 text-sm text-slate-600">No {filter === 'ALL' ? '' : statusLabel(filter as Status).toLowerCase() + ' '}leads yet.</p>}{loading && !rows.length && <p role="status" className="p-5 text-sm text-slate-600">Loading leads…</p>}</div>
      {cursor && <button type="button" onClick={() => void load(cursor)} disabled={loading} className="mt-4 min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold disabled:opacity-50">{loading ? 'Loading…' : 'Load more'}</button>}
    </section>}
  </div>;
}
