'use client';
import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Mail, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { ConfirmAction } from '../shared/confirm-action';

type Status = 'PENDING' | 'SENDING' | 'RETRY' | 'FAILED' | 'UNKNOWN' | 'SENT' | 'DELIVERED' | 'DEFERRED' | 'BOUNCED';
type Row = {
  id: string; recipient: string; template: string; deliveryScope: 'LIVE' | 'LOCAL_PREVIEW'; status: Status; attempts: number;
  lastError: string | null; createdAt: string; sentAt: string | null;
  providerStatus: string | null; providerEventAt: string | null;
  tenant: { name: string } | null;
};
type Outbox = { rows: Row[]; hasMore: boolean; deliveryEnabled: boolean };
const filters: { label: string; value: Status | '' }[] = [
  { label: 'All', value: '' }, { label: 'Pending', value: 'PENDING' },
  { label: 'Retry', value: 'RETRY' }, { label: 'Failed', value: 'FAILED' },
  { label: 'Needs review', value: 'UNKNOWN' },
  { label: 'SMTP accepted', value: 'SENT' },
  { label: 'Delivered', value: 'DELIVERED' }, { label: 'Deferred', value: 'DEFERRED' },
  { label: 'Bounced', value: 'BOUNCED' },
];
const colors: Record<Status, string> = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
  SENDING: 'border-slate-200 bg-slate-50 text-slate-700',
  RETRY: 'border-sky-200 bg-sky-50 text-sky-800',
  FAILED: 'border-rose-200 bg-rose-50 text-rose-800',
  UNKNOWN: 'border-orange-200 bg-orange-50 text-orange-900',
  SENT: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  DELIVERED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  DEFERRED: 'border-amber-200 bg-amber-50 text-amber-900',
  BOUNCED: 'border-rose-200 bg-rose-50 text-rose-800',
};
const time = (value: string) => new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
}).format(new Date(value));

export default function MailOutboxPage() {
  const [filter, setFilter] = useState<Status | ''>('');
  const [data, setData] = useState<Outbox>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      setData(await api<Outbox>('mail/outbox' + (filter ? '?status=' + filter : '')));
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }, [filter]);
  useEffect(() => { void refresh(); }, [refresh]);
  async function retry(row: Row) {
    const result = await api<{ queued: boolean; deliveryEnabled: boolean }>('mail/outbox/' + encodeURIComponent(row.id) + '/retry', 'POST');
    toast.success(result.deliveryEnabled ? 'Message queued for another delivery attempt.' : 'Message queued. Delivery is currently off.');
    await refresh();
  }
  return (
    <section className="min-w-0 rounded-[20px] border border-black/[.065] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="flex items-center gap-2 font-display text-lg font-bold"><Mail size={19} className="text-[var(--brand)]" />Company mail</h2><p className="mt-1 text-sm text-slate-600">Registration notices and delivery attempts from the company account.</p></div>
        <button type="button" onClick={() => void refresh()} disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={16} className={busy ? 'animate-spin' : ''} />Refresh</button>
      </div>
      <div role="status" className={'mt-4 rounded-xl border p-3 text-sm ' + (data?.deliveryEnabled ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-200 bg-amber-50 text-amber-900')}>
        {!data ? 'Checking mail delivery status…' : data.deliveryEnabled ? 'Live production notices are eligible for delivery. Brevo webhook events appear only after its custom header and endpoint are configured.' : 'Delivery is off. Local preview notices are never sent, including after a production database copy.'}
      </div>
      <div role="group" aria-label="Mail status filter" className="mt-5 flex flex-wrap gap-2">
        {filters.map(item => <button key={item.label} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)} className={'min-h-10 rounded-xl border px-3 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-[var(--brand)] ' + (filter === item.value ? 'border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_9%,white)] text-[var(--brand)]' : 'border-slate-200 text-slate-600 hover:bg-slate-50')}>{item.label}</button>)}
      </div>
      {error && <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle size={17} className="shrink-0" />{error}</div>}
      {busy && !data ? <div role="status" className="mt-4 h-32 animate-pulse rounded-xl bg-slate-100"><span className="sr-only">Loading mail history</span></div> : null}
      {data && <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
        {data.rows.length ? <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Academy / recipient</th><th className="p-3">Template</th><th className="p-3">Queued (IST)</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
          <tbody>{data.rows.map(row => <tr key={row.id} className="border-t border-slate-100 align-top"><td className="p-3"><strong className="block text-slate-900">{row.tenant?.name ?? 'Company'}</strong><span className="break-all text-slate-600">{row.recipient}</span></td><td className="p-3">{row.template.replaceAll('_', ' ').toLowerCase()}</td><td className="whitespace-nowrap p-3 text-slate-600">{time(row.createdAt)}</td><td className="p-3"><span className={'inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ' + colors[row.status]}>{row.deliveryScope === 'LOCAL_PREVIEW' ? 'Preview only' : row.status === 'RETRY' ? 'Retry scheduled' : row.status === 'UNKNOWN' ? 'Needs review' : row.status === 'SENT' ? 'SMTP accepted' : row.status === 'DELIVERED' ? 'Delivered' : row.status === 'DEFERRED' ? 'Deferred' : row.status === 'BOUNCED' ? 'Delivery failed' : row.status.toLowerCase()}</span>{row.deliveryScope === 'LOCAL_PREVIEW' && <span className="mt-1 block text-xs font-semibold text-slate-500">Local preview - never sent</span>}{(row.status === 'FAILED' || row.status === 'UNKNOWN' || row.status === 'BOUNCED') && row.lastError && <span className="mt-1 block max-w-52 text-xs text-rose-700">{row.lastError}</span>}{row.providerEventAt ? <span className="mt-1 block text-xs text-slate-500">Brevo: {row.providerStatus?.replaceAll('_', ' ')} · {time(row.providerEventAt)} IST</span> : row.status === 'SENT' && row.sentAt && <span className="mt-1 block text-xs text-slate-500">{time(row.sentAt)} IST</span>}</td><td className="p-3">{row.status === 'FAILED' && row.deliveryScope === 'LIVE' ? <ConfirmAction label="Retry" title="Retry this email?" icon={<RefreshCw size={15} />} danger={false} run={() => retry(row)} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 font-medium hover:bg-slate-50">The queued message will be attempted again when company delivery is enabled.</ConfirmAction> : <span className="text-slate-400">—</span>}</td></tr>)}</tbody>
        </table> : <p className="p-8 text-center text-sm text-slate-600">No mail records for this status.</p>}
      </div>}
      {data?.hasMore && <p className="mt-3 text-sm text-slate-600">Showing the latest 50 records. Choose a status to narrow the list.</p>}
    </section>
  );
}
