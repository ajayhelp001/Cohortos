'use client';
import { ArrowLeft } from 'lucide-react';
import { useState, useEffect, type FormEvent } from 'react';
import { ShieldCheck, X, Smartphone, Monitor } from 'lucide-react';
import { toast } from 'sonner';
import { ValidatedForm, Input, Notice, Hint } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { PasswordFields } from './password-fields';
import { api } from '../shared/request';

export type Challenge = {
  ticket: string;
  last4?: string;
  canRecover?: boolean;
  canRemember?: boolean;
  recoveryOnly?: boolean;
  mockCode?: string;
};
type Devices = {
  role: string;
  roles: string[];
  mobile: string | null;
  current: string;
  devices: { id: string; device: string; createdAt: string; role: string }[];
};
type Mode = 'activate' | 'reset' | 'mfa' | 'account' | 'bind' | 'grant' | 'password';
const titles = {
  activate: 'Create password',
  password: 'Change password',
  reset: 'Reset password',
  mfa: 'Two-step verification',
  account: 'Account security',
  bind: 'Verify mobile',
  grant: 'Manage extra roles',
};
const action =
  'min-h-11 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] transition hover:brightness-95 disabled:opacity-60';
const link =
  'rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium transition hover:bg-slate-50';
function OtpPrompt({ ticket }: { ticket: Challenge }) {
  if (ticket.recoveryOnly)
    return (
      <Notice warning>SMS is unavailable. Use a saved recovery code or your first sign-in code.</Notice>
    );
  return (
    <div className="grid min-w-0 gap-2 rounded-2xl bg-slate-50 p-4 text-sm leading-5" role="status">
      {ticket.mockCode ? (
        <>
          <span className="font-semibold">Local demo · No SMS sent</span>
          <strong className="font-mono text-2xl tracking-[.25em]">{ticket.mockCode}</strong>
        </>
      ) : (
        <span>
          Check your mobile ending in <b>{ticket.last4}</b> for the six-digit code.
        </span>
      )}
      <span className="text-xs text-slate-600">Valid for 5 minutes. Use only the latest code.</span>
    </div>
  );
}
function deviceName(agent: string) {
  const browser = /Edg/i.test(agent)
    ? 'Edge'
    : /OPR\//.test(agent)
      ? 'Opera'
      : /Firefox|FxiOS/.test(agent)
        ? 'Firefox'
        : /Chrome|CriOS/.test(agent)
          ? 'Chrome'
          : /Safari/.test(agent)
            ? 'Safari'
            : 'Browser';
  const os = /Android/.test(agent)
    ? 'Android'
    : /iPhone|iPad/.test(agent)
      ? 'iOS'
      : /Windows/.test(agent)
        ? 'Windows'
        : /Macintosh/.test(agent)
          ? 'macOS'
          : /Linux/.test(agent)
            ? 'Linux'
            : '';
  return os ? browser + ' on ' + os : browser;
}
function Field({
  name,
  label,
  initial = '',
  type = 'text',
  auto = 'off',
}: {
  name: string;
  label: string;
  initial?: string;
  type?: string;
  auto?: string;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <Input
        name={name}
        defaultValue={initial}
        inputMode={name === 'otp' ? 'numeric' : undefined}
        maxLength={name === 'otp' ? 6 : undefined}
        placeholder={name === 'otp' ? 'Enter 6 digits' : undefined}
        required
        type={type}
        autoComplete={auto}
        minLength={auto === 'new-password' ? 12 : undefined}
        className="h-11 min-w-0 rounded-xl border border-slate-300 px-3 text-base font-normal outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] aria-[invalid=true]:border-rose-500 sm:text-sm"
      />
      <Hint name={name} />
    </label>
  );
}
export default function Access({
  mode,
  challenge,
  academy,
  identifier,
  close,
  success,
  logout,
}: {
  mode: Mode;
  challenge?: Challenge;
  academy?: string;
  identifier?: string;
  close: () => void;
  success?: () => Promise<void>;
  logout?: () => void;
}) {
  const [view, setView] = useState(mode);
  const [details, setDetails] = useState({ academy, identifier, mobile: '' });
  const [ticket, setTicket] = useState(challenge);
  const [recover, setRecover] = useState(!!challenge?.recoveryOnly);
  const [codes, setCodes] = useState<string[]>();
  const [info, setInfo] = useState<Devices>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { dialog, dismiss, motion } = useDialogMotion();
  useEffect(() => {
    const node = dialog.current!,
      root = document.documentElement,
      overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    node.showModal();
    return () => {
      root.style.overflow = overflow;
      node.close();
    };
  }, [dialog]);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setInfo(await api<Devices>('devices'));
  }
  useEffect(() => {
    if (mode === 'account') void run(refresh);
  }, [mode]);
  function back() {
    if (busy || codes) return;
    if (mode === 'account' && view !== 'account') {
      setView('account');
      setTicket(undefined);
      setError('');
    } else dismiss(close);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    void run(async () => {
      if (codes) {
        await success?.();
        return;
      }
      if (view === 'password') {
        await api('password/change', 'POST', { current: data.current, password: data.password });
        toast.success('Password changed. Other sessions and remembered browsers were removed.');
        setView('account');
        await refresh();
        return;
      }
      if (view === 'grant') {
        await api('grant', 'POST', {
          identifier: data.identifier,
          role: data.role,
          enable: data.action === 'add',
        });
        toast.success('Role access updated');
        setView('account');
        await refresh();
        return;
      }
      if (view === 'mfa') {
        const result = await api<{ codes?: string[] }>('mfa', 'POST', {
          ticket: ticket?.ticket,
          code: data.otp || data.code,
          remember: !recover && data.remember === 'on',
        });
        if (result.codes) setCodes(result.codes);
        else await success?.();
        return;
      }
      if (!ticket) {
        setDetails({ academy: data.academy, identifier: data.identifier, mobile: data.mobile });
        setTicket(
          await api<Challenge>(
            view === 'bind' ? 'bind' : 'otp',
            'POST',
            view === 'bind' ? data : { ...data, kind: view },
          ),
        );
        return;
      }
      await api('confirm', 'POST', { ticket: ticket.ticket, code: data.otp, password: data.password });
      toast.success(view === 'bind' ? 'Mobile verified' : 'Password saved. Sign in to continue.');
      if (view === 'bind') {
        setTicket(undefined);
        setView('account');
        await refresh();
      } else dismiss(close);
    });
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="access-title"
      className={
        motion +
        'm-auto max-h-[90dvh] w-[min(94vw,460px)] overflow-y-auto overscroll-contain rounded-3xl bg-white text-left text-slate-900 shadow-2xl backdrop:bg-slate-950/35 backdrop:backdrop-blur-sm'
      }
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
    >
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-5 py-4">
        <ShieldCheck className="text-[var(--brand)]" />
        <h2 className="flex-1 font-display text-lg font-bold" id="access-title">
          {codes ? 'Save your recovery codes' : titles[view]}
        </h2>
        {!codes && (
          <button
            aria-label={mode === 'account' && view !== 'account' ? 'Back' : 'Close'}
            onClick={back}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            {mode === 'account' && view !== 'account' ? <ArrowLeft size={18} /> : <X size={18} />}
          </button>
        )}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 p-4 text-sm sm:p-5">
        {view === 'account' ? (
          info ? (
            <div className="grid min-w-0 grid-cols-1 gap-4">
              <div className="flex items-center gap-2 rounded-2xl bg-slate-50 p-3">
                <Smartphone size={18} />
                <span className="flex-1">
                  {info.mobile ? 'Verified · •••• ' + info.mobile : 'Mobile not verified'}
                </span>
                <button className={link} onClick={() => setView('bind')}>
                  {info.mobile ? 'Change' : 'Verify'}
                </button>
              </div>
              <button type="button" className={link} onClick={() => setView('password')}>
                Change password
              </button>
              <strong>Workspace role</strong>
              <div className="flex flex-wrap gap-2">
                {info.roles.map((role) => (
                  <button
                    key={role}
                    disabled={busy || role === info.role}
                    className={role === info.role ? action : link}
                    onClick={() =>
                      run(async () => {
                        await api('switch', 'POST', { role });
                        location.reload();
                      })
                    }
                  >
                    {role}
                  </button>
                ))}
              </div>
              {info.role === 'ADMIN' && (
                <button className={link} onClick={() => setView('grant')}>
                  Manage extra roles
                </button>
              )}
              <strong>Sessions &amp; remembered browsers</strong>
              {info.devices.map((d) => (
                <div
                  key={d.id}
                  className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b pb-3 sm:gap-3"
                >
                  {/Android|iPhone|iPad/.test(d.device) ? (
                    <Smartphone size={18} />
                  ) : (
                    <Monitor size={18} />
                  )}
                  <div className="min-w-0 break-words">
                    <b>{deviceName(d.device)}</b>
                    <div className="mt-1 text-xs leading-5 text-slate-500">
                      {d.role.startsWith('TRUST_') ? 'Remembered for 30 days' : d.role} ·{' '}
                      {new Date(d.createdAt).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </div>
                  </div>
                  {d.id === info.current ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">
                      This device
                    </span>
                  ) : (
                    <button
                      className={link}
                      onClick={() =>
                        run(async () => {
                          await api('revoke', 'POST', { id: d.id });
                          await refresh();
                        })
                      }
                    >
                      {d.role.startsWith('TRUST_') ? 'Forget' : 'Sign out'}
                    </button>
                  )}
                </div>
              ))}
              {info.devices.length > 1 && (
                <button
                  className={link}
                  onClick={() =>
                    run(async () => {
                      await api('revoke', 'POST', { id: 'others' });
                      await refresh();
                    })
                  }
                >
                  Sign out other devices
                </button>
              )}
              <button className={action} onClick={logout}>
                Sign out
              </button>
            </div>
          ) : (
            !error && 'Loading sessions…'
          )
        ) : (
          <ValidatedForm
            key={view + (ticket?.ticket || '') + !!codes}
            className="grid min-w-0 grid-cols-1 gap-4 motion-safe:animate-reveal"
            onSubmit={submit}
          >
            {codes ? (
              <>
                <Notice warning>
                  Keep these single-use codes somewhere safe. They will only appear once.
                </Notice>
                <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 font-mono text-xs min-[390px]:grid-cols-2">
                  {codes.map((c) => (
                    <code key={c}>{c}</code>
                  ))}
                </div>
                <a
                  className={link}
                  href={'data:text/plain;charset=utf-8,' + encodeURIComponent(codes.join('\n'))}
                  download="cohortos-recovery.txt"
                >
                  Download recovery codes
                </a>
              </>
            ) : view === 'password' ? (
              <>
                <p className="text-sm leading-5 text-slate-600">
                  Use your current password. No SMS is needed. Other devices will be signed out.
                </p>
                <Field name="current" label="Current password" type="password" auto="current-password" />
                <PasswordFields />
              </>
            ) : view === 'grant' ? (
              <>
                <Field name="identifier" label="Academy user ID" />
                <SelectField
                  name="role"
                  label="Extra role"
                  required
                  options={[
                    { value: 'FACULTY', label: 'Faculty' },
                    { value: 'PARENT', label: 'Parent' },
                  ]}
                />
                <SelectField
                  name="action"
                  label="Action"
                  required
                  placeholder="Choose action"
                  options={[
                    { value: 'add', label: 'Grant role' },
                    { value: 'remove', label: 'Remove role' },
                  ]}
                />
                <p>Student links and teaching assignments are managed separately.</p>
              </>
            ) : view === 'mfa' ? (
              <>
                {ticket && <OtpPrompt ticket={ticket} />}
                {recover ? (
                  <Field
                    key="backup"
                    name="code"
                    label="Recovery or first sign-in code"
                    auto="one-time-code"
                  />
                ) : (
                  <Field key="sms" name="otp" label="Verification code" auto="one-time-code" />
                )}
                {!recover && ticket?.canRemember && (
                  <label className="flex items-start gap-2 text-sm leading-5">
                    <input
                      type="checkbox"
                      name="remember"
                      className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]"
                    />
                    <span>
                      Remember this browser for 30 days
                      <span className="block text-xs text-slate-500">
                        Only on your personal device. You’ll still need your password.
                      </span>
                    </span>
                  </label>
                )}
                {ticket?.canRecover && !ticket.recoveryOnly && (
                  <button
                    type="button"
                    className="min-h-10 text-left font-semibold text-[var(--brand)]"
                    onClick={() => {
                      setRecover(!recover);
                      setError('');
                    }}
                  >
                    {recover ? 'Use verification code' : 'Use a recovery code'}
                  </button>
                )}
              </>
            ) : ticket ? (
              <>
                <OtpPrompt ticket={ticket} />
                <Field name="otp" label="Verification code" auto="one-time-code" />
                {view !== 'bind' && <PasswordFields />}
                <button
                  type="button"
                  className="text-left text-sm underline"
                  onClick={() => {
                    setTicket(undefined);
                    setError('');
                  }}
                >
                  Request a new code
                </button>
              </>
            ) : (
              <>
                {view !== 'bind' && (
                  <>
                    <p className="text-sm leading-5 text-slate-600">
                      {view === 'activate'
                        ? 'Verify your registered mobile once, then create a password. Next time, sign in with your ID or verified mobile and password.'
                        : 'Verify your mobile to reset your password. If you are already signed in, use Account security to change it without an SMS.'}
                    </p>
                    <Field name="academy" label="Academy code" initial={details.academy} />
                    <Field name="identifier" label="User ID or email" initial={details.identifier} />
                  </>
                )}
                <Field
                  name="mobile"
                  initial={details.mobile}
                  label={view === 'bind' ? 'New mobile number' : 'Registered mobile number'}
                  type="tel"
                />
                {view === 'bind' && (
                  <Field
                    name="password"
                    label="Current password"
                    type="password"
                    auto="current-password"
                  />
                )}
              </>
            )}
            <button disabled={busy} className={action}>
              {busy
                ? 'Please wait…'
                : codes
                  ? 'I saved my codes · Continue'
                  : view === 'password'
                    ? 'Save new password'
                    : view === 'grant'
                      ? 'Update access'
                      : view === 'mfa'
                        ? 'Verify and sign in'
                        : ticket
                          ? view === 'bind'
                            ? 'Verify mobile'
                            : 'Verify and save password'
                          : 'Request OTP'}
            </button>
          </ValidatedForm>
        )}
        {error && <Notice>{error}</Notice>}
      </div>
    </dialog>
  );
}
