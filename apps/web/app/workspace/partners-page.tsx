'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Notice } from '../shared/feedback';
import { OtpBoxes } from '../auth/otp-boxes';
import { ArrowLeft, Check, KeyRound, Mail, Pencil, Plus, Power, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';

type Partner = { id: string; code: string; name: string; email: string | null; mobileLast4: string; panLast4: string; bankAccountLast4: string; active: boolean; pendingActivation: boolean; authenticatorEnabled: boolean; createdAt: string };
type PayoutDetails = { name: string; mobile: string; pan: string; bankAccount: string; ifsc: string; upi: string | null };
const field = 'h-11 min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[#635BDF] focus:ring-4 focus:ring-indigo-100';
const initial = { name: '', email: '', mobile: '', pan: '', payoutName: '', bankAccount: '', ifsc: '', upi: '' };
type FormData = typeof initial;

export default function PartnersPage() {
  const [rows, setRows] = useState<Partner[]>([]);
  const [form, setForm] = useState<FormData>(initial);
  const [editing, setEditing] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<Partner>();
  const [reset, setReset] = useState<Partner>();
  const [reveal, setReveal] = useState<Partner>();
  const [revealMode, setRevealMode] = useState<'view' | 'edit'>('view');
  const [details, setDetails] = useState<PayoutDetails>();
  const [resetForm, setResetForm] = useState({ method: 'DOCUMENT_CHECK', verifierName: '', notes: '' });
  const refresh = useCallback(async () => setRows(await api<Partner[]>('partners')), []);
  useEffect(() => { void refresh().catch(e => setError((e as Error).message)); }, [refresh]);
  function change(key: keyof FormData, value: string) { setForm(current => ({ ...current, [key]: value })); }
  function edit(row: Partner) {
    setEditing(row.id);
    setForm({ ...initial, name: row.name, email: row.email || '' });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function stopEdit() { setEditing(undefined); setForm(initial); setError(''); }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError('');
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, value]) => value.trim())) as Partial<FormData>;
      if (editing) {
        await api('partners/' + editing, 'PATCH', payload);
        toast.success('Partner details updated');
      } else {
        await api('partners', 'POST', payload);
        toast.success('Partner invited. Check setup email status in the list.');
      }
      stopEdit(); await refresh();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function resend(row: Partner) {
    try { const result = await api<{ delivery: string }>('partners/' + row.id + '/setup-resend', 'POST');
      toast.success(result.delivery === 'LOCAL_PREVIEW' ? 'Setup link queued as a local preview; it was not emailed.' : 'A fresh setup email is queued.');
      await refresh();
    } catch (e) { toast.error((e as Error).message); }
  }
  async function setAccess() {
    if (!confirm) return;
    try { await api('partners/' + confirm.id + '/access', 'PATCH', { active: !confirm.active });
      toast.success(confirm.active ? 'Partner access deactivated' : 'Partner access activated'); setConfirm(undefined); await refresh();
    } catch (e) { toast.error((e as Error).message); }
  }
  async function resetAuthenticator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!reset) return;
    const ownerCode = String(new FormData(event.currentTarget).get('ownerCode') || '');
    try { await api('partners/' + reset.id + '/authenticator-reset', 'POST', { ...resetForm, ownerCode, confirmed: true });
      toast.success('Partner authenticator reset; their active sessions were signed out.'); setReset(undefined); setResetForm({method:'DOCUMENT_CHECK',verifierName:'',notes:''}); await refresh();
    } catch (e) { toast.error((e as Error).message); }
  }
  async function revealDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!reveal) return;
    const ownerCode = String(new FormData(event.currentTarget).get('ownerCode') || '');
    try {
      const payout = await api<PayoutDetails>('partners/' + reveal.id + '/reveal-details', 'POST', { ownerCode });
      if (revealMode === 'edit') {
        setForm(current => ({ ...current, mobile: payout.mobile, pan: payout.pan, payoutName: payout.name, bankAccount: payout.bankAccount, ifsc: payout.ifsc, upi: payout.upi || '' }));
        setReveal(undefined);
        toast.success('Saved payout details loaded. Update the fields you need and save.');
      } else setDetails(payout);
    }
    catch (e) { toast.error((e as Error).message); }
  }
  return <div className="space-y-5">
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-[#635BDF]"><UserRound size={19}/></span><div><h2 className="font-display text-lg font-semibold">{editing ? 'Edit partner' : 'Invite a partner'}</h2><p className="text-sm text-slate-500">Company Owner only · payout details are encrypted before storage.</p></div></div>
      {error && <Notice>{error}</Notice>}
      <form noValidate onSubmit={submit} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-1.5 text-sm font-medium">Full name<input className={field} name="name" required value={form.name} onChange={e=>change('name',e.target.value)} autoComplete="name"/></label>
        <label className="grid gap-1.5 text-sm font-medium">Email<input className={field} name="email" type="email" required={!editing} value={form.email} onChange={e=>change('email',e.target.value)} autoComplete="email"/></label>
        <label className="grid gap-1.5 text-sm font-medium">Mobile<input className={field} name="mobile" required={!editing} value={form.mobile} onChange={e=>change('mobile',e.target.value)} autoComplete="tel" placeholder="10-digit number"/></label>
        <label className="grid gap-1.5 text-sm font-medium">PAN<input className={field} name="pan" required={!editing} value={form.pan} onChange={e=>change('pan',e.target.value.toUpperCase())} autoCapitalize="characters"/></label>
        <label className="grid gap-1.5 text-sm font-medium">Payout account name<input className={field} name="payoutName" required={!editing} value={form.payoutName} onChange={e=>change('payoutName',e.target.value)}/></label>
        <label className="grid gap-1.5 text-sm font-medium">Bank account number<input className={field} name="bankAccount" required={!editing} value={form.bankAccount} onChange={e=>change('bankAccount',e.target.value.replace(/\D/g,''))} inputMode="numeric"/></label>
        <label className="grid gap-1.5 text-sm font-medium">IFSC<input className={field} name="ifsc" required={!editing} value={form.ifsc} onChange={e=>change('ifsc',e.target.value.toUpperCase())} autoCapitalize="characters"/></label>
        <label className="grid gap-1.5 text-sm font-medium">UPI ID <span className="font-normal text-slate-500">(optional)</span><input className={field} name="upi" value={form.upi} onChange={e=>change('upi',e.target.value)}/></label>
        {editing && <div className="flex flex-wrap items-center gap-3 sm:col-span-2 xl:col-span-4"><p className="text-xs text-slate-500">Saved payout fields stay unchanged when blank. To load and edit them, verify with your authenticator.</p><button type="button" onClick={()=>{setReveal(rows.find(row=>row.id===editing));setRevealMode('edit');setDetails(undefined);}} className="min-h-9 rounded-lg border border-slate-200 px-3 text-xs font-medium">Load saved payout details</button><p className="w-full text-xs text-slate-500">Changing email revokes access and sends a new one-time setup link.</p></div>}
        <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-4"><button disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#635BDF] px-4 text-sm font-semibold text-white disabled:opacity-60">{editing ? <Check size={17}/> : <Plus size={17}/>} {busy ? 'Saving…' : editing ? 'Save changes' : 'Create partner'}</button>{editing && <button type="button" onClick={stopEdit} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm">Cancel edit</button>}</div>
      </form>
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4 sm:p-5"><div className="mr-auto"><h2 className="font-display text-lg font-semibold">Partner accounts</h2><p className="text-sm text-slate-500">Each partner has a separate `/referral` login. No student identities are shown.</p></div><button onClick={()=>void refresh()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm"><RefreshCw size={15}/> Refresh</button></div>
      {rows.length ? <div className="divide-y divide-slate-200">{rows.map(row => <article key={row.id} className="grid gap-4 p-4 sm:p-5 xl:grid-cols-[minmax(180px,1fr)_minmax(220px,1.2fr)_minmax(180px,1fr)_auto] xl:items-center">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong>{row.name}</strong><span className={'rounded-full px-2.5 py-1 text-xs font-semibold '+(row.active?'bg-emerald-50 text-emerald-800':'bg-slate-100 text-slate-600')}>{row.active?'Active':'Inactive'}</span></div><p className="mt-1 font-mono text-xs text-slate-600">{row.code}</p><p className="mt-1 truncate text-sm text-slate-600">{row.email}</p></div>
        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-3"><span>Mobile · •••• {row.mobileLast4}</span><span>PAN · •••• {row.panLast4}</span><span>Bank · •••• {row.bankAccountLast4}</span></div>
        <div className="flex flex-wrap gap-2 text-xs"><span className={'rounded-full px-2.5 py-1 font-medium '+(row.pendingActivation?'bg-amber-50 text-amber-800':'bg-emerald-50 text-emerald-800')}>{row.pendingActivation?'Pending activation':'Activated'}</span><span className={'rounded-full px-2.5 py-1 font-medium '+(row.authenticatorEnabled?'bg-emerald-50 text-emerald-800':'bg-rose-50 text-rose-800')}>{row.authenticatorEnabled?'2FA enabled':'2FA needed'}</span></div>
        <div className="flex flex-wrap gap-2 xl:justify-end"><button onClick={()=>edit(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium"><Pencil size={14}/> Edit</button>{row.active && <button onClick={()=>{setReveal(row);setDetails(undefined);}} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium"><KeyRound size={14}/> View payout</button>}{row.pendingActivation && <button onClick={()=>void resend(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium"><Mail size={14}/> Resend setup</button>}{row.active && row.authenticatorEnabled && <button onClick={()=>setReset(row)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium"><KeyRound size={14}/> Reset 2FA</button>}<button onClick={()=>setConfirm(row)} className={'inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium '+(row.active?'border-rose-200 text-rose-700':'border-emerald-200 text-emerald-800')}><Power size={14}/>{row.active?'Deactivate':'Activate'}</button></div>
      </article>)}</div> : <div className="p-8 text-center text-sm text-slate-500">No partner accounts yet. Create the first invitation above.</div>}
    </section>
    {confirm && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-labelledby="partner-access-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"><h2 id="partner-access-title" className="font-display text-lg font-semibold">{confirm.active?'Deactivate':'Activate'} {confirm.name}?</h2><p className="mt-2 text-sm text-slate-600">{confirm.active?'Their active sessions will be revoked and sign-in blocked.':'They can sign in again with their existing account.'}</p><div className="mt-5 flex justify-end gap-2"><button onClick={()=>setConfirm(undefined)} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">Cancel</button><button onClick={()=>void setAccess()} className="min-h-10 rounded-xl bg-[#635BDF] px-3 text-sm font-semibold text-white">Confirm</button></div></section></div>}
    {reset && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="partner-reset-title" className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-2xl sm:p-6"><h2 id="partner-reset-title" className="font-display text-lg font-semibold">Reset {reset.name}’s authenticator</h2><p className="mt-1 text-sm text-slate-600">Verify the partner’s identity first. The reset revokes every active session.</p><form onSubmit={resetAuthenticator} className="mt-4 grid gap-3"><label className="grid gap-1 text-sm">Verification method<select className={field} value={resetForm.method} onChange={e=>setResetForm({...resetForm,method:e.target.value})}><option value="DOCUMENT_CHECK">Document check</option><option value="VIDEO_CALL">Video call</option><option value="REGISTERED_EMAIL_CALLBACK">Registered email callback</option></select></label><label className="grid gap-1 text-sm">Verified by<input required className={field} value={resetForm.verifierName} onChange={e=>setResetForm({...resetForm,verifierName:e.target.value})}/></label><label className="grid gap-1 text-sm">Verification notes<input required minLength={20} maxLength={2000} className={field} value={resetForm.notes} onChange={e=>setResetForm({...resetForm,notes:e.target.value})}/></label><OtpBoxes name="ownerCode" label="Fresh Company Owner authenticator code"/><div className="mt-2 flex justify-end gap-2"><button type="button" onClick={()=>setReset(undefined)} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">Cancel</button><button className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#635BDF] px-3 text-sm font-semibold text-white"><ShieldCheck size={15}/> Verify and reset</button></div></form></section></div>}
    {reveal && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="partner-details-title" className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-2xl sm:p-6"><h2 id="partner-details-title" className="font-display text-lg font-semibold">{revealMode === 'edit' ? 'Load saved details for editing' : 'Partner payout details'}</h2><p className="mt-1 text-sm text-slate-600">Reveal is protected by a fresh Company Owner authenticator code and logged in the Company audit.</p>{details ? <div className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2"><InfoLine label="Payout name" value={details.name}/><InfoLine label="Mobile" value={details.mobile}/><InfoLine label="PAN" value={details.pan}/><InfoLine label="Bank account" value={details.bankAccount}/><InfoLine label="IFSC" value={details.ifsc}/><InfoLine label="UPI" value={details.upi || 'Not provided'}/></div> : <form onSubmit={revealDetails} className="mt-4 grid gap-3"><OtpBoxes name="ownerCode" label="Fresh Company Owner authenticator code"/><button className="min-h-10 rounded-xl bg-[#635BDF] px-3 text-sm font-semibold text-white">Verify and reveal</button></form>}<div className="mt-4 flex justify-end"><button onClick={()=>{setReveal(undefined);setDetails(undefined);}} className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm">Close</button></div></section></div>}
  </div>;
}
function InfoLine({label,value}:{label:string;value:string}) { return <div className="min-w-0"><p className="text-xs text-slate-500">{label}</p><p className="break-all font-medium">{value}</p></div>; }
