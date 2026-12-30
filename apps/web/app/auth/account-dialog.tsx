'use client';
import { ArrowLeft } from 'lucide-react';
import { useState, useEffect, type FormEvent } from 'react';
import { ShieldCheck, X, Smartphone, Monitor } from 'lucide-react';
import { toast } from 'sonner';
import { ValidatedForm, Input, Notice, Hint } from '../shared/feedback';
import { Checkbox } from '../shared/checkbox';
import { SelectField } from '../shared/select-field';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { QRCodeSVG } from 'qrcode.react';
import { PasswordFields } from './password-fields';
import { OtpBoxes } from './otp-boxes';
import { api } from '../shared/request';

export type Challenge = {
  ticket: string;
  last4?: string;
  canRecover?: boolean;
  canRemember?: boolean;
  recoveryOnly?: boolean;
  mockCode?: string;
  authenticator?: boolean;
};
type Devices = {
  role: string;
  roles: string[];
  mobile: string | null;
  authenticatorEnabled: boolean;
  current: string;
  devices: { id: string; device: string; createdAt: string; role: string }[];
};
type Mode = 'activate' | 'reset' | 'mfa' | 'account' | 'bind' | 'grant' | 'password' | 'totpSetup' | 'totpRecover';
const titles = {
  activate: 'Create password',
  password: 'Change password',
  reset: 'Reset password',
  mfa: 'Two-step verification',
  account: 'Account security',
  bind: 'Verify mobile',
  grant: 'Manage extra roles',
  totpSetup: 'Set up authenticator',
  totpRecover: 'Recover authenticator',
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
      {ticket.authenticator ? (
        <span>Open your authenticator app and enter its current six-digit code. Codes change every 30 seconds.</span>
      ) : ticket.mockCode ? (
        <>
          <span className="font-semibold">Local demo · No SMS sent</span>
          {ticket.last4 && <span>Registered mobile ending in <b>{ticket.last4}</b></span>}
          <strong className="font-mono text-2xl tracking-[.25em]">{ticket.mockCode}</strong>
        </>
      ) : (
        <span>
          Check your mobile ending in <b>{ticket.last4}</b> for the six-digit code.
        </span>
      )}
      <span className="text-xs text-slate-600">{ticket.authenticator ? 'Each code can be used only once.' : 'Valid for 5 minutes. Use only the latest code.'}</span>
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
  setupToken,
  close,
  success,
  logout,
  inline = false,
}: {
  mode: Mode;
  challenge?: Challenge;
  academy?: string;
  identifier?: string;
  setupToken?: string;
  close: () => void;
  success?: () => Promise<void>;
  logout?: () => void;
  inline?: boolean;
}) {
  const [view, setView] = useState(mode);
  const [details, setDetails] = useState({ academy, identifier, mobile: '' });
  const [ticket, setTicket] = useState(challenge);
  const [cooldown, setCooldown] = useState(0);
  const passwordOtp = (view === 'activate' || view === 'reset') && !setupToken;
  useEffect(() => {
    if (!ticket || !passwordOtp) return;
    const until = Date.now() + 60000;
    setCooldown(60);
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setCooldown(left);
      if (!left) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ticket, passwordOtp]);
  const [recover, setRecover] = useState(!!challenge?.recoveryOnly);
  const [codes, setCodes] = useState<string[]>();
  const [info, setInfo] = useState<Devices>();
  const [authenticatorSetup, setAuthenticatorSetup] = useState<{ secret: string; uri: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { dialog, dismiss, motion } = useDialogMotion();
  useEffect(() => {
    if (inline) return;
    const node = dialog.current!,
      root = document.documentElement,
      overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    node.showModal();
    return () => {
      root.style.overflow = overflow;
      node.close();
    };
  }, [dialog, inline]);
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
      setAuthenticatorSetup(undefined);
      setError('');
    } else if (inline) close();
    else dismiss(close);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    void run(async () => {
      if (codes) {
        if (view === 'totpRecover') {
          setCodes(undefined);
          location.reload();
          return;
        }
        if (view === 'totpSetup') {
          setCodes(undefined);
          setAuthenticatorSetup(undefined);
          setView('account');
          await refresh();
          return;
        }
        await success?.();
        return;
      }
      if (view === 'totpSetup') {
        const result = await api<{ codes: string[] }>('totp/confirm', 'POST', { code: data.otp });
        setCodes(result.codes);
        toast.success('Authenticator enabled');
        return;
      }
      if (view === 'totpRecover') {
        const result = await api<{ bridgeCode: string }>('totp/recover', 'POST', {
          password: data.password, recoveryCode: data.recoveryCode,
        });
        setCodes([result.bridgeCode]);
        toast.success('Authenticator reset. Other sessions were signed out.');
        return;
      }
      if (view === 'password') {
        await api('password/change', 'POST', { current: data.current, password: data.password,
          ...(info?.authenticatorEnabled ? { totpCode: data.totpCode } : {}) });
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
        if (view === 'activate' && setupToken) {
          setTicket(await api<Challenge>('academy-setup/start', 'POST', { token: setupToken }));
          return;
        }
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
  const content = (
    <>
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-white px-5 py-4">
        <ShieldCheck className="text-[var(--brand)]" />
        <h2 className="flex-1 font-display text-lg font-bold" id="access-title">
          {codes ? 'Save your recovery codes' : titles[view]}
        </h2>
        {!codes && (!inline || view !== 'account') && (
          <button
            aria-label={mode === 'account' && view !== 'account' ? 'Back' : 'Close'}
            onClick={back}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            {mode === 'account' && view !== 'account' ? <ArrowLeft size={18} /> : <X size={18} />}
          </button>
        )}
      </div>
      <div className={'grid min-w-0 grid-cols-1 gap-4 text-sm ' + (inline ? 'p-4 sm:p-6' : 'p-4 sm:p-5')}>
        {view === 'account' ? (
          info ? (
            <div className={inline ? 'grid min-w-0 gap-4 lg:grid-cols-2' : 'grid min-w-0 grid-cols-1 gap-4'}>
              <div className={inline ? 'grid min-w-0 content-start gap-4 rounded-2xl border border-slate-200 p-4 sm:p-5' : 'grid min-w-0 content-start gap-4'}>
              {inline && <h3 className="font-display text-base font-semibold">Sign-in security</h3>}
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
              {(info.role === 'ADMIN' || info.role === 'PLATFORM') && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="font-semibold">Authenticator app</p>
                  <p className="mt-1 text-xs text-slate-600">{info.authenticatorEnabled
                    ? 'Active. Future sign-ins use a fresh app code or a saved recovery code.'
                    : 'Add an authenticator app for future sign-ins. Keep your recovery codes offline.'}</p>
                  {!info.authenticatorEnabled && <button type="button" className={link + ' mt-3 bg-white'} onClick={() => void run(async () => {
                    setAuthenticatorSetup(await api<{ secret: string; uri: string }>('totp/setup', 'POST'));
                    setView('totpSetup');
                  })}>Set up authenticator</button>}
                  {info.role === 'PLATFORM' && info.authenticatorEnabled && <button type="button" className={link + ' mt-3 bg-white'} onClick={() => setView('totpRecover')}>Lost authenticator? Use a recovery code</button>}
                </div>
              )}
              </div>
              <div className={inline ? 'grid min-w-0 content-start gap-4 rounded-2xl border border-slate-200 p-4 sm:p-5' : 'grid min-w-0 content-start gap-4'}>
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
              </div>
              {!inline && <button className={action} onClick={logout}>Sign out</button>}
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
            ) : view === 'totpRecover' ? (
              <>
                <Notice warning>This removes your current authenticator and all saved recovery codes. Other sessions will sign out. You must set up a new authenticator before using the Company workspace.</Notice>
                <Field name="password" label="Current password" type="password" auto="current-password" />
                <Field name="recoveryCode" label="Unused saved recovery code" auto="one-time-code" />
              </>
            ) : view === 'password' ? (
              <>
                <p className="text-sm leading-5 text-slate-600">
                  Use your current password. No SMS is needed. Other devices will be signed out.
                </p>
                <Field name="current" label="Current password" type="password" auto="current-password" />
                <PasswordFields />
                {info?.authenticatorEnabled && <OtpBoxes name="totpCode" label="Fresh authenticator code" />}
              </>
            ) : view === 'totpSetup' && authenticatorSetup ? (
              <>
                <p className="text-sm text-slate-600">Scan this QR in your authenticator app. If you cannot scan it, enter the setup key. This key appears only during setup. After enabling, wait for the next code before signing in again.</p>
                <div className="mx-auto rounded-xl border border-slate-200 bg-white p-3"><QRCodeSVG value={authenticatorSetup.uri} size={180} marginSize={0} /></div>
                <div className="rounded-xl bg-slate-50 p-3"><span className="text-xs text-slate-600">Setup key</span><code className="mt-1 block break-all font-mono text-sm font-semibold">{authenticatorSetup.secret}</code></div>
                <OtpBoxes label="Current authenticator code" />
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
                  <OtpBoxes key="sms" />
                )}
                {!recover && ticket?.canRemember && (
                  <Checkbox name="remember" label="Remember this browser for 30 days" description="Only on your personal device. You’ll still need your password." />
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
                <OtpBoxes />
                {view !== 'bind' && <PasswordFields />}
                <button
                  type="button"
                  disabled={busy || (passwordOtp && cooldown > 0)}
                  className="min-h-10 text-left text-sm font-medium text-[var(--brand)] underline disabled:text-slate-500 disabled:no-underline"
                  onClick={() => {
                    if (passwordOtp) {
                      void run(async () => {
                        setTicket(await api<Challenge>('otp', 'POST', { ...details, kind: view }));
                        toast.success('New verification code ready');
                      });
                      return;
                    }
                    setTicket(undefined);
                    setError('');
                  }}
                >
                  {passwordOtp && cooldown > 0 ? 'Resend code in ' + cooldown + 's' : 'Request a new code'}
                </button>
              </>
            ) : (
              <>
                {view === 'activate' && setupToken ? <Notice>Verify the registered mobile for this academy administrator account. The setup link expires after 48 hours and can be used once.</Notice> : <>
                {view !== 'bind' && (
                  <>
                    <p className="text-sm leading-5 text-slate-600">
                      {view === 'activate'
                        ? 'First sign-in? Enter your student roll number, parent ID, faculty ID or staff ID and registered mobile. Verify the code to set your password.'
                        : 'Verify your mobile to reset your password. If you are already signed in, use Account security to change it without an SMS.'}
                    </p>
                    <Field name="academy" label="Academy code" initial={details.academy} />
                    <Field name="identifier" label="Roll number, user ID or email" initial={details.identifier} />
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
                </>}
              </>
            )}
            <button disabled={busy} className={action}>
              {busy
                ? 'Please wait…'
                : codes
                  ? 'I saved my codes · Continue'
                  : view === 'totpSetup'
                    ? 'Verify and enable'
                  : view === 'totpRecover'
                    ? 'Reset authenticator'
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
                          : view === 'activate' && setupToken ? 'Send mobile verification code' : 'Request OTP'}
            </button>
          </ValidatedForm>
        )}
        {error && <Notice>{error}</Notice>}
      </div>
    </>
  );
  if (inline) return <section aria-labelledby="access-title" className="min-w-0 overflow-hidden rounded-[20px] border border-slate-200 bg-white text-left text-slate-900 shadow-sm">{content}</section>;
  return <dialog ref={dialog} aria-labelledby="access-title" className={motion + 'm-auto max-h-[90dvh] w-[min(94vw,460px)] overflow-y-auto overscroll-contain rounded-3xl bg-white text-left text-slate-900 shadow-2xl backdrop:bg-slate-950/35 backdrop:backdrop-blur-sm'} onCancel={e => { e.preventDefault(); back(); }}>{content}</dialog>;
}
