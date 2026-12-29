'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { ClipboardList, RefreshCw, Search } from 'lucide-react';
import { api } from '../shared/request';
import { Input, Notice, ValidatedForm } from '../shared/feedback';
import { PickerInput } from '../shared/picker';

type AuditRow = { id: string; source: 'COMPANY' | 'ACADEMY'; academy: string | null;
  academyCode: string | null; actorId: string; actorName: string | null; action: string; createdAt: string;
  oldValue: string | null; newValue: string | null };
type Page = { rows: AuditRow[]; next: { at: string; id: string } | null };
type Integrity = { status: string; startedAt: string; finishedAt: string | null; checkedCount: number;
  failureScope: string | null; failureRowId: string | null } | null;
type Filters = { academy: string; user: string; action: string; from: string; to: string };
const empty: Filters = { academy: '', user: '', action: '', from: '', to: '' };
const field = 'h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]';
const timestamp = (value: string) => new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
}).format(new Date(value));
function formatted(value: string | null) {
  if (!value) return '—';
  try { return JSON.stringify(JSON.parse(value), null, 2); } catch { return value; }
}

export default function CompanyAuditPage() {
  const [draft, setDraft] = useState<Filters>(empty);
  const [applied, setApplied] = useState<Filters>(empty);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [next, setNext] = useState<Page['next']>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [integrity, setIntegrity] = useState<Integrity>(null);

  async function loadIntegrity() {
    try { setIntegrity(await api<Integrity>('company-audit/integrity')); }
    catch { setIntegrity(null); }
  }

  async function load(filters: Filters, cursor?: Page['next']) {
    setBusy(true);
    setError('');
    try {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value.trim()) query.set(key, value.trim());
      if (cursor) { query.set('cursorAt', cursor.at); query.set('cursorId', cursor.id); }
      const page = await api<Page>('company-audit' + (query.size ? '?' + query : ''));
      setRows(previous => cursor ? [...previous, ...page.rows] : page.rows);
      setNext(page.next);
    } catch (failure) { setError((failure as Error).message); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(empty); void loadIntegrity(); }, []);
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) { setError('End date must be on or after start date.'); return; }
    setApplied(draft);
    void load(draft);
  }
  function update(key: keyof Filters, value: string) { setDraft(current => ({ ...current, [key]: value })); }

  return <section className="min-w-0 rounded-[20px] border border-black/[.065] bg-white p-4 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 font-display text-lg font-bold"><ClipboardList size={19} className="text-[var(--brand)]"/>Company audit log</h2>
        <p className="mt-1 text-sm text-slate-600">Read-only history of Company and academy actions. Times are shown in IST.</p></div>
      <button type="button" disabled={busy} onClick={() => { void load(applied); void loadIntegrity(); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={16}/>Refresh</button>
    </div>
    <div role="status" className={`mt-4 rounded-xl border px-4 py-3 text-sm ${integrity?.status === 'FAILED' ? 'border-red-200 bg-red-50 text-red-800' : integrity?.status === 'PASSED' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
      {integrity?.status === 'FAILED' ? `Audit integrity failed${integrity.failureScope ? ` for ${integrity.failureScope}` : ''}. Investigate before relying on this log.`
        : integrity?.status === 'PASSED' ? `Integrity verified ${timestamp(integrity.finishedAt || integrity.startedAt)} · ${integrity.checkedCount.toLocaleString('en-IN')} events checked.`
        : 'Integrity check has not completed yet.'}
    </div>
    <ValidatedForm onSubmit={search} className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 xl:grid-cols-5">
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">Academy code<Input className={field} value={draft.academy} onChange={event => update('academy', event.target.value)} placeholder="All academies"/></label>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">User ID<Input className={field} value={draft.user} onChange={event => update('user', event.target.value)} placeholder="Any user"/></label>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">Action<Input className={field} value={draft.action} onChange={event => update('action', event.target.value)} placeholder="e.g. KYC"/></label>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">From<PickerInput type="date" className={field} value={draft.from} onChange={event => update('from', event.target.value)}/></label>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">To<PickerInput type="date" className={field} value={draft.to} onChange={event => update('to', event.target.value)}/></label>
      <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-5">
        <button disabled={busy} type="submit" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white disabled:opacity-50"><Search size={16}/>Search</button>
        <button type="button" disabled={busy} onClick={() => { setDraft(empty); setApplied(empty); void load(empty); }} className="rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium">Clear filters</button>
      </div>
    </ValidatedForm>
    {error && <div className="mt-4"><Notice>{error}</Notice></div>}
    <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[700px] border-collapse text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600"><tr><th className="p-3">Time (IST)</th><th className="p-3">Scope</th><th className="p-3">User</th><th className="p-3">Action</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{rows.map(row => <tr key={row.source + row.id} className="align-top hover:bg-slate-50">
          <td className="whitespace-nowrap p-3 text-slate-600">{timestamp(row.createdAt)}</td>
          <td className="p-3"><span className="font-medium">{row.academy || 'Company'}</span>{row.academyCode && <span className="block text-xs text-slate-500">{row.academyCode}</span>}</td>
          <td className="p-3"><span>{row.actorName || row.actorId}</span>{row.actorName && <span className="block break-all text-xs text-slate-500">{row.actorId}</span>}</td>
          <td className="break-words p-3 font-mono text-xs text-slate-800">{row.action}
            {(row.oldValue || row.newValue) && <details className="mt-2 font-sans">
              <summary className="cursor-pointer font-semibold text-[var(--brand)]">View change</summary>
              <div className="mt-2 grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                <div><span className="font-semibold">Before</span><pre className="mt-1 whitespace-pre-wrap break-all text-slate-600">{formatted(row.oldValue)}</pre></div>
                <div><span className="font-semibold">After</span><pre className="mt-1 whitespace-pre-wrap break-all text-slate-600">{formatted(row.newValue)}</pre></div>
              </div>
            </details>}
          </td>
        </tr>)}</tbody>
      </table>
      {!busy && !rows.length && <p className="p-6 text-center text-sm text-slate-600">No audit events match these filters.</p>}
      {busy && !rows.length && <p role="status" className="p-6 text-center text-sm text-slate-600">Loading audit events...</p>}
    </div>
    {next && <button type="button" disabled={busy} onClick={() => void load(applied, next)} className="mt-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium disabled:opacity-50">Load more</button>}
  </section>;
}

