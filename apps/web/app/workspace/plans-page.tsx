'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { planFeatureLabels as labels } from '../shared/plan-labels';
import { PricingQuote } from '../shared/pricing-quote';
import { CompanyBillingProfile } from '../shared/company-billing-profile';

type State = 'INCLUDED' | 'ELIGIBLE' | 'OPTIONAL' | 'PREVIEW_ONLY' | 'BLOCKED';
type Code = 'BASIC' | 'STANDARD' | 'PREMIUM';
type Feature = { featureKey: string; state: State };
type Version = { id: string; version: number; name: string; status: 'DRAFT' | 'PUBLISHED' | 'RETIRED'; publicDescription: string; monthlyRatePaise: number | null; publishedAt: string | null; entitlements: Feature[] };
type Plan = { id: string; code: Code; versions: Version[] };
type Academy = { id: string; name: string; slug: string; active: boolean; assignmentLapsed: boolean; assignment: null | { effectiveFrom: string; planVersion: { version: number; name: string; status: string; plan: { code: Code } } } };
const codes: Code[] = ['BASIC', 'STANDARD', 'PREMIUM'];
type MatrixRow = { featureKey: string; states: Record<Code, State>; ownerSwitchable: boolean };
const stateLabel: Record<State, string> = { INCLUDED: 'Included', ELIGIBLE: 'Eligible', OPTIONAL: 'Optional', PREVIEW_ONLY: 'Preview only', BLOCKED: 'Unavailable' };
const button = 'min-h-10 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
const rateText = (paise: number | null) => paise === null ? '' : (paise / 100).toFixed(2);
function ratePaise(value: string): number | null | undefined {
  const input = value.trim();
  if (!input) return null;
  if (!/^(0|[1-9]\d{0,6})(\.\d{1,2})?$/.test(input)) return undefined;
  const [rupees, fraction = ''] = input.split('.');
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
  return paise >= 1 && paise <= 100000000 ? paise : undefined;
}

export default function PlansPage() {
  const [rows, setRows] = useState<Plan[]>([]);
  const [featureRows, setFeatureRows] = useState<MatrixRow[]>([]);
  const [academies, setAcademies] = useState<Academy[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [academySearch, setAcademySearch] = useState('');
  const [academyReload, setAcademyReload] = useState(0);
  const academyRequest = useRef(0);
  const [loadingAcademies, setLoadingAcademies] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [assigning, setAssigning] = useState<Academy | null>(null);
  const [quoteAcademy, setQuoteAcademy] = useState<Academy | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState<{ tenantId: string; month: string; academyName: string } | null>(null);
  const [targetVersion, setTargetVersion] = useState('');
  const [reason, setReason] = useState('');
  const [selected, setSelected] = useState<Code>('BASIC');
  const [name, setName] = useState('Basic');
  const [description, setDescription] = useState('');
  const [rate, setRate] = useState('');
  const [editedFeatures, setEditedFeatures] = useState<Record<string, State>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<Code | null>(null);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => { const [plans, catalogue] = await Promise.all([api<Plan[]>('company/plans'), api<{ features: MatrixRow[] }>('company/plans/matrix')]); setRows(plans); setFeatureRows(catalogue.features); }, []);
  useEffect(() => { void refresh().catch(e => setError((e as Error).message)).finally(() => setLoading(false)); }, [refresh]);
  useEffect(() => { const request = ++academyRequest.current; setLoadingAcademies(true); setAcademies([]); setNextCursor(null); const timer = setTimeout(() => { void api<{items: Academy[]; nextCursor: string | null}>(`company/plans/assignments?search=${encodeURIComponent(academySearch)}`)
    .then(page => { if (request === academyRequest.current) { setAcademies(page.items); setNextCursor(page.nextCursor); } }).catch(e => { if (request === academyRequest.current) setError((e as Error).message); }).finally(() => { if (request === academyRequest.current) setLoadingAcademies(false); }); }, 250);
    return () => { academyRequest.current++; clearTimeout(timer); }; }, [academySearch, academyReload]);
  const plan = rows.find(row => row.code === selected);
  const draft = plan?.versions.find(version => version.status === 'DRAFT');
  const published = plan?.versions.find(version => version.status === 'PUBLISHED');
  useEffect(() => { const row = rows.find(item => item.code === selected)?.versions[0];
    setName(row?.name || selected[0] + selected.slice(1).toLowerCase()); setDescription(row?.publicDescription || '');
    setRate(rateText(row?.monthlyRatePaise ?? null));
  }, [rows, selected]);
  useEffect(() => {
    const version = rows.find(item => item.code === selected)?.versions[0];
    setEditedFeatures(Object.fromEntries(version?.entitlements.map(item => [item.featureKey, item.state]) ?? []));
  }, [rows, selected]);
  async function save() {
    if (busy || !featureRows.length) return;
    const monthlyRatePaise = ratePaise(rate);
    if (monthlyRatePaise === undefined) { setError('Enter a monthly rate from ₹0.01 to ₹10,00,000 with at most two decimal places.'); document.getElementById('plan-monthly-rate')?.focus(); return; }
    setBusy(true); setError('');
    try {
      const entitlements = featureRows.map(({ featureKey, states }) => ({ featureKey, state: editedFeatures[featureKey] ?? states[selected] }));
      await api(`company/plans/${selected}/drafts${draft ? '/' + draft.version : ''}`, draft ? 'PATCH' : 'POST', { name, publicDescription: description, monthlyRatePaise, entitlements });
      toast.success(draft ? 'Draft updated' : 'Plan draft created'); await refresh();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function publish() {
    if (!draft || busy) return;
    setBusy(true); setError('');
    try { await api(`company/plans/${selected}/drafts/${draft.version}/publish`, 'POST', { name: draft.name, publicDescription: draft.publicDescription, monthlyRatePaise: draft.monthlyRatePaise, entitlements: draft.entitlements.map(({ featureKey, state }) => ({ featureKey, state })) }); setConfirmPublish(false);
      toast.success('Plan version published'); await refresh();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function assign() {
    if (!assigning || !targetVersion || reason.trim().length < 8 || busy) return;
    setBusy(true); setError('');
    try { await api(`company/plans/assignments/${assigning.id}`, 'POST', { planVersionId: targetVersion, reason: reason.trim() });
      toast.success(`${assigning.name} plan updated`); setAssigning(null); setTargetVersion(''); setReason(''); setAcademyReload(value => value + 1);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function moreAcademies() {
    if (!nextCursor || loadingMore || loadingAcademies) return;
    const request = academyRequest.current;
    setLoadingMore(true);
    try { const page = await api<{items: Academy[]; nextCursor: string | null}>(`company/plans/assignments?search=${encodeURIComponent(academySearch)}&cursor=${encodeURIComponent(nextCursor)}`);
      if (request === academyRequest.current) { setAcademies(current => [...current, ...page.items]); setNextCursor(page.nextCursor); }
    } catch (e) { if (request === academyRequest.current) setError((e as Error).message); }
    finally { setLoadingMore(false); }
  }
  const publishedVersions = rows.flatMap(row => row.versions.filter(version => version.status === 'PUBLISHED').map(version => ({ ...version, code: row.code })));
  const sourceVersion = draft ?? published;
  const unsavedFeatures = featureRows.some(({featureKey, states}) =>
    (editedFeatures[featureKey] ?? states[selected]) !==
    (sourceVersion?.entitlements.find(item => item.featureKey === featureKey)?.state ?? states[selected]));
  const unsavedCopy = !!sourceVersion && (name !== sourceVersion.name || description !== sourceVersion.publicDescription || ratePaise(rate) !== sourceVersion.monthlyRatePaise);
  const matrixStatus = unsavedFeatures || unsavedCopy ? 'Unsaved changes' : draft ? `Draft v${draft.version}` : published ? `Published v${published.version}` : 'Default matrix';
  function selectPlan(code: Code) {
    if (code === selected) return;
    if (unsavedFeatures || unsavedCopy) { setPendingPlan(code); return; }
    setSelected(code); setError('');
  }
  return <div className="space-y-5">
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-lg font-semibold text-slate-950">Plan catalogue</h2>
      <p className="mt-1 text-sm text-slate-600">Manage the approved features for each plan. Published versions stay in the history.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">Company Owner only</span></div>
      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Plans">{codes.map(code => <button key={code} type="button" role="tab" aria-selected={selected === code} onClick={() => selectPlan(code)} className={selected === code ? 'min-h-10 rounded-xl bg-[var(--brand)] px-5 text-sm font-semibold text-white' : button}>{code[0] + code.slice(1).toLowerCase()}</button>)}</div>
      {error && <div className="mt-4 flex flex-wrap items-center gap-3"><Notice>{error}</Notice><button type="button" className={button} onClick={() => { setError(''); setLoading(true); setAcademyReload(value => value + 1); void refresh().catch(e => setError((e as Error).message)).finally(() => setLoading(false)); }}>Retry loading</button></div>}
      {loading && <p role="status" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">Loading plan catalogue…</p>}
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-base text-slate-950">{selected[0] + selected.slice(1).toLowerCase()}</strong><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700">{draft ? `Draft v${draft.version}` : published ? `Published v${published.version}` : 'No version yet'}</span></div><p className="mt-1 text-sm text-slate-600">{selected === 'BASIC' ? 'Core academy operations with a preview of online tests.' : selected === 'STANDARD' ? 'Core operations with online tests and eligible messaging.' : 'Full approved catalogue with domain and mini website support.'}</p></div>
          <div><label htmlFor="plan-name" className="mb-1 block text-sm font-medium">Plan name</label><input id="plan-name" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="Enter plan name" className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-indigo-100" /></div>
          <div><label htmlFor="plan-description" className="mb-1 block text-sm font-medium">Public description</label><textarea id="plan-description" value={description} onChange={e => setDescription(e.target.value)} maxLength={1000} placeholder="Describe this plan for academies" rows={4} className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-indigo-100" /></div>
          <div><label htmlFor="plan-monthly-rate" className="mb-1 block text-sm font-medium">Monthly rate per student (₹)</label><input id="plan-monthly-rate" value={rate} onChange={e => setRate(e.target.value)} inputMode="decimal" autoComplete="off" placeholder="e.g. 299.00" aria-describedby="plan-rate-hint" className="min-h-11 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-indigo-100" /><p id="plan-rate-hint" className="mt-1 text-xs text-slate-600">Leave blank until pricing is approved. An unpriced plan cannot produce a subscription quote.</p></div>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void save()} disabled={busy || !name.trim()} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white disabled:opacity-50">{draft ? 'Save draft' : 'Create draft'}</button><button type="button" onClick={() => setConfirmPublish(true)} disabled={busy || !draft || unsavedFeatures || unsavedCopy} className={button}>Review &amp; publish</button></div>
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">Publishing updates the catalogue. Existing academies keep their access until a plan is explicitly assigned.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><h3 className="font-semibold">Version history</h3>{!plan?.versions.length ? <p className="mt-3 text-sm text-slate-600">No versions yet.</p> : <div className="mt-3 space-y-2">{plan.versions.map(v => <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 [overflow-wrap:anywhere] rounded-lg border border-slate-200 bg-white p-3 text-sm"><span><strong>{v.name}</strong> · v{v.version}<span className="block text-xs text-slate-500">{v.monthlyRatePaise === null ? 'Price pending' : `₹${rateText(v.monthlyRatePaise)} per student / month`} · {v.publishedAt ? new Date(v.publishedAt).toLocaleString('en-IN') : 'Not published'}</span></span><span className={v.status === 'PUBLISHED' ? 'rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700' : 'rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700'}>{v.status.toLowerCase()}</span></div>)}</div>}</div>
      </div>
    </div>
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-lg font-semibold">Approved feature matrix</h2><span className={unsavedFeatures || unsavedCopy ? 'rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800' : 'text-xs text-slate-500'}>{matrixStatus}</span></div>
      <p className="mt-1 text-sm text-slate-600">Switching a supported feature off affects an academy only after this draft is published and assigned. Other features follow the approved package. Provider eligibility still requires the academy’s verified connection.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{featureRows.map(({ featureKey: feature, states, ownerSwitchable }) => {
        const state = editedFeatures[feature] ?? states[selected];
        return <div key={feature} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-3 text-sm">
          <span className="font-medium">{labels[feature]}</span>
          {ownerSwitchable && !(feature === 'ONLINE_TESTS' && selected === 'BASIC') ? <button type="button" aria-label={`${labels[feature]}: ${stateLabel[state]}. Toggle access`} aria-pressed={state !== 'BLOCKED'}
            onClick={() => setEditedFeatures(current => ({...current, [feature]: state === 'BLOCKED' ? states[selected] : 'BLOCKED'}))}
            className={state === 'BLOCKED' ? 'min-h-9 rounded-full border border-slate-300 bg-slate-100 px-3 text-xs font-semibold text-slate-700' : 'min-h-9 rounded-full border border-[var(--brand)] bg-indigo-50 px-3 text-xs font-semibold text-[var(--brand)]'}>
            {stateLabel[state]} · {state === 'BLOCKED' ? 'Off' : 'On'}
          </button> : <span className={state === 'BLOCKED' ? 'text-slate-500' : 'text-indigo-700'}>{stateLabel[state]}</span>}
        </div>;
      })}</div>
    </div>
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-lg font-semibold">Academy plans</h2><p className="mt-1 text-sm text-slate-600">Assign a published version to an academy. Existing records stay available when features change.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{academies.length} shown</span></div><label htmlFor="academy-plan-search" className="mt-5 block text-sm font-medium">Find academy</label><input id="academy-plan-search" value={academySearch} onChange={e => setAcademySearch(e.target.value)} placeholder="Search name or academy code" className="mt-1 min-h-11 w-full max-w-md rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-indigo-100" /><div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">{!loadingAcademies && academies.map(academy => <div key={academy.id} className="flex flex-wrap items-center gap-3 p-3 sm:p-4"><div className="min-w-0 basis-full [overflow-wrap:anywhere] sm:flex-1"><p className="font-semibold text-slate-950">{academy.name}</p><p className="text-xs text-slate-500">/{academy.slug}</p></div><span className={academy.assignmentLapsed ? 'rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800' : 'rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700'}>{academy.assignment ? `${academy.assignment.planVersion.name} v${academy.assignment.planVersion.version}` : academy.assignmentLapsed ? 'Plan lapsed - action needed' : 'No plan assigned'}</span><button type="button" disabled={loadingAcademies || !publishedVersions.length} onClick={() => { setAssigning(academy); setTargetVersion(''); setReason(''); setError(''); }} className={button}>{academy.assignment ? 'Change plan' : 'Assign plan'}</button></div>)}{!loadingAcademies && !academies.length && <p className="p-4 text-sm text-slate-500">No matching academies.</p>}</div>{loadingAcademies && <p role="status" className="p-4 text-sm text-slate-600">Loading academies…</p>}{nextCursor && <button type="button" disabled={loadingAcademies || loadingMore} onClick={() => void moreAcademies()} className="mt-4 min-h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold hover:bg-slate-50">{loadingMore ? "Loading more…" : "Load more academies"}</button>}</div>
    <CompanyBillingProfile />
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="font-display text-lg font-semibold">Review monthly quote</h2><p className="mt-1 text-sm text-slate-600">Select an academy to calculate its read-only enrollment estimate.</p><div className="mt-3 flex flex-wrap gap-2">{academies.map(academy => <button key={academy.id} type="button" onClick={() => { setQuoteAcademy(academy); setInvoiceOpen(null); }} className={quoteAcademy?.id === academy.id ? 'min-h-10 rounded-xl bg-[var(--brand)] px-3 text-sm font-semibold text-white' : button}>{academy.name}</button>)}</div>{quoteAcademy && <div className="mt-4"><PricingQuote key={quoteAcademy.id} academyId={quoteAcademy.id} /></div>}</section>
    <InvoiceRegister onOpen={row => { setInvoiceOpen(row); setQuoteAcademy(null); }} />
    {invoiceOpen && <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-display text-lg font-semibold">Invoice draft preview</h2><p className="text-sm text-slate-600">{invoiceOpen.academyName} · {invoiceOpen.month}</p></div><button type="button" onClick={() => setInvoiceOpen(null)} className={button}>Back to invoice list</button></div><PricingQuote key={`${invoiceOpen.tenantId}-${invoiceOpen.month}`} academyId={invoiceOpen.tenantId} initialMonth={invoiceOpen.month} /></section>}
    {confirmPublish && draft && <PublishPreview draft={draft} busy={busy} error={error} cancel={() => { setConfirmPublish(false); setError(""); }} publish={publish} />}
    {pendingPlan && <DiscardPlanChanges target={pendingPlan} cancel={() => setPendingPlan(null)} discard={() => { setSelected(pendingPlan); setPendingPlan(null); setError(''); }} />}
    {assigning && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setAssigning(null); }}><div role="dialog" aria-modal="true" aria-labelledby="assign-title" className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"><div><h2 id="assign-title" className="text-lg font-semibold">Assign plan to {assigning.name}</h2><p className="mt-1 text-sm text-slate-600">Current: {assigning.assignment ? `${assigning.assignment.planVersion.name} v${assigning.assignment.planVersion.version}` : assigning.assignmentLapsed ? 'Plan lapsed - restricted actions paused' : 'No plan assigned'}. The new plan applies immediately to new restricted actions.</p></div><div><SelectField key={assigning.id} name="planVersionId" label="Published plan version" placeholder="Choose a plan" options={publishedVersions.map(version => ({ value: version.id, label: `${version.name} · ${version.code} v${version.version}` }))} onValueChange={setTargetVersion} /></div><div><label htmlFor="plan-reason" className="mb-1 block text-sm font-medium">Reason for change</label><textarea id="plan-reason" value={reason} onChange={e => setReason(e.target.value)} maxLength={500} rows={3} placeholder="Record why this plan is being assigned" className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm focus:border-[var(--brand)] focus:ring-4 focus:ring-indigo-100" /></div>{error && <Notice>{error}</Notice>}<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setAssigning(null)} className={button}>Cancel</button><button type="button" disabled={busy || !targetVersion || reason.trim().length < 8} onClick={() => void assign()} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white disabled:opacity-50">Confirm assignment</button></div></div></div>}
  </div>;
}

function PublishPreview({draft, busy, error, cancel, publish}: {
  draft: Version; busy: boolean; error: string; cancel: () => void; publish: () => Promise<void>;
}) {
  const {dialog, dismiss, motion} = useDialogMotion();
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.body.style.overflow;
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => { node.close(); document.body.style.overflow = previous; };
  }, [dialog]);
  function close() { if (!busy) dismiss(cancel); }
  return <dialog ref={dialog} aria-labelledby="publish-title" onCancel={event => { event.preventDefault(); close(); }}
    className={motion + 'm-auto w-[calc(100%-2rem)] max-w-2xl rounded-2xl bg-white text-slate-950 shadow-xl backdrop:bg-slate-950/40'}>
    <div className="flex max-h-[85dvh] flex-col">
      <header className="border-b p-4 sm:px-6">
        <p className="text-xs font-semibold text-[var(--brand)]">Draft v{draft.version}</p>
        <h2 id="publish-title" className="text-lg font-semibold">Review before publishing</h2>
      </header>
      <section className="min-h-0 overflow-y-auto overscroll-contain p-4 [overflow-wrap:anywhere] sm:p-6">
        <h3 className="text-xl font-semibold">{draft.name}</h3>
        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{draft.publicDescription || 'No public description'}</p>
        <p className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm font-semibold text-slate-900">{draft.monthlyRatePaise === null ? 'Price pending · no subscription quote available' : `₹${rateText(draft.monthlyRatePaise)} per student / month`}</p>
        <dl className="my-4 grid gap-2 sm:grid-cols-2">{draft.entitlements.map(item =>
          <div key={item.featureKey} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm">
            <dt>{labels[item.featureKey]}</dt><dd className="font-semibold">{stateLabel[item.state]}</dd>
          </div>)}</dl>
        <p className="text-sm text-slate-600">Published versions are locked. Existing academies keep their assigned version.</p>
      </section>
      <footer className="border-t p-4">
        {error && <Notice>{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={close} className={button}>Cancel</button>
          <button type="button" disabled={busy} onClick={() => void publish()} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Publishing…' : 'Publish version'}</button>
        </div>
      </footer>
    </div>
  </dialog>;
}

function InvoiceRegister({ onOpen }: { onOpen: (row: { tenantId: string; month: string; academyName: string }) => void }) {
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<{ id: string; tenantId: string; academyName: string; month: string; subtotalPaise: number; status: string; createdAt: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; const timer = setTimeout(() => { setLoading(true); setError('');
    api<{ items: typeof rows }>(`company/invoices/drafts?search=${encodeURIComponent(search.trim())}`).then(result => { if (active) setRows(result.items); })
      .catch(cause => { if (active) setError((cause as Error).message); }).finally(() => { if (active) setLoading(false); });
  }, 200); return () => { active = false; clearTimeout(timer); }; }, [search]);
  const searchField = 'mt-1 block h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] sm:text-sm';
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-lg font-semibold">Invoice drafts</h2><p className="mt-1 text-sm text-slate-600">Review drafts created from a closed monthly billing period.</p></div><label className="w-full text-sm font-medium sm:w-72">Search academy or month<input value={search} onChange={event => setSearch(event.target.value)} placeholder="e.g. Dummy Academy or 2026-12" className={searchField} /></label></div>
    {error && <Notice>{error}</Notice>}{loading ? <p role="status" className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Loading invoice drafts…</p> : !rows.length ? <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center"><p className="font-medium text-slate-800">No invoice drafts found</p><p className="mt-1 text-sm text-slate-600">Close a completed month and prepare a draft from Review monthly quote.</p></div> : <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600"><tr><th className="px-4 py-3">Academy</th><th className="px-4 py-3">Billing month</th><th className="px-4 py-3">Amount before tax</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Prepared</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-t border-slate-200"><td className="px-4 py-3 font-semibold">{row.academyName}</td><td className="px-4 py-3">{row.month}</td><td className="px-4 py-3">₹{(row.subtotalPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td className="px-4 py-3"><span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Review</span></td><td className="px-4 py-3 text-slate-600">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }).format(new Date(row.createdAt))}</td><td className="px-4 py-3 text-right"><button type="button" onClick={() => onOpen({ tenantId: row.tenantId, month: row.month, academyName: row.academyName })} className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--brand)]/15">Open preview</button></td></tr>)}</tbody></table>{rows.length === 100 && <p className="border-t px-4 py-3 text-xs text-slate-600">Showing the latest 100 drafts. Search to narrow this list.</p>}</div>}</section>;
}

function DiscardPlanChanges({target, cancel, discard}: {target: Code; cancel: () => void; discard: () => void}) {
  const {dialog, dismiss, motion} = useDialogMotion();
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.body.style.overflow;
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => { node.close(); document.body.style.overflow = previous; };
  }, [dialog]);
  return <dialog ref={dialog} aria-labelledby="discard-plan-title" onCancel={event => { event.preventDefault(); dismiss(cancel); }}
    className={motion + 'm-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white text-slate-950 shadow-xl backdrop:bg-slate-950/40'}>
    <div className="p-5 sm:p-6">
      <h2 id="discard-plan-title" className="text-lg font-semibold">Leave this plan?</h2>
      <p className="mt-2 text-sm text-slate-600">Your unsaved plan changes will be lost when you open {target[0] + target.slice(1).toLowerCase()}.</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => dismiss(cancel)} className={button}>Keep editing</button>
        <button type="button" onClick={() => dismiss(discard)} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white">Discard changes</button>
      </div>
    </div>
  </dialog>;
}
