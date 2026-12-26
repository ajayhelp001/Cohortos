'use client';
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { CheckCircle2, FlaskConical, Mail, Power, Save, ShieldCheck, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Hint, Input, Notice, ValidatedForm } from '../shared/feedback';
import { ConfirmAction } from '../shared/confirm-action';

type Settings = {
  configured: boolean; smtpKeySaved: boolean; enabled: boolean; deliveryEnabled: boolean; localDevelopment: boolean; updatedAt: string | null;
  smtpLogin: string; senderName: string; senderEmail: string;
  test: { status: string; recipient: string; deliveryScope: string; sentAt: string | null } | null;
};
const field = 'mt-1 w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20';

export default function CompanySettingsPage({ onOpenProfile }: { onOpenProfile: () => void }) {
  const [settings, setSettings] = useState<Settings>();
  const [smtpLogin, setSmtpLogin] = useState('');
  const [smtpKey, setSmtpKey] = useState('');
  const [senderName, setSenderName] = useState('CohortOS');
  const [senderEmail, setSenderEmail] = useState('');
  const [recipient, setRecipient] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [authenticatorEnabled, setAuthenticatorEnabled] = useState<boolean | null>(null);
  const refresh = useCallback(async () => {
    try {
      const data = await api<Settings>('mail/settings');
      setSettings(data);
      setSmtpLogin(data.smtpLogin);
      setSenderName(data.senderName || 'CohortOS');
      setSenderEmail(data.senderEmail);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { api<{ authenticatorEnabled: boolean }>('devices').then(data => setAuthenticatorEnabled(data.authenticatorEnabled)).catch(() => setAuthenticatorEnabled(null)); }, []);
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      await api('mail/settings', 'PUT', { smtpLogin, senderName, senderEmail, ...(smtpKey ? { smtpKey } : {}) });
      setSmtpKey(''); await refresh(); toast.success('Brevo SMTP settings saved. Delivery remains off until a live test passes.');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function sendTest(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const result = await api<{ status: string; localPreview: boolean; message: string | null }>('mail/settings/test', 'POST', { recipient, liveTest: true });
      await refresh();
      if (result.status === 'SENT') toast.success('Brevo accepted the test email. Check the recipient inbox.');
      else if (result.status === 'UNKNOWN') toast.warning('Delivery outcome is uncertain. Check Brevo logs before retrying.');
      else toast.error(result.message || 'Test email was not accepted. Check Company Mail and your Brevo settings.');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function switchDelivery(enable: boolean) {
    setError('');
    try {
      await api('mail/settings/' + (enable ? 'enable' : 'disable'), 'POST');
      await refresh(); toast.success(enable ? 'Company email delivery enabled.' : 'Company email delivery paused.');
    } catch (e) { setError((e as Error).message); throw e; }
  }
  const liveTest = settings?.test?.status === 'SENT' && settings.test.deliveryScope === 'LIVE';
  return <div className="space-y-4">
    <div className="rounded-[20px] border border-black/[.065] bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="flex items-center gap-2 font-display text-lg font-bold"><Smartphone size={20} className="text-[var(--brand)]" />Authenticator app</h2><p className="mt-1 text-sm text-slate-600">Use Google Authenticator or any compatible app for a fresh sign-in code. Setup and recovery codes stay in Account security.</p></div>
        <div className="flex items-center gap-3"><span className={'rounded-full px-3 py-1.5 text-xs font-semibold '+(authenticatorEnabled ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800')}>{authenticatorEnabled === null ? 'Checking status' : authenticatorEnabled ? 'Active' : 'Setup needed'}</span><button type="button" onClick={onOpenProfile} className="min-h-10 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)]">{authenticatorEnabled ? 'Manage security' : 'Set up authenticator'}</button></div>
      </div>
    </div>
    <div className="rounded-[20px] border border-black/[.065] bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div><h2 className="flex items-center gap-2 font-display text-lg font-bold"><Mail size={20} className="text-[var(--brand)]" />Email delivery</h2><p className="mt-1 text-sm text-slate-600">Company transactional emails use your Brevo SMTP account.</p></div>
        <span className={'rounded-full border px-3 py-1.5 text-xs font-semibold ' + (settings?.deliveryEnabled ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800')}>{settings?.deliveryEnabled ? 'Live delivery enabled' : settings?.localDevelopment ? 'Local mode · manual SMTP test available' : settings?.configured ? 'Saved · delivery off' : 'Not configured'}</span>
      </div>
      {error && <Notice>{error}</Notice>}
      {!settings && !error && <div role="status" className="mt-4 h-48 animate-pulse rounded-xl bg-slate-100"><span className="sr-only">Loading email settings</span></div>}
      {settings && <>
        <ValidatedForm onSubmit={save} className="mt-5 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">Brevo SMTP login<Input name="smtpLogin" autoComplete="off" value={smtpLogin} onChange={e => setSmtpLogin(e.target.value)} required maxLength={254} className={field} placeholder="Login shown in Brevo SMTP settings" /><Hint name="smtpLogin" /></label>
            <label className="block text-sm font-medium text-slate-700">SMTP key {settings.smtpKeySaved && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800"><CheckCircle2 size={13} />Saved securely</span>}<Input name="smtpKey" type="password" autoComplete="new-password" value={smtpKey} onChange={e => setSmtpKey(e.target.value)} required={!settings.smtpKeySaved} maxLength={512} className={field} placeholder={settings.smtpKeySaved ? 'Leave blank to keep saved key' : 'Enter your SMTP key'} /><Hint name="smtpKey" /><span className="mt-1 block text-xs font-normal text-slate-500">{settings.smtpKeySaved ? 'The saved key cannot be shown. Enter a new key only if you want to replace it.' : 'Your key will be stored encrypted after saving.'}</span></label>
            <label className="block text-sm font-medium text-slate-700">Verified sender email<Input name="senderEmail" type="email" autoComplete="off" value={senderEmail} onChange={e => setSenderEmail(e.target.value)} required maxLength={254} className={field} placeholder="hello@yourdomain.com" /><Hint name="senderEmail" /></label>
            <label className="block text-sm font-medium text-slate-700">Sender name<Input name="senderName" value={senderName} onChange={e => setSenderName(e.target.value)} required maxLength={120} className={field} placeholder="CohortOS" /><Hint name="senderName" /></label>
          </div>
          <p className="text-xs leading-5 text-slate-500">Use the SMTP key from Brevo, not its API key. Saving changes pauses delivery and requires a new test.{settings.updatedAt && <> Last saved {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(settings.updatedAt))} IST.</>}</p>
          <button disabled={busy} type="submit" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] hover:opacity-90 disabled:opacity-50"><Save size={16} />Save email settings</button>
        </ValidatedForm>
      </>}
    </div>
    {settings?.configured && <div className="rounded-[20px] border border-black/[.065] bg-white p-4 shadow-sm sm:p-6">
      <h3 className="flex items-center gap-2 font-display text-base font-bold"><FlaskConical size={18} className="text-[var(--brand)]" />Test and activate</h3>
      <p className="mt-1 text-sm text-slate-600">Send one real test email to an inbox you control. This button connects to Brevo even on this local server; regular development notices remain previews and are never sent.</p>
      <ValidatedForm onSubmit={sendTest} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="block w-full max-w-md text-sm font-medium text-slate-700">Test recipient<Input name="recipient" type="email" autoComplete="off" value={recipient} onChange={e => setRecipient(e.target.value)} required maxLength={254} className={field} placeholder="you@example.com" /><Hint name="recipient" /></label>
        <button disabled={busy} type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"><Mail size={16} />{busy ? 'Testing Brevo…' : 'Send real test email'}</button>
      </ValidatedForm>
      {settings.test && <div role="status" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">Latest test to <strong>{settings.test.recipient}</strong>: {settings.test.deliveryScope === 'LOCAL_PREVIEW' ? 'local preview · never sent' : settings.test.status === 'SENT' ? 'accepted by SMTP' : settings.test.status.toLowerCase()}.</div>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="flex max-w-2xl items-start gap-2 text-xs leading-5 text-slate-600"><ShieldCheck size={16} className="mt-0.5 shrink-0" />Only enable after the live test shows SMTP acceptance and you have checked the recipient inbox. A successful SMTP response alone does not confirm inbox delivery.</p>
        {settings.enabled ? <ConfirmAction label="Pause delivery" title="Pause company email delivery?" icon={<Power size={16} />} danger={false} run={() => switchDelivery(false)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold">New company emails will remain queued until delivery is enabled again.</ConfirmAction> : <ConfirmAction label="Enable delivery" title="Enable company email delivery?" icon={<CheckCircle2 size={16} />} danger={false} disabled={!liveTest} run={() => switchDelivery(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40">Confirm that the live test reached your inbox. Future company emails will be sent from this Brevo account.</ConfirmAction>}
      </div>
    </div>}
  </div>;
}
