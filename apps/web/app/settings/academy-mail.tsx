'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { Mail, Save } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Hint, Input, Notice, ValidatedForm } from '../shared/feedback';

type MailSettings = { configured: boolean; smtpKeySaved: boolean; smtpLogin: string; senderEmail: string; senderName: string; enabled: boolean; testAcceptedAt?: string | null; testRecipient?: string | null;
  latestTest?: { recipient: string; status: string; lastError: string | null; createdAt: string; sentAt: string | null } | null };
const field = 'mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20';
export function AcademyMail() {
  const [settings, setSettings] = useState<MailSettings>();
  const [smtpLogin, setSmtpLogin] = useState('');
  const [smtpKey, setSmtpKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderName, setSenderName] = useState('');
  const [busy, setBusy] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [testResult, setTestResult] = useState('');
  const [error, setError] = useState('');
  async function refresh() {
    const value = await api<MailSettings>('academy/mail-settings');
    setSettings(value); setSmtpLogin(value.smtpLogin); setSenderEmail(value.senderEmail); setSenderName(value.senderName);
  }
  useEffect(() => { void refresh().catch(e => setError((e as Error).message)); }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api('academy/mail-settings', 'PUT', { smtpLogin, senderEmail, senderName, ...(smtpKey ? { smtpKey } : {}) });
      setSmtpKey(''); await refresh(); toast.success('Academy Brevo settings saved. Delivery is off.');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function sendTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setTestResult('');
    try {
      const result = await api<{ status: string; message: string }>('academy/mail-settings/test', 'POST', { recipient });
      setTestResult(result.message); await refresh();
      if (result.status === 'SMTP_ACCEPTED') toast.success('Brevo accepted the test. Check your inbox.');
      else toast.error(result.message);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <section className="mb-4 rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
    <h2 className="flex items-center gap-2 font-display text-lg font-bold"><Mail size={19} className="text-[var(--brand)]" />Academy email · Brevo</h2>
    <p className="mt-1 text-sm text-slate-600">Use your academy's separate Brevo SMTP account. Saving credentials does not start email delivery.</p>
    {error && <Notice>{error}</Notice>}
    {!settings && !error && <p role="status" className="mt-4 text-sm text-slate-500">Loading email settings…</p>}
    {settings && <ValidatedForm onSubmit={save} className="mt-5 space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">SMTP login<Input name="smtpLogin" className={field} value={smtpLogin} onChange={e => setSmtpLogin(e.target.value)} required maxLength={254} placeholder="Brevo SMTP login" /><Hint name="smtpLogin" /></label>
        <label className="text-sm font-medium">SMTP key {settings.smtpKeySaved && <span className="text-xs text-emerald-700">· Saved securely</span>}<Input name="smtpKey" type="password" autoComplete="new-password" className={field} value={smtpKey} onChange={e => setSmtpKey(e.target.value)} required={!settings.smtpKeySaved} maxLength={512} placeholder={settings.smtpKeySaved ? 'Leave blank to keep saved key' : 'Enter Brevo SMTP key'} /><Hint name="smtpKey" /></label>
        <label className="text-sm font-medium">Verified sender email<Input name="senderEmail" type="email" className={field} value={senderEmail} onChange={e => setSenderEmail(e.target.value)} required maxLength={254} placeholder="name@yourdomain.com" /><Hint name="senderEmail" /></label>
        <label className="text-sm font-medium">Sender name<Input name="senderName" className={field} value={senderName} onChange={e => setSenderName(e.target.value)} required maxLength={120} placeholder="e.g. Academy Office" /><Hint name="senderName" /></label>
      </div>
      <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"><Save size={16} />Save Brevo settings</button>
    </ValidatedForm>}
    {settings?.configured && <ValidatedForm onSubmit={sendTest} className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-end">
      <label className="w-full max-w-md text-sm font-medium">Test recipient<Input name="recipient" type="email" className={field} value={recipient} onChange={e => setRecipient(e.target.value)} required maxLength={254} placeholder="you@example.com" /><Hint name="recipient" /></label>
      <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold disabled:opacity-50"><Mail size={16} />Send real test</button>
    </ValidatedForm>}
    {testResult && <p role="status" className="mt-3 text-sm text-slate-600">{testResult}</p>}
    {settings?.latestTest && <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">Latest test</span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${settings.latestTest.status === 'SENT' ? 'bg-emerald-100 text-emerald-800' : settings.latestTest.status === 'FAILED' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}`}>
          {settings.latestTest.status === 'SENT' ? 'SMTP accepted' : settings.latestTest.status === 'UNKNOWN' ? 'Check provider logs' : settings.latestTest.status.toLowerCase()}
        </span></div>
      <p className="mt-1 text-slate-600">{settings.latestTest.recipient} · {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(settings.latestTest.createdAt))} IST</p>
      {settings.latestTest.lastError && <p className="mt-1 text-slate-700">{settings.latestTest.lastError}</p>}
    </div>}
    {settings?.testAcceptedAt && <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Latest SMTP acceptance: {settings.testRecipient} · {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(settings.testAcceptedAt))} IST. Check the inbox to confirm delivery.</p>}
  </section>;
}
