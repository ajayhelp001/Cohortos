'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, BadgeCheck, Building2, Eye, EyeOff, KeyRound, LockKeyhole, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { api } from '../shared/request';
import { OtpBoxes } from '../auth/otp-boxes';
import { Hint, Input, Notice, ValidatedForm } from '../shared/feedback';

type Challenge = { ticket: string; authenticator?: boolean; canRecover?: boolean };
type Partner = { name: string; code: string; createdAt: string; mobileLast4: string; panLast4: string; bankAccountLast4: string; authenticatorRequired?: boolean };

export default function ReferralPanel() {
  const [setup, setSetup] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [forgot, setForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetDelivery, setResetDelivery] = useState<'QUEUED' | 'LOCAL_PREVIEW' | 'UNAVAILABLE'>('QUEUED');
  const [successMessage, setSuccessMessage] = useState('');
  const [password, setPassword] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [challenge, setChallenge] = useState<Challenge>();
  const [secret, setSecret] = useState('');
  const [recovery, setRecovery] = useState<string[]>([]);
  const [partner, setPartner] = useState<Partner>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const initialized = useRef(false);
  const [resuming, setResuming] = useState(false);
  const [retryEnrollment, setRetryEnrollment] = useState(false);
  async function resumeEnrollment() {
    setResuming(true);
    setRetryEnrollment(false);
    try {
      const result = await api<{ secret: string }>('totp/setup', 'POST');
      setSecret(result.secret);
    } catch (cause) {
      setRetryEnrollment(true);
      throw cause;
    } finally { setResuming(false); }
  }
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const token = new URLSearchParams(location.search).get('setup') || '';
    if (/^[a-f0-9]{64}$/.test(token)) {
      setSetup(token);
      history.replaceState(null, '', '/referral');
      return;
    } else {
      const reset = new URLSearchParams(location.search).get('reset') || '';
      if (/^[a-f0-9]{64}$/.test(reset)) {
        setResetToken(reset);
        history.replaceState(null, '', '/referral');
        return;
      }
    }
    void api<Partner>('partners/me').then(value => {
      if (value.authenticatorRequired) void run(resumeEnrollment);
      else setPartner(value);
    }).catch(() => {});
  }, []);
  async function run(work: () => Promise<void>) {
    setBusy(true); setError('');
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : 'Request failed. Try again.'); }
    finally { setBusy(false); }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const submittedCode = String(new FormData(e.currentTarget).get('otp') || '');
    const submittedEmail = String(new FormData(e.currentTarget).get('email') || '').trim().toLowerCase();
    if (forgot) {
      await run(async () => {
        const result = await api<{ delivery: 'QUEUED' | 'LOCAL_PREVIEW' | 'UNAVAILABLE' }>('partner-password-reset/start', 'POST', { email: submittedEmail });
        setResetEmail(submittedEmail);
        setResetDelivery(result.delivery);
        setResetSent(true);
      });
      return;
    }
    if (setup) {
      await run(async () => {
        await api('partner-setup', 'POST', { token: setup, password });
        setSetup(''); setPassword('');
        await resumeEnrollment();
      });
      return;
    }
    if (resetToken) {
      await run(async () => {
        await api('partner-password-reset/complete', 'POST', { token: resetToken, password });
        setResetToken(''); setPassword(''); setSuccessMessage('Password reset. Sign in with your new password and authenticator code.');
      });
      return;
    }
    if (challenge) {
      await run(async () => {
        const result = await api<{ codes?: string[] }>('mfa', 'POST', { ticket: challenge.ticket, code: submittedCode });
        if (result.codes) setRecovery(result.codes);
        else setPartner(await api<Partner>('partners/me'));
        setChallenge(undefined);
      });
      return;
    }
    if (secret) {
      await run(async () => {
        const result = await api<{ codes: string[] }>('totp/confirm', 'POST', { code: submittedCode });
        setRecovery(result.codes); setSecret('');
      });
      return;
    }
    await run(async () => {
      const result = await api<Challenge>('login', 'POST', { academy: 'referral', identifier: identifier.trim(), password });
      setChallenge(result); setPassword('');
    });
  }
  async function signOut() { await api('logout', 'POST').catch(() => {}); setPartner(undefined); setRecovery([]); setChallenge(undefined); }
  if (retryEnrollment) return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 p-4">
      <section className="w-full max-w-md rounded-2xl border bg-white p-6">
        <h1 className="text-lg font-semibold">Finish authenticator setup</h1>
        <Notice>{error || 'Unable to load the setup key.'}</Notice>
        <button type="button" disabled={busy} onClick={() => void run(resumeEnrollment)}
          className="min-h-11 rounded-xl bg-[#635BDF] px-4 font-semibold text-white">Retry setup</button>
        <button type="button" onClick={() => location.reload()} className="ml-4 text-sm underline">Reload page</button>
      </section>
    </main>
  );
  const heading = setup ? 'Set up your partner account' : resetToken ? 'Create a new password' : forgot ? (resetSent ? 'Check your email' : 'Reset your password') : secret ? 'Set up your authenticator' : challenge ? 'Two-step verification' : 'Welcome back';
  const description = setup ? 'Create a private password, then secure your account with an authenticator app.' : resetToken ? 'Choose a new password. Your authenticator will still be required when you sign in.' : forgot ? (resetSent ? 'If an active partner account matches that email, a one-time reset link is on its way.' : 'Enter your registered partner email. We will send a one-time reset link if an active account matches.') : secret ? 'Add the setup key to your authenticator app and enter its current code.' : challenge ? 'Enter the current six-digit code from your authenticator app.' : 'Sign in to your CohortOS partner workspace.';
  const submitLabel = busy ? 'Please wait…' : setup ? 'Continue to authenticator' : resetToken ? 'Set new password' : forgot ? 'Send reset link' : secret ? 'Enable authenticator' : challenge ? 'Verify and sign in' : 'Sign in';
  return <main className="grid min-h-svh place-items-center bg-[#ecebe8] px-4 py-6 text-slate-900 sm:px-8 sm:py-10">
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-5 flex items-center gap-3 px-1 lg:hidden">
        <span className="grid size-10 place-items-center rounded-xl bg-[#635BDF] text-white"><Building2 size={21}/></span>
        <div><p className="font-display text-lg font-bold leading-tight">CohortOS</p><p className="text-xs text-slate-500">Partner workspace</p></div>
      </header>
      {resuming ? <p role="status">Loading authenticator setup…</p> : partner && !partner.authenticatorRequired && !recovery.length && !secret && !resetToken && !setup ? <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-8">
        <div className="flex flex-wrap items-start gap-3"><div className="mr-auto"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">PARTNER WORKSPACE</p><h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">Welcome, {partner.name}</h1><p className="mt-1 text-sm text-slate-600">Your partner account is active and protected.</p></div><button onClick={() => void signOut()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50"><LogOut size={16}/> Sign out</button></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Info label="Partner ID" value={partner.code}/><Info label="Registered mobile" value={'•••• ' + partner.mobileLast4}/><Info label="PAN" value={'••••••' + partner.panLast4}/><Info label="Bank account" value={'•••• ' + partner.bankAccountLast4}/></div>
        <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm text-slate-700"><p className="font-semibold">Referral dashboard</p><p className="mt-1">Lead tracking and commission details will appear here when the Phase 3 referral module is enabled.</p></div>
      </section> : recovery.length ? <section className="mx-auto max-w-xl rounded-3xl border border-amber-200 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-8"><div className="mb-5 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-amber-50 text-amber-700"><KeyRound size={21}/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-amber-800">ONE-TIME BACKUP</p><h1 className="font-display text-xl font-bold">Save your recovery codes</h1></div></div><p className="text-sm leading-6 text-slate-600">Each code works once. Store these privately; they are shown only now and cannot be reopened later.</p><div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm sm:grid-cols-3">{recovery.map(value => <span key={value} className="rounded-lg bg-white px-3 py-2 text-center">{value}</span>)}</div><button onClick={() => { setRecovery([]); location.reload(); }} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#635BDF] px-4 font-semibold text-white hover:brightness-95"><BadgeCheck size={17}/> I saved my codes</button></section> : <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 lg:min-h-[650px] lg:grid-cols-[1.04fr_.96fr]">
        <aside className="relative hidden overflow-hidden bg-[#f5f4ff] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 size-[26rem] rounded-full border border-[#635BDF]/10"><div className="absolute inset-8 rounded-full border border-[#635BDF]/10"/><div className="absolute inset-16 rounded-full border border-[#635BDF]/10"/><div className="absolute inset-24 rounded-full border border-[#635BDF]/10"/></div>
          <div className="relative flex items-center gap-3"><span className="grid size-12 place-items-center rounded-2xl bg-[#635BDF] text-white shadow-sm"><Building2 size={23}/></span><div><p className="font-display text-xl font-bold leading-tight">CohortOS</p><p className="text-xs text-slate-500">Teach better. Manage smarter.</p></div></div>
          <div className="relative max-w-lg py-12"><span className="mb-6 grid size-14 place-items-center rounded-2xl border border-indigo-100 bg-white text-[#635BDF] shadow-sm"><ShieldCheck size={26}/></span><p className="text-xs font-bold uppercase tracking-[.18em] text-[#635BDF]">PARTNER PORTAL</p><h1 className="mt-4 font-display text-4xl font-bold leading-[1.12] tracking-tight xl:text-5xl">A secure place for your partner account.</h1><p className="mt-5 max-w-md text-base leading-7 text-slate-600">Sign in with your Partner ID or registered email. Your account uses a password and authenticator verification.</p>
            <div className="mt-8 grid gap-3 text-sm text-slate-700"><div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white text-emerald-700"><BadgeCheck size={17}/></span>Private partner identity</div><div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white text-emerald-700"><LockKeyhole size={17}/></span>Password plus two-step sign-in</div></div>
          </div>
          <p className="relative text-xs text-slate-500">Only your partner account is available in this workspace.</p>
        </aside>
        <section className="flex min-w-0 flex-col justify-center p-5 sm:p-8 lg:p-10 xl:p-14" aria-labelledby="partner-login-title">
          <div className="mb-7 hidden items-center gap-2 text-sm font-semibold text-slate-500 lg:flex"><span className="size-2 rounded-full bg-emerald-500"/> Secure partner access</div>
          <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-[#635BDF]"><ShieldCheck size={21}/></span><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wider text-[#635BDF]">PARTNER ACCOUNT</p><h2 id="partner-login-title" className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2><p className="mt-2 max-w-md text-sm leading-6 text-slate-600">{description}</p></div></div>
          {error && <div className="mt-5"><Notice>{error}</Notice></div>}
          {successMessage && <div role="status" className="mt-5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm leading-5 text-emerald-900"><BadgeCheck size={17} className="mt-0.5 shrink-0"/>{successMessage}</div>}
          {forgot && resetSent && <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm leading-6 text-slate-700"><p className="font-semibold">{resetDelivery === 'QUEUED' ? 'Reset email requested' : resetDelivery === 'LOCAL_PREVIEW' ? 'Local preview only' : 'Email delivery unavailable'}</p><p className="mt-1">{resetDelivery === 'QUEUED' ? `If an active partner account matches, a one-time link was sent to ${resetEmail}. It expires in 30 minutes. Check spam if it does not arrive.` : resetDelivery === 'LOCAL_PREVIEW' ? 'Local development does not send email. The request is a preview only; self-service email reset becomes available after Company Brevo mail is enabled in a deployed environment.' : 'Company email delivery is not enabled yet. Ask the Company Owner to enable Brevo mail, then request another link.'}</p><p className="mt-2 text-xs text-slate-600">This status does not confirm whether the email is registered.</p></div>}
          {secret && <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><KeyRound size={17} className="text-[#635BDF]"/> Authenticator setup key</div><code className="mt-3 block break-all rounded-xl border border-indigo-100 bg-white p-3 font-mono text-sm">{secret}</code><p className="mt-2 text-xs leading-5 text-slate-600">Keep this key private. CohortOS stores only its encrypted form.</p></div>}
          <ValidatedForm onSubmit={submit} aria-busy={busy} className="mt-6 grid gap-4">
            {forgot && !resetSent && <div><label htmlFor="partner-reset-email" className="mb-1.5 block text-sm font-semibold">Registered partner email</label><div className="flex h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white px-3 shadow-sm transition focus-within:border-[#635BDF] focus-within:ring-4 focus-within:ring-indigo-100"><UserRound size={18} className="shrink-0 text-slate-500"/><Input id="partner-reset-email" name="email" type="email" required maxLength={180} autoComplete="email" value={resetEmail} onChange={e=>setResetEmail(e.target.value)} placeholder="name@example.com" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"/></div><Hint name="email"/></div>}
            {!setup && !resetToken && !forgot && !challenge && !secret && <div><label htmlFor="partner-identifier" className="mb-1.5 block text-sm font-semibold">Partner ID or email</label><div className="flex h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white px-3 shadow-sm transition focus-within:border-[#635BDF] focus-within:ring-4 focus-within:ring-indigo-100"><UserRound size={18} className="shrink-0 text-slate-500"/><Input id="partner-identifier" name="identifier" required autoCapitalize="none" spellCheck={false} autoComplete="username" value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="Enter your Partner ID or email" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"/></div><Hint name="identifier"/></div>}
            {(setup || resetToken || (!forgot && !challenge && !secret)) && <div><label htmlFor="partner-password" className="mb-1.5 block text-sm font-semibold">{resetToken ? 'New password' : 'Password'}</label><div className="flex h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white px-3 shadow-sm transition focus-within:border-[#635BDF] focus-within:ring-4 focus-within:ring-indigo-100"><LockKeyhole size={18} className="shrink-0 text-slate-500"/><Input id="partner-password" name="password" required type={showPassword ? 'text' : 'password'} minLength={12} maxLength={128} autoComplete={setup || resetToken ? 'new-password' : 'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={setup || resetToken ? 'Create a password' : 'Enter your password'} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"/><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={()=>setShowPassword(value=>!value)} className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDF]">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div><Hint name="password"/>{(setup || resetToken) && <p className="mt-1.5 text-xs text-slate-500">Use at least 12 characters.</p>}</div>}
            {(challenge || secret) && <OtpBoxes name="otp" label="6-digit authenticator code"/>}
            {!resetSent && <button disabled={busy} className="mt-1 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#635BDF] px-4 font-semibold text-white shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 disabled:cursor-wait disabled:opacity-60">{submitLabel} {!busy && <ArrowRight size={17}/>}</button>}
          </ValidatedForm>
          {!setup && !resetToken && !challenge && !secret && <div className="mt-4 flex justify-end"><button type="button" onClick={()=>{setForgot(value=>!value);setResetSent(false);setResetEmail(identifier.includes('@')?identifier:'');setError('');}} className="min-h-9 text-sm font-semibold text-[#635BDF] hover:underline">{forgot ? 'Back to sign in' : 'Forgot password?'}</button></div>}
          {challenge?.canRecover && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">Lost your authenticator? Contact the Company Owner for verified account recovery.</p>}
          <div className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500"><LockKeyhole size={15} className="mt-0.5 shrink-0"/><p>Student and academy personal records are not available in this portal.</p></div>
        </section>
      </div>}
      <footer className="mt-5 px-1 text-center text-xs text-slate-500 lg:text-left">CohortOS · Partner workspace</footer>
    </div>
  </main>;
}function Info({label,value}:{label:string;value:string}) { return <div className="rounded-xl border border-slate-200 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-medium">{value}</p></div>; }
