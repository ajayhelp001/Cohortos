'use client';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { Input, Hint, ValidatedForm, Notice } from '../shared/feedback';
import { useEffect, useState, type FormEvent } from 'react';
import { Mail, LockKeyhole, ArrowRight, Layers, Building2, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { api } from '../shared/request';
import { type Challenge } from './account-dialog';
import { type Branding, type Role } from '../shared/types';
import { roles } from '../workspace/navigation';
import { base, brandTheme } from '../shared/theme';
import { portalDefaults } from './demo-portals';
const Access = dynamic(() => import('./account-dialog'));
export function Login({ onSuccess }: { onSuccess: () => Promise<void> }) {
  const [access, setAccess] = useState<'activate' | 'reset' | 'mfa'>();
  const [challenge, setChallenge] = useState<Challenge>();
  const [academy, setAcademy] = useState('');
  const [brand, setBrand] = useState<Branding>(base);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const defaults = portalDefaults(params);
    if (defaults) {
      setAcademy(defaults.academy);
      setEmail(defaults.identifier);
    }
    const setupId = params.get('setup');
    if (defaults && setupId && /^[A-Za-z0-9-]{3,80}$/.test(setupId)) {
      setEmail(setupId);
      setAccess('activate');
    }
  }, []);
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

  function changeAcademy(value: string) {
    if (value.trim().toLowerCase() !== slug) setBrand(base);
    setAcademy(value);
    setError('');
  }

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
    <main
      className="relative isolate grid min-h-svh place-items-center bg-[radial-gradient(ellipse_at_top,white,color-mix(in_srgb,var(--brand)_9%,white))] px-4 py-7 text-slate-900"
      style={brandTheme(brand)}
    >
      {access && (
        <Access
          mode={access}
          academy={slug}
          identifier={email}
          challenge={challenge}
          close={() => {
            setAccess(undefined);
            setChallenge(undefined);
          }}
          success={onSuccess}
        />
      )}
      <svg
        className="absolute inset-0 -z-10 h-full w-full fill-none stroke-[var(--brand)] opacity-15"
        aria-hidden="true"
        viewBox="0 0 1440 850"
        preserveAspectRatio="none"
      >
        {Array.from({ length: 32 }, (_, i) => (
          <path
            key={i}
            d={`M-10 ${310 + i * 9} C290 ${270 + i * 15} 295 ${790 - i * 8} 715 ${665 - i * 4} S1120 ${175 + i * 15} 1450 ${240 + i * 6}`}
          />
        ))}
      </svg>
      <div className="w-full min-w-0 max-w-[436px] break-words text-center [&_section]:my-6 [&_section]:rounded-3xl [&_section]:border [&_section]:border-slate-200 [&_section]:bg-white [&_section]:p-5 sm:[&_section]:p-9 [&_section]:shadow-xl [&_section]:shadow-slate-900/5 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_p]:mt-2 [&_p]:text-sm [&_p]:text-slate-500 [&_form]:mt-6 [&_form]:text-left [&_label]:mb-1.5 [&_label]:mt-4 [&_label]:block [&_label]:text-sm [&_label]:font-medium [&_details]:mt-5 [&_details]:text-sm [&_details]:text-slate-600 [&_summary]:cursor-pointer [&_details_button]:rounded-lg [&_details_button]:bg-slate-100 [&_details_button]:p-2">
        <header>
          <div className="flex items-center justify-center gap-3 text-3xl tracking-tight [&_span]:grid [&_span]:size-11 [&_span]:shrink-0 [&_span]:place-items-center [&_span]:rounded-xl [&_span]:bg-[var(--brand)] [&_span]:text-[var(--ink)] [&_img]:size-11 [&_img]:object-contain">
            {brand.logoUrl ? (
              <img src={brand.logoUrl} referrerPolicy="no-referrer" alt="" />
            ) : (
              <span>
                <Layers size={25} />
              </span>
            )}
            <strong>{brand.displayName}</strong>
          </div>
          <p>{brand.tagline}</p>
        </header>
        <section className="motion-safe:animate-reveal" aria-labelledby="login-title">
          <h1 id="login-title">Welcome back</h1>
          <p>Sign in to your workspace</p>
          <ValidatedForm onSubmit={login} aria-busy={busy}>
            <label htmlFor="academy">Academy code</label>
            <div className="has-[input[aria-invalid=true]]:!border-rose-500 has-[input[aria-invalid=true]]:!ring-rose-100 flex h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white pl-3 text-slate-500 shadow-sm focus-within:border-[var(--brand)] focus-within:ring-4 focus-within:ring-slate-100 [&_input]:h-full [&_input]:min-w-0 [&_input]:flex-1 [&_input]:rounded-xl [&_input]:pr-2 [&_input]:text-base sm:[&_input]:text-sm [&_input]:text-slate-900 [&_input]:outline-none [&_svg]:size-[18px] [&_button]:grid [&_button]:size-11 [&_button]:place-items-center">
              <Building2 />
              <Input
                id="academy"
                name="academy"
                value={academy}
                onChange={(e) => changeAcademy(e.target.value)}
                placeholder="Enter your academy code"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={50}
                required
              />
            </div>
            <Hint name="academy" />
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
          {process.env.NODE_ENV === 'development' && (
            <details>
              <summary>Local demo accounts</summary>
              <div className="flex flex-wrap gap-2 justify-center mt-3">
                {(Object.keys(roles) as Role[])
                  .filter((r) => r !== 'STAFF')
                  .map((role) => (
                    <button
                      type="button"
                      disabled={busy}
                      key={role}
                      onClick={(e) => {
                        changeAcademy(role === 'PLATFORM' ? 'platform' : 'demo');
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
        </section>
        <p className="text-center text-sm text-slate-600">
          Need access? Contact your academy administrator.
        </p>
      </div>
    </main>
  );
}
