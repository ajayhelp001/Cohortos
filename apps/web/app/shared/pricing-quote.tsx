'use client';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { api } from './request';
import { Hint, Input, Notice, ValidatedForm } from './feedback';
import { Picker } from './picker';
import { CalendarDays } from 'lucide-react';

type Issue = { type: string; student: string; code: string; recordId: string; started: string | null; ended: string | null; deactivatedAt: string | null };
type Quote = { preview?: {code:string;percent:number;months:number;saved:number;net:number;discounts:number[]}; academy: string; month: string; status: 'READY' | 'BLOCKED'; blockers: string[];
  issues?: Issue[]; issuesLimitedTo?: number;
  daysInMonth: number; daily: { date: string; students: number; plan: string | null }[];
  lines: { plan: string; version: number; studentDays: number; monthlyRatePaise: number; amountPaise: number }[];
  totalPaise: number | null };
const currentMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date());
const money = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const time = (value: string | null, empty = 'Missing') => value ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : empty;
const istDate = (value: string | null) => value ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value)) : '';
function csvCell(value: string | number | null) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function PricingQuote({ academyId, initialMonth }: { academyId?: string; initialMonth?: string }) {
  const [month, setMonth] = useState(() => initialMonth || currentMonth());
  const [offer,setOffer]=useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [closed, setClosed] = useState<{ id: string; amountPaise: number; closedAt: string; offerCode?: string } | null>(null);
  const [invoiceDraft, setInvoiceDraft] = useState<{ id: string; academyName: string; month: string; subtotalPaise: number; currency: string; status: string; createdAt: string; invoiceNumber: string | null; totalPaise: number | null; cgstPaise: number | null; sgstPaise: number | null; igstPaise: number | null; dueOn: string | null; review: { billingDetailsReady: boolean; missing: string[] }; taxPreview: null | { rateBps: number; taxPaise: number; totalPaise: number }; company: null | { legalName: string; address: string; stateCode: string; gstin: string | null; sac: string | null; invoicePrefix: string }; academy: null | { legalName: string; address: string; city: string; state: string; pincode: string; email: string; gstin: string | null } } | null>(null);
  const [confirmDraft, setConfirmDraft] = useState(false);
  const [issueState, setIssueState] = useState('');
  const [issueDue, setIssueDue] = useState('');
  const [issueReference, setIssueReference] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [correcting, setCorrecting] = useState<Issue | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [evidence, setEvidence] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [correctionError, setCorrectionError] = useState('');
  useEffect(() => {
    let live = true;
    setIssueState(''); setIssueDue(''); setIssueReference('');
    setClosed(null); setConfirmClose(false); setInvoiceDraft(null); setConfirmDraft(false);
    const path = academyId ? `company/pricing/closed/${encodeURIComponent(academyId)}` : 'pricing/closed';
    void api<(typeof closed & { closed: true }) | { closed: false }>(`${path}?month=${encodeURIComponent(month)}`).then(row => { if (live) setClosed(row.closed ? row : null); })
      .catch(() => { if (live) setClosed(null); });
    const draftPath = academyId ? `company/invoices/drafts/${encodeURIComponent(academyId)}` : 'invoices/draft';
    void api<({ found: true } & NonNullable<typeof invoiceDraft>) | { found: false }>(`${draftPath}?month=${encodeURIComponent(month)}`)
      .then(row => { if (live) setInvoiceDraft(row.found ? row : null); })
      .catch(() => { if (live) setInvoiceDraft(null); });
    return () => { live = false; };
  }, [academyId, month]);
  async function closeMonth() {
    if (!academyId || !quote || quote.status !== 'READY') return;
    setBusy(true); setError('');
    try {
      const result = await api<{ id: string; amountPaise: number; closedAt: string }>(`company/pricing/close/${encodeURIComponent(academyId)}`, 'POST',
        { month, ...(offer.trim() ? { offer: offer.trim() } : {}) });
      setClosed(result); setConfirmClose(false); toast.success('Monthly basis saved');
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  async function prepareDraft() {
    if (!academyId || !closed || invoiceDraft) return;
    setBusy(true); setError('');
    try {
      const row = await api<NonNullable<typeof invoiceDraft>>(`company/invoices/drafts/${encodeURIComponent(academyId)}`, 'POST', { month });
      setInvoiceDraft(row); setConfirmDraft(false); toast.success('Invoice review draft prepared');
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  async function issueInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!academyId || !invoiceDraft || invoiceDraft.status !== 'REVIEW') return;
    setBusy(true); setError('');
    try {
      await api(`company/invoices/issue/${encodeURIComponent(academyId)}`, 'POST', { month, recipientStateCode: issueState, dueOn: issueDue, taxApprovalReference: issueReference.trim() });
      const row = await api<{ found: true } & NonNullable<typeof invoiceDraft>>(`company/invoices/drafts/${encodeURIComponent(academyId)}?month=${encodeURIComponent(month)}`);
      setInvoiceDraft(row); toast.success('Invoice issued');
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  function beginCorrection(issue: Issue) {
    setCorrecting(issue); setStartDate(istDate(issue.started)); setEndDate(istDate(issue.ended ?? issue.deactivatedAt));
    setEvidence(''); setReason(''); setCorrectionError('');
  }
  async function saveCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!academyId || !correcting) return;
    if (correcting.type === 'Active student without open period' && endDate) { setCorrectionError('An active student needs an open enrollment period.'); return; }
    setSaving(true); setCorrectionError('');
    try {
      const payload = correcting.type === 'Active student without open period'
        ? { kind: 'missing-period', recordId: correcting.recordId, startedOn: startDate, evidenceReference: evidence.trim(), reason: reason.trim() }
        : { kind: 'period', recordId: correcting.recordId, expectedStartedAt: correcting.started, expectedEndedAt: correcting.ended,
            startedOn: startDate, endedOn: endDate || null, evidenceReference: evidence.trim(), reason: reason.trim() };
      await api(`company/pricing/enrollment-corrections/${encodeURIComponent(academyId)}`, 'POST', payload);
      setCorrecting(null); toast.success('Enrollment history corrected'); await load();
    } catch (cause) { setCorrectionError((cause as Error).message); }
    finally { setSaving(false); }
  }
  async function load() {
    setBusy(true); setError(''); setQuote(null);
    try { setQuote(await api<Quote>(`${academyId ? `company/pricing/quote/${encodeURIComponent(academyId)}` : 'pricing/quote'}?month=${encodeURIComponent(month)}${offer.trim()?'&offer='+encodeURIComponent(offer.trim()):''}`)); }
    catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  function downloadDaily() {
    if (!quote?.daily.length) return;
    const columns = ['Date (IST)', 'Enrolled students', 'Plan'];
    const csv = [columns, ...quote.daily.map(day => [day.date, day.students, day.plan])]
      .map(row => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `cohortos-quote-daily-${quote.month}.csv`;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="font-display text-lg font-semibold text-slate-950">Monthly pricing quote</h3><p className="mt-1 text-sm text-slate-600">Read-only estimate from IST enrollment days. This does not create an invoice.</p></div>
      <fieldset disabled={busy||saving} className="flex min-w-0 flex-wrap items-end gap-2">
        <label className="w-full text-sm font-medium sm:w-48">Offer code (optional)
          <Input name="quoteOffer" value={offer} maxLength={32} placeholder="Enter one code" onChange={e=>{setOffer(e.target.value.toUpperCase()); setQuote(null); setError(''); setCorrecting(null);}} className="mt-1 block min-h-10 w-full rounded-xl border border-slate-300 px-3 focus:ring-2 focus:ring-[var(--brand)]"/>
        </label>
        <div className="text-sm font-medium text-slate-800"><span id="quote-month-label">Month</span><Picker month value={month} choose={value => { setMonth(value); setQuote(null); setError(''); setCorrecting(null); }}>{trigger => <button type="button" {...trigger} aria-labelledby="quote-month-label" className="mt-1 flex min-h-10 min-w-44 items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm hover:border-[var(--brand)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--brand)]/20"><span>{new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))}</span><CalendarDays size={17} className="text-slate-500" /></button>}</Picker></div><button type="button" onClick={() => void load()} disabled={busy || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Calculating…' : 'Calculate quote'}</button></fieldset></div>
    {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {closed && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"><strong>Closed monthly basis · {money(closed.amountPaise)}</strong><p className="mt-1">Saved {time(closed.closedAt)}. This snapshot is retained for invoice preparation.</p></div>}
    {invoiceDraft && <section className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white text-sm shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Subscription invoice preview · {invoiceDraft.month}</p><h4 className="mt-1 text-base font-semibold text-slate-950">{invoiceDraft.academyName}</h4><p className="mt-1 text-xs text-slate-600">Draft {invoiceDraft.id} · Prepared {time(invoiceDraft.createdAt)}</p></div><span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">{invoiceDraft.status === 'ISSUED' ? 'Issued' : 'Review only'}</span></div><div className="grid gap-4 p-4 md:grid-cols-2"><div className="rounded-xl border border-slate-200 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Billed by</p>{invoiceDraft.company ? <><p className="mt-1 font-semibold">{invoiceDraft.company.legalName}</p><p className="mt-1 whitespace-pre-line text-slate-600">{invoiceDraft.company.address}</p><p className="mt-1 text-slate-600">State code {invoiceDraft.company.stateCode} · Prefix {invoiceDraft.company.invoicePrefix}</p>{invoiceDraft.company.gstin && <p className="mt-1 break-all text-slate-600">GSTIN {invoiceDraft.company.gstin}</p>}{invoiceDraft.company.sac && <p className="text-slate-600">SAC {invoiceDraft.company.sac}</p>}</> : <p className="mt-1 text-amber-800">Company billing details were not configured when this draft was created.</p>}</div><div className="rounded-xl border border-slate-200 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Billed to</p>{invoiceDraft.academy ? <><p className="mt-1 font-semibold">{invoiceDraft.academy.legalName}</p><p className="mt-1 text-slate-600">{invoiceDraft.academy.address}, {invoiceDraft.academy.city}, {invoiceDraft.academy.state} {invoiceDraft.academy.pincode}</p><p className="mt-1 break-all text-slate-600">{invoiceDraft.academy.email}</p>{invoiceDraft.academy.gstin && <p className="mt-1 break-all text-slate-600">GSTIN {invoiceDraft.academy.gstin}</p>}</> : <p className="mt-1 text-amber-800">Academy billing profile was not available when this draft was created.</p>}</div><div className="rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-2"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Subscription charge · {invoiceDraft.month}</p><div className="mt-2 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-slate-600">Amount before tax</p><p className="mt-1 text-2xl font-semibold text-slate-950">{money(invoiceDraft.subtotalPaise)}</p></div><p className="max-w-sm text-xs leading-5 text-slate-600">{invoiceDraft.taxPreview ? `Estimated GST ${money(invoiceDraft.taxPreview.taxPaise)} at ${(invoiceDraft.taxPreview.rateBps / 100).toFixed(2)}% · Estimated total ${money(invoiceDraft.taxPreview.totalPaise)}` : 'Tax not calculated'} · {invoiceDraft.invoiceNumber ?? 'Invoice number not assigned'} · No payment collected</p></div></div></div></section>}
    {invoiceDraft?.status === 'REVIEW' && <div className={`mt-3 rounded-xl border p-4 text-sm ${invoiceDraft.review.billingDetailsReady ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}><p className="font-semibold">{invoiceDraft.review.billingDetailsReady ? 'Billing details ready for tax review' : 'Billing details need review'}</p>{invoiceDraft.review.missing.map(item => <p key={item} className="mt-1">{item}</p>)}<p className="mt-2 text-xs">Tax treatment, invoice serial and issue approval are still pending.</p></div>}
    {invoiceDraft?.status === 'ISSUED' && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"><p className="font-semibold">Issued invoice {invoiceDraft.invoiceNumber}</p><p className="mt-1">Due {invoiceDraft.dueOn} · Total {money(invoiceDraft.totalPaise ?? 0)}</p><p className="mt-1">CGST {money(invoiceDraft.cgstPaise ?? 0)} · SGST {money(invoiceDraft.sgstPaise ?? 0)} · IGST {money(invoiceDraft.igstPaise ?? 0)}</p></div>}
    {academyId && invoiceDraft?.status === 'REVIEW' && <ValidatedForm onSubmit={issueInvoice} className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-3"><div className="sm:col-span-3"><h4 className="font-semibold">Issue subscription invoice</h4><p className="mt-1 text-slate-600">Confirm recipient state and accountant approval before assigning a permanent invoice number.</p></div><label>Recipient state code<Input name="recipientStateCode" required pattern="[0-9]{2}" maxLength={2} value={issueState} onChange={e => setIssueState(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 08" className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]"/><Hint name="recipientStateCode"/></label><label>Due date<Input name="dueOn" type="date" required value={issueDue} onChange={e => setIssueDue(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3"/><Hint name="dueOn"/></label><label>Tax approval reference<Input name="taxApprovalReference" required minLength={8} maxLength={120} value={issueReference} onChange={e => setIssueReference(e.target.value)} placeholder="Accountant approval reference" className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]"/><Hint name="taxApprovalReference"/></label><button type="submit" disabled={busy || !invoiceDraft.review.billingDetailsReady || !invoiceDraft.taxPreview} className="min-h-11 rounded-xl bg-[var(--brand)] px-4 font-semibold text-[var(--ink)] disabled:opacity-50 sm:col-span-3 sm:justify-self-start">{busy ? 'Issuing…' : 'Issue invoice'}</button></ValidatedForm>}
    {academyId && closed && !invoiceDraft && <div className="mt-3 rounded-xl border border-slate-200 p-4 text-sm"><p className="font-semibold">Prepare invoice review draft</p><p className="mt-1 text-slate-600">This copies the closed basis for billing review. It does not issue an invoice.</p>{confirmDraft ? <div className="mt-3 flex gap-2"><button type="button" disabled={busy} onClick={() => void prepareDraft()} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 font-semibold text-[var(--ink)] disabled:opacity-50">Confirm draft</button><button type="button" onClick={() => setConfirmDraft(false)} className="min-h-10 rounded-xl border border-slate-300 px-4">Cancel</button></div> : <button type="button" onClick={() => setConfirmDraft(true)} className="mt-3 min-h-10 rounded-xl border border-slate-300 px-4 font-semibold">Prepare draft</button>}</div>}
    {academyId && quote?.status === 'READY' && !closed && month < currentMonth() && <div className="mt-4 rounded-xl border border-slate-200 p-4 text-sm"><p className="font-semibold">Close this completed month</p><p className="mt-1 text-slate-600">The server recalculates the basis before saving it. Check the daily counts and any offer first.</p>{confirmClose ? <div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void closeMonth()} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 font-semibold text-[var(--ink)] disabled:opacity-50">{busy ? 'Saving…' : 'Confirm close'}</button><button type="button" onClick={() => setConfirmClose(false)} className="min-h-10 rounded-xl border border-slate-300 px-4">Cancel</button></div> : <button type="button" onClick={() => setConfirmClose(true)} className="mt-3 min-h-10 rounded-xl border border-slate-300 px-4 font-semibold">Review and close month</button>}</div>}
    {quote && <div className="mt-4 space-y-3"><div className={`rounded-xl border p-4 ${quote.status === 'BLOCKED' ? 'border-amber-200 bg-amber-50' : 'border-indigo-100 bg-indigo-50/50'}`}><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{quote.academy} · {quote.month} · {quote.daysInMonth} days</p><p className="mt-1 text-xl font-semibold text-slate-950">{quote.status === 'READY' && quote.totalPaise !== null ? money(quote.totalPaise) : 'Quote needs review'}</p>{quote.blockers.map(reason => <p key={reason} className="mt-1 text-sm text-amber-900">{reason}</p>)}</div>
      {quote.status==='READY' && <div className="grid gap-3 rounded-xl border border-slate-200 p-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
        <div>Student-days<strong className="block text-lg">{quote.daily.reduce((sum,d)=>sum+d.students,0).toLocaleString('en-IN')}</strong></div>
        <div>Average students<strong className="block text-lg">{(quote.daily.reduce((sum,d)=>sum+d.students,0)/quote.daysInMonth).toLocaleString('en-IN',{maximumFractionDigits:2})}</strong></div>
        {quote.preview && <>
          <div className="text-emerald-800">Savings ({quote.preview.percent}%)<strong className="block text-lg">{money(quote.preview.saved)}</strong></div>
          <div>After discount, before tax<strong className="block text-lg">{money(quote.preview.net)}</strong></div>
          <p className="col-span-full break-words border-t pt-3 text-xs leading-5 text-slate-600">{quote.preview.code} · {quote.preview.months} discounted month(s). Simulation using today’s offer on the selected month’s eligible charges. No redemption or change to billing.</p>
        </>}
      </div>}
      {quote.lines.length > 0 && <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[540px] text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Plan version</th><th className="p-3">Student-days</th><th className="p-3">Monthly rate</th><th className="p-3 text-right">Base charge</th>{quote.preview&&<th className="p-3 text-right">Savings</th>}</tr></thead><tbody>{quote.lines.map((line,index) => <tr key={`${line.plan}-${line.version}`} className="border-t border-slate-200"><td className="p-3">{line.plan} v{line.version}</td><td className="p-3">{line.studentDays}</td><td className="p-3">{money(line.monthlyRatePaise)}</td><td className="p-3 text-right font-semibold">{money(line.amountPaise)}</td>{quote.preview&&<td className="p-3 text-right">{money(quote.preview.discounts[index])}</td>}</tr>)}</tbody></table></div>}
      {!!quote.issues?.length && <section className="rounded-xl border border-amber-200 bg-amber-50/50 p-3"><h4 className="font-semibold text-slate-950">Enrollment records to review</h4><p className="mt-1 text-xs text-slate-600">Showing up to {quote.issuesLimitedTo ?? 20} records per issue. Confirm dates from admission and withdrawal evidence before changing history.</p><div className="mt-3 divide-y divide-amber-200">{quote.issues.map(issue => <div key={`${issue.type}-${issue.recordId}`} className="flex flex-wrap items-center justify-between gap-1 py-2 text-sm"><span className="font-medium">{issue.student} · {issue.code}</span><span className="text-amber-900">{issue.type}</span><span className="basis-full text-xs text-slate-600">Started {time(issue.started)} · Ended {time(issue.ended, 'Open')}{issue.deactivatedAt && ` · Deactivated ${time(issue.deactivatedAt)}`}</span><span className="basis-full break-all text-xs text-slate-600">Record {issue.recordId}</span>{academyId && <button type="button" onClick={() => beginCorrection(issue)} className="mt-1 min-h-9 rounded-lg border border-amber-300 bg-white px-3 font-semibold text-slate-900 hover:bg-amber-50">Review correction</button>}</div>)}</div></section>}
      {academyId && correcting && <section className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"><h4 className="font-semibold">Correct enrollment history · {correcting.student}</h4><p className="mt-1 text-sm text-slate-600">Confirm dates from the source record. A reason and evidence reference are saved in the audit trail.</p><ValidatedForm onSubmit={saveCorrection} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Admission date (IST)<Input name="startedOn" type="date" required value={startDate} onChange={event => setStartDate(event.target.value)} className="mt-1 block h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 shadow-sm outline-none transition focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] sm:text-sm" /><Hint name="startedOn" /></label>{correcting.type !== 'Active student without open period' && <label className="text-sm font-medium">Withdrawal date (IST)<Input name="endedOn" type="date" value={endDate} onChange={event => setEndDate(event.target.value)} className="mt-1 block h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 shadow-sm outline-none transition focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] sm:text-sm" /><Hint name="endedOn" /></label>}<label className="text-sm font-medium">Evidence reference<Input name="evidenceReference" required minLength={8} maxLength={120} value={evidence} onChange={event => setEvidence(event.target.value)} placeholder="Admission form or signed withdrawal reference" className="mt-1 block h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 shadow-sm outline-none transition focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] sm:text-sm" /><Hint name="evidenceReference" /></label><label className="text-sm font-medium sm:col-span-2">Reason<textarea name="reason" required minLength={20} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} placeholder="Explain why the stored enrollment history needs this correction" className="mt-1 min-h-24 w-full rounded-xl border border-slate-300 bg-white p-3 text-base font-normal text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] sm:text-sm" /><Hint name="reason" /></label>{correctionError && <div className="sm:col-span-2"><Notice>{correctionError}</Notice></div>}<div className="flex flex-wrap gap-2 sm:col-span-2"><button type="submit" disabled={saving} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save audited correction'}</button><button type="button" onClick={() => setCorrecting(null)} className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold">Cancel</button></div></ValidatedForm></section>}
      {quote.daily.length > 0 && <details className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">View daily student counts</summary><div className="mt-3 grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">{quote.daily.map(day => <div key={day.date} className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"><span>{day.date}</span><span>{day.students} students</span></div>)}</div><button type="button" onClick={downloadDaily} className="mt-3 min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold hover:bg-slate-50">Download daily CSV</button></details>}
    </div>}
  </section>;
}
