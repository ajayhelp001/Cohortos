'use client';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { Input, Hint, ValidatedForm, Notice } from '../shared/feedback';
import { useEffect, useState, type FormEvent } from 'react';
import { Mail, LockKeyhole, ArrowRight, Layers, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { api } from '../shared/request';
import { type Challenge } from './account-dialog';
import { type Branding, type Role } from '../shared/types';
import { roles } from '../workspace/navigation';
import { base, brandTheme } from '../shared/theme';
import { portalDefaults } from './demo-portals';
const Access = dynamic(() => import('./account-dialog'));
export function Login({ onSuccess, portalAcademy }: { onSuccess: () => Promise<void>; portalAcademy: string }) {
  const [access, setAccess] = useState<'activate' | 'reset' | 'mfa'>();
  const [challenge, setChallenge] = useState<Challenge>();
  const [setupToken, setSetupToken] = useState('');
  const [academy, setAcademy] = useState('');
  const [brand, setBrand] = useState<Branding>(base);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setAcademy(portalAcademy);
    const params = new URLSearchParams(window.location.search);
    const defaults = portalDefaults(params);
    if (defaults?.academy === portalAcademy) setEmail(defaults.identifier);
    const setupId = params.get('setup');
    const familyId = new URLSearchParams(window.location.hash.slice(1)).get('activate');
    if (portalAcademy !== 'platform' && !setupId && familyId && /^[a-z0-9-]{1,120}$/i.test(familyId)) {
      setEmail(familyId);
      setAccess('activate');
      window.history.replaceState(null, '', window.location.pathname);
    }
    if (portalAcademy !== 'platform' && setupId && /^[a-f0-9]{64}$/.test(setupId)) {
      setSetupToken(setupId);
      setAccess('activate');
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [portalAcademy]);
  const slug = academy.trim().toLowerCase();

  useEffect(() => {
    if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(slug) || slug === 'platform') return;
    let alive = true;
    const timer = setTimeout(() => {
      api<Branding>('public/branding/' + slug)
        .then((b) => {
          if (alive) setBrand(b);
        })
        .catch(() => {
          if (alive) setBrand(base);
        });
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [slug]);

  async function login(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<Challenge>('login', 'POST', {
        academy: slug,
        identifier: email.trim(),
        password: pass,
      });
      if (result.ticket) {
        setChallenge(result);
        setPass('');
        setAccess('mfa');
        return;
      }
      await onSuccess();
      toast.success('Signed in successfully');
    } catch (e) {
      setError(
        e instanceof TypeError
          ? 'Unable to connect. Check your network and try again.'
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-svh place-items-center bg-[#ecebe8] px-4 py-6 text-slate-900 sm:px-8 sm:py-10" style={brandTheme(brand)}>
      {access && (
        <Access
          mode={access}
          academy={slug}
          identifier={email}
          challenge={challenge}
          setupToken={setupToken}
          close={() => {
            setAccess(undefined);
            setChallenge(undefined);
            setSetupToken('');
          }}
          success={onSuccess}
        />
      )}
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-5 flex items-center gap-3 px-1 lg:hidden">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--brand)] text-[var(--ink)]">
            {brand.logoUrl ? <img src={brand.logoUrl} referrerPolicy="no-referrer" alt="" className="size-9 object-contain" /> : <Layers size={24} />}
          </div>
          <div className="min-w-0"><strong className="block truncate font-display text-lg">{brand.displayName}</strong><p className="truncate text-xs text-slate-500">{brand.tagline}</p></div>
        </header>
        <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 lg:min-h-[640px] lg:grid-cols-[1.04fr_.96fr]">
          <aside className="relative hidden overflow-hidden bg-[color-mix(in_srgb,var(--brand)_8%,white)] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
            <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 size-[28rem] rounded-full border border-[var(--brand)] opacity-10"><div className="absolute inset-10 rounded-full border border-[var(--brand)]"/><div className="absolute inset-20 rounded-full border border-[var(--brand)]"/><div className="absolute inset-32 rounded-full border border-[var(--brand)]"/></div>
            <div className="relative flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--brand)] text-[var(--ink)]">
                {brand.logoUrl ? <img src={brand.logoUrl} referrerPolicy="no-referrer" alt="" className="size-10 object-contain" /> : <Layers size={25} />}
              </span>
              <div className="min-w-0"><strong className="block truncate font-display text-xl">{brand.displayName}</strong><p className="truncate text-xs text-slate-500">{brand.tagline}</p></div>
            </div>
            <div className="relative max-w-lg py-12">
              <span className="mb-6 grid size-14 place-items-center rounded-2xl border border-slate-200 bg-white text-[var(--brand)] shadow-sm"><LockKeyhole size={25}/></span>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--brand)]">SECURE WORKSPACE</p>
              <h1 className="mt-4 font-display text-4xl font-bold leading-[1.12] tracking-tight xl:text-5xl">Everything you need, in one place.</h1>
              <p className="mt-5 max-w-md text-base leading-7 text-slate-600">Sign in to continue to your workspace, account details and the work that matters to you.</p>
            </div>
            <p className="relative text-xs text-slate-500">{brand.displayName} · Secure sign in</p>
          </aside>
          <section className="flex min-w-0 flex-col justify-center p-5 sm:p-8 lg:p-10 xl:p-14" aria-labelledby="login-title">
            <div className="mb-7 hidden items-center gap-2 text-sm font-semibold text-slate-500 lg:flex"><span className="size-2 rounded-full bg-emerald-500"/> Account access</div>
            <div className="mb-6 flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,white)] text-[var(--brand)]"><LockKeyhole size={21}/></span>
              <div><p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand)]">SIGN IN</p><h2 id="login-title" className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">Welcome back</h2></div>
            </div>
            <p className="text-sm text-slate-600">Use your account details to enter this workspace.</p>
            <div className="[&_form]:mt-6 [&_label]:mb-1.5 [&_label]:mt-4 [&_label]:block [&_label]:text-sm [&_label]:font-medium [&_details]:mt-5 [&_details]:text-sm [&_details]:text-slate-600 [&_summary]:cursor-pointer [&_details_button]:rounded-lg [&_details_button]:bg-slate-100 [&_details_button]:p-2">
          <ValidatedForm onSubmit={login} aria-busy={busy}>
            <label htmlFor="email">User ID, verified mobile or email</label>
            <div className="has-[input[aria-invalid=true]]:!border-rose-500 has-[input[aria-invalid=true]]:!ring-rose-100 flex h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white pl-3 text-slate-500 shadow-sm focus-within:border-[var(--brand)] focus-within:ring-4 focus-within:ring-slate-100 [&_input]:h-full [&_input]:min-w-0 [&_input]:flex-1 [&_input]:rounded-xl [&_input]:pr-2 [&_input]:text-base sm:[&_input]:text-sm [&_input]:text-slate-900 [&_input]:outline-none [&_svg]:size-[18px] [&_button]:grid [&_button]:size-11 [&_button]:place-items-center">
              <Mail />
              <Input
                id="email"
                name="identifier"
                type="text"
                autoCapitalize="none"
                spellCheck={false}
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="User ID, mobile or email"
                required
              />
            </div>
            <Hint name="identifier" />
            {portalAcademy !== 'platform' && <p className="mt-1 text-xs leading-5 text-slate-500">Student: six-digit roll number, including leading zeros. Parent: issued parent ID; one parent account can show multiple children.</p>}
            <label htmlFor="password">Password</label>
            <div className="has-[input[aria-invalid=true]]:!border-rose-500 has-[input[aria-invalid=true]]:!ring-rose-100 flex h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white pl-3 text-slate-500 shadow-sm focus-within:border-[var(--brand)] focus-within:ring-4 focus-within:ring-slate-100 [&_input]:h-full [&_input]:min-w-0 [&_input]:flex-1 [&_input]:rounded-xl [&_input]:pr-2 [&_input]:text-base sm:[&_input]:text-sm [&_input]:text-slate-900 [&_input]:outline-none [&_svg]:size-[18px] [&_button]:grid [&_button]:size-11 [&_button]:place-items-center">
              <LockKeyhole />
              <Input
                id="password"
                name="password"
                type={show ? 'text' : 'password'}
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                aria-label={show ? 'Hide password' : 'Show password'}
                onClick={() => setShow((current) => !current)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <Hint name="password" />
            {error && <Notice>{error}</Notice>}
            <button
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] font-semibold text-[var(--ink)] shadow-md hover:brightness-95"
              type="submit"
              disabled={busy}
            >
              {busy ? 'Signing in…' : 'Sign in'}
              {busy ? (
                <RefreshCw className="motion-safe:animate-spin" size={17} />
              ) : (
                <ArrowRight size={17} />
              )}
            </button>
          </ValidatedForm>
          <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm font-semibold text-slate-700">
            <button onClick={() => setAccess('activate')} className="py-1 hover:underline">
              Create password
            </button>
            <button onClick={() => setAccess('reset')} className="py-1 hover:underline">
              Forgot password?
            </button>
          </div>
          {process.env.NODE_ENV === 'development' && (portalAcademy === 'platform' || portalAcademy === 'demo') && (
            <details>
              <summary>Local demo accounts</summary>
              <div className="flex flex-wrap gap-2 justify-center mt-3">
                {(Object.keys(roles) as Role[])
                  .filter((r) => r !== 'STAFF' && (portalAcademy === 'platform' ? r === 'PLATFORM' : r !== 'PLATFORM'))
                  .map((role) => (
                    <button
                      type="button"
                      disabled={busy}
                      key={role}
                      onClick={(e) => {
                        setEmail(
                          role === 'PLATFORM'
                            ? 'owner@cohortos.test'
                            : role.toLowerCase() + '@demo.test',
                        );
                        setPass('');
                        setShow(false);
                        e.currentTarget.closest('details')?.removeAttribute('open');
                        document.getElementById('password')?.focus();
                      }}
                    >
                      {roles[role]}
                    </button>
                  ))}
              </div>
            </details>
          )}
            </div>
            {portalAcademy !== 'platform' && <p className="mt-6 border-t border-slate-100 pt-5 text-xs leading-5 text-slate-500">Need access? Contact your academy administrator.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}
