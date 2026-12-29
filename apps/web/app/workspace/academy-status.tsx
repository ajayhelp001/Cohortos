import { ConfirmAction } from '../shared/confirm-action';
import { toast } from 'sonner';
import { api } from '../shared/request';
import type { Academy } from '../shared/types';
import { SelectField } from '../shared/select-field';
import { useState } from 'react';
import { KeyRound, Power } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Modal } from '../students/modal';
import { Hint, Input, Notice } from '../shared/feedback';

type Props = { academy: Academy; refresh: () => Promise<void> };

type AdminAuthenticator = { code: string; name: string; email: string | null;
  authenticatorEnabled: boolean; recoveryMobileVerified: boolean; setupPending: boolean;
  smsSetupMode: 'local-demo' | 'configured-unverified' | 'unavailable';
  setupMail: {status:string;scope:string;queuedAt:string} | null };

export function AcademyAuthenticatorReset({ academy }: { academy: Academy }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [admins, setAdmins] = useState<AdminAuthenticator[]>([]);
  const [error, setError] = useState('');
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState('');
  async function show() {
    setBusy(true); setError('');
    try {
      setAdmins(await api<AdminAuthenticator[]>('academies/' + academy.id + '/admin-authenticators'));
      setOpen(true);
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }
  const eligible = admins.filter(admin => admin.authenticatorEnabled && admin.recoveryMobileVerified && admin.email);
  const pending = admins.filter(admin => admin.setupPending && admin.email);
  return <>
    <div className="grid gap-2">
    <button type="button" disabled={busy} onClick={() => void show()}
      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] disabled:opacity-50">
      <KeyRound size={16} />Reset admin authenticator
    </button>
    <button type="button" disabled={setupBusy} onClick={() => {
      setSetupBusy(true); setSetupError('');
      void api<AdminAuthenticator[]>('academies/' + academy.id + '/admin-authenticators')
        .then(rows => { setAdmins(rows); setSetupOpen(true); })
        .catch(e => toast.error((e as Error).message))
        .finally(() => setSetupBusy(false));
    }} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] disabled:opacity-50">Resend admin setup link</button>
    </div>
    {setupOpen && createPortal(<Modal title={'Resend setup link · ' + academy.name} busy={setupBusy}
      close={() => setSetupOpen(false)} button="Resend setup link" submit={async event => {
        event.preventDefault(); if (setupBusy || !pending.length) return;
        const adminCode = new FormData(event.currentTarget).get('adminCode');
        if (typeof adminCode !== 'string' || !adminCode) { setSetupError('Choose a pending administrator first.'); return; }
        setSetupBusy(true); setSetupError('');
        try {
          await api('academies/' + academy.id + '/admin-setup-resend','POST',{adminCode});
          toast.success('A new setup link was queued. Earlier links are invalid.'); setSetupOpen(false);
        } catch (e) { setSetupError((e as Error).message); }
        finally { setSetupBusy(false); }
      }}>
      <p className="text-sm text-slate-600">This sends a fresh 48-hour one-time link to the administrator email. Any earlier link becomes invalid immediately.</p>
      {pending.some(admin => admin.smsSetupMode === 'unavailable') &&
        <Notice warning>Registered-mobile verification is unavailable because this academy has no active 2Factor SMS configuration. Resending the email alone will not let the administrator finish setup.</Notice>}
      {pending.some(admin => admin.smsSetupMode === 'configured-unverified') &&
        <Notice warning>2Factor credentials are saved for this academy. Live SMS delivery has not been verified here; confirm it before relying on the setup link.</Notice>}
      {pending.some(admin => admin.smsSetupMode === 'local-demo') &&
        <Notice warning>Local demo OTP is available only in this test environment. It does not prove live SMS delivery.</Notice>}
      {pending.some(admin => admin.setupMail?.scope === 'LOCAL_PREVIEW') &&
        <Notice warning>Earlier setup emails here are local previews; they were not sent. A resend in this environment is also a preview.</Notice>}
      {pending.some(admin => admin.setupMail?.status === 'FAILED' || admin.setupMail?.status === 'UNKNOWN') &&
        <Notice warning>At least one setup email failed or has an uncertain delivery result. Check Company Mail outbox before resending.</Notice>}
      {pending.length ? <SelectField name="adminCode" label="Pending administrator" required placeholder="Choose administrator"
        options={pending.map(admin=>({value:admin.code,label:admin.name+' · '+admin.code+' · '+admin.email}))} />
        : <Notice warning>This academy administrator has already activated the account. Use Forgot password on the academy login page if they cannot sign in.</Notice>}
      {setupError && <Notice>{setupError}</Notice>}
    </Modal>,document.body)}
    {open && createPortal(<Modal title={'Reset authenticator · ' + academy.name} busy={busy} danger
      close={() => setOpen(false)} button="Reset authenticator" submit={async event => {
        event.preventDefault();
        if (busy) return;
        const values = new FormData(event.currentTarget);
        setBusy(true); setError('');
        try {
          await api('academies/' + academy.id + '/admin-authenticator-reset', 'POST', {
            adminCode: values.get('adminCode'), method: values.get('method'),
            verifierName: values.get('verifierName'), notes: values.get('notes'),
            ownerCode: values.get('ownerCode'), confirmed: values.get('confirmed') === 'on',
          });
          toast.success('Authenticator reset. Existing sessions were revoked and a notice was queued.');
          setOpen(false);
        } catch (e) { setError((e as Error).message); }
        finally { setBusy(false); }
      }}>
      <p className="text-sm text-slate-600">Verify the administrator through a trusted channel first. The reset revokes all sessions and recovery codes. The administrator will sign in through their verified mobile before enrolling again.</p>
      {eligible.length ? <>
        <SelectField name="adminCode" label="Administrator" required placeholder="Choose administrator"
          options={eligible.map(admin => ({ value: admin.code, label: admin.name + ' · ' + admin.code + ' · ' + admin.email }))} />
        <SelectField name="method" label="Verification method" required placeholder="Choose method"
          options={[{ value: 'VIDEO_CALL', label: 'Video call' }, { value: 'DOCUMENT_CHECK', label: 'Document check' },
            { value: 'REGISTERED_MOBILE_CALLBACK', label: 'Callback to registered mobile' }]} />
        <label htmlFor="verifierName" className="text-sm font-medium">Verified by</label>
        <Input id="verifierName" name="verifierName" required minLength={3} maxLength={120} placeholder="Name of person who verified identity" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]" />
        <Hint name="verifierName" />
        <label htmlFor="resetNotes" className="text-sm font-medium">Verification details</label>
        <textarea id="resetNotes" name="notes" required minLength={20} maxLength={2000} rows={3} placeholder="Record what was checked and how the identity was confirmed"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]" />
        <Hint name="notes" />
        <label htmlFor="ownerCode" className="text-sm font-medium">Your current authenticator code</label>
        <Input id="ownerCode" name="ownerCode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]" />
        <Hint name="ownerCode" />
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirmed" required className="mt-1 accent-[var(--brand)]" />I completed the identity verification and authorize this reset.</label>
      </> : <Notice warning>No administrator has both an active authenticator and a verified recovery mobile/email. Verify recovery access before reset.</Notice>}
      {error && <Notice>{error}</Notice>}
    </Modal>, document.body)}
  </>;
}

export function AcademyType({ academy, refresh }: Props) {
  const [busy, setBusy] = useState(false);
  async function setType(value: string) {
    if (!value || value === academy.instituteType || busy) return;
    setBusy(true);
    try {
      await api('academies/' + academy.id + '/institute-type', 'PATCH', { instituteType: value });
      toast.success(academy.name + ' institute type updated');
      await refresh();
    } catch (error) { toast.error((error as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <div className="w-[180px] whitespace-normal">
      <SelectField name={'instituteType-' + academy.id} label={'Institute type for ' + academy.name} hideLabel defaultValue={academy.instituteType ?? ''}
        placeholder="Choose type" onValueChange={value => void setType(value)}
        options={[{value:'JEE',label:'JEE'},{value:'NEET',label:'NEET'},{value:'JEE_NEET',label:'JEE + NEET'}]} />
    </div>
  );
}

export function AcademyAssessmentAccess({ academy }: Props) {
  const lowAt = academy.examGift && academy.examGift > 0 ? Math.ceil(academy.examGift * 0.1) : null;
  const low = lowAt !== null && academy.examCredits > 0 && academy.examCredits <= lowAt;
  const status = (included: boolean) => !included ? 'Not enabled' : academy.examCredits <= 0 ? 'Paused · 0 credits' : low ? 'On · running low' : 'On';
  const tone = (included: boolean) => !included || academy.examCredits <= 0 ? 'bg-slate-100 text-slate-600' : low ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800';
  return <div className="grid min-w-[155px] gap-1.5 text-xs">
    <span className="font-semibold text-slate-800">{academy.examCredits.toLocaleString('en-IN')} credits</span>
    {(['testsEnabled', 'examsEnabled'] as const).map(kind => {
      const label = kind === 'testsEnabled' ? 'Test' : 'Exam';
      return <span key={kind} className={'w-fit rounded-full px-2 py-1 font-medium ' + tone(academy[kind])}>{label} · {status(academy[kind])}</span>;
    })}
    {academy.examCredits <= 0 && (academy.testsEnabled || academy.examsEnabled) && <span className="max-w-44 text-[11px] leading-4 text-slate-500">New papers resume automatically after credits are added.</span>}
  </div>;
}

export function AcademyAccess({ academy, refresh }: Props) {
  const action = academy.active ? 'Deactivate' : 'Activate';
  async function change() {
    await api('academies/status', 'POST', { id: academy.id, active: !academy.active });
    toast.success(academy.name + (academy.active ? ' deactivated' : ' activated'));
    await refresh().catch(() => toast.error('Saved. Refresh to see the latest status.'));
  }
  return (
    <ConfirmAction
      key={academy.id + '-' + academy.active}
      label={academy.active ? 'Active' : 'Inactive'}
      title={action + ' ' + academy.name + '?'}
      run={change}
      danger={academy.active}
      switchState={academy.active}
      confirmLabel={action}
      confirmIcon={<Power size={15} aria-hidden="true" />}
      icon={<span aria-hidden="true" className={'relative block h-6 w-10 shrink-0 rounded-full transition-colors ' + (academy.active ? 'bg-emerald-600' : 'bg-slate-300')}><span className={'absolute left-0 top-1 size-4 rounded-full bg-white shadow-sm transition-transform ' + (academy.active ? 'translate-x-5' : 'translate-x-1')} /></span>}
      className={'inline-flex min-h-10 min-w-[116px] items-center gap-2.5 rounded-lg px-1 text-sm font-medium transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ' + (academy.active ? 'text-emerald-700' : 'text-slate-600')}
    >
      {academy.active
        ? 'Everyone in this academy will be signed out. Records and credits will be preserved.'
        : 'Members of this academy will be able to sign in again.'}
    </ConfirmAction>
  );
}
