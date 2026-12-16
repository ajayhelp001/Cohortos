'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { MessageSquare, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { ValidatedForm, Input, Hint, Notice } from '../shared/feedback';
import { api } from '../shared/request';

type Mode = 'development' | 'live' | 'off';
type Vendor = 'MSG91' | '2Factor';
type State = {
  mode: Mode;
  vendor: Vendor | null;
  local: boolean;
  logs: { action: string; createdAt: string }[];
};
const button =
  'min-h-11 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] transition hover:brightness-95 disabled:opacity-60';
function Field({ label, name, type = 'text' }: { label: string; name: string; type?: string }) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium">
      {label}
      <Input
        name={name}
        type={type}
        required
        autoComplete={type === 'password' ? 'new-password' : 'off'}
        className="h-11 min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal outline-none transition focus:ring-2 focus:ring-[var(--brand)] aria-[invalid=true]:border-rose-500 sm:text-sm"
      />
      <Hint name={name} />
    </label>
  );
}
export default function Sms() {
  const [state, setState] = useState<State>();
  const [mode, setMode] = useState<Mode>('off');
  const vendor = '2Factor';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  async function refresh() {
    const data = await api<State>('sms');
    setState(data);
    setMode(data.mode);
    setConfirmed(false);
  }
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>, test = false) {
    e.preventDefault();
    if (busy || (test && !confirmed)) return;
    const form = e.currentTarget,
      values = Object.fromEntries(new FormData(form));
    setError('');
    setBusy(true);
    try {
      await api(
        test ? 'sms/test' : 'sms',
        'POST',
        test ? { ...values, confirm: true } : mode === 'live' ? { mode, vendor, ...values } : { mode },
      );
      form.reset();
      setConfirmed(false);
      toast.success(
        test ? 'Provider accepted the SMS request. Check the phone for delivery.' : 'SMS settings saved',
      );
      await refresh();
    } catch (err) {
      setError((err as Error).message);
      if (test) {
        setConfirmed(false);
        await refresh().catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  }
  const option = (active: boolean) =>
    'min-h-11 rounded-xl border px-3 text-sm font-medium transition ' +
    (active
      ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--ink)]'
      : 'bg-white hover:bg-slate-50');
  return (
    <div className="mb-6 grid min-w-0 grid-cols-1 gap-5 rounded-3xl border bg-white p-4 sm:p-6 lg:grid-cols-2">
      <div className="grid min-w-0 content-start gap-4">
        <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-bold">
          <MessageSquare size={19} />
          SMS · Verification codes
          {state && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize">
              {state.vendor} {state.mode}
            </span>
          )}
        </h2>
        <p className="text-sm text-slate-600">
          Admin sign-in, activation, password recovery and mobile verification for this academy.
        </p>
        {state && (
          <ValidatedForm className="grid gap-4" onSubmit={(e) => submit(e)}>
            <div className="flex flex-wrap gap-2">
              {(['live', 'development', 'off'] as const)
                .filter((m) => m !== 'development' || state.local)
                .map((m) => (
                  <button
                    type="button"
                    key={m}
                    disabled={busy}
                    aria-pressed={m === mode}
                    className={option(m === mode)}
                    onClick={() => {
                      setMode(m);
                      setError('');
                    }}
                  >
                    {m === 'development' ? 'Development' : m === 'live' ? 'Live' : 'Off'}
                  </button>
                ))}
            </div>
            {mode === 'live' ? (
              <>
                <div className="grid gap-3 motion-safe:animate-reveal">
                  <Field name="key" label="2Factor API key" type="password" />
                  <p className="text-xs leading-5 text-slate-600">
                    Use your academy’s 2Factor account. Save your recovery codes first. Switching to live
                    disables demo codes permanently. Verify delivery with a test SMS. Charges may apply.
                  </p>
                </div>
              </>
            ) : (
              <Notice warning>
                {mode === 'development'
                  ? 'OTP appears on screen. Only use isolated demo accounts. No SMS is sent.'
                  : 'SMS will stop. Admins will need saved recovery codes to sign in.'}
                {state.mode === 'live' ? ' Saving removes the live key.' : ''}
              </Notice>
            )}
            <button className={button} disabled={busy}>
              {mode === 'live' ? 'Save and activate ' + vendor : 'Save SMS settings'}
            </button>
          </ValidatedForm>
        )}
        {error && <Notice>{error}</Notice>}
      </div>
      <div className="grid min-w-0 content-start gap-4 rounded-2xl bg-slate-50 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck size={17} />
          Connection test
        </h3>
        {state?.mode === 'live' ? (
          <ValidatedForm className="grid gap-3" onSubmit={(e) => submit(e, true)}>
            <Field label="Test mobile number" name="mobile" type="tel" />
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]"
              />
              I authorize one chargeable SMS using the saved {state.vendor} key.
            </label>
            <button disabled={!confirmed || busy} className={button}>
              Send test SMS
            </button>
          </ValidatedForm>
        ) : (
          <p className="text-sm text-slate-600">Save a live provider to send a test SMS.</p>
        )}
        <h3 className="border-t pt-4 text-sm font-semibold">Recent SMS activity</h3>
        <p className="text-xs text-slate-600">
          Accepted means the provider acknowledged the request. Check delivery in your provider
          dashboard.
        </p>
        {state?.logs.length ? (
          state.logs.map((log, i) => (
            <div key={i} className="flex flex-wrap justify-between gap-1 text-xs">
              <b>{log.action.slice(4).replaceAll('_', ' ')}</b>
              <span>{new Date(log.createdAt).toLocaleString('en-IN')}</span>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No activity yet</p>
        )}
      </div>
    </div>
  );
}
