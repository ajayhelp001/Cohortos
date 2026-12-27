'use client';
import dynamic from 'next/dynamic';
import { ArrowLeft, Building2, ShieldCheck, UserRound } from 'lucide-react';
import type { Branding, Session } from '../shared/types';
import { roles } from './navigation';
import { Notice } from '../shared/feedback';
import { api } from '../shared/request';

const AccountSecurity = dynamic(() => import('../auth/account-dialog'));

export function ProfilePage({ session, brand, back, forcedSetup = false }: { session: Session; brand: Branding; back: () => void; forcedSetup?: boolean }) {
  const { name, role, publicId } = session.user;
  const initials = name.split(' ').slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <div className="w-full min-w-0 space-y-5 pb-8">
    {forcedSetup ? <><Notice warning>Your authenticator was reset. Set up a new authenticator below, save its recovery codes, then refresh this page to return to the workspace.</Notice><button type="button" onClick={() => void api('logout', 'POST').finally(() => window.location.reload())} className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-slate-50">Sign out</button></> : <button type="button" onClick={back} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-slate-50"><ArrowLeft size={16} />Back to workspace</button>}
    <section className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm" aria-labelledby="profile-title">
      <div className="h-14 bg-[color-mix(in_srgb,var(--brand)_14%,white)] sm:h-16" />
      <div className="flex min-w-0 flex-wrap items-center gap-4 px-5 py-5 sm:px-7">
        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[var(--brand)] font-display text-xl font-bold text-[var(--ink)] shadow-sm" aria-hidden="true">{initials || <UserRound size={25} />}</div>
        <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">My profile</p><h1 id="profile-title" className="break-words font-display text-2xl font-bold">{name}</h1><p className="mt-1 text-sm text-slate-600">{roles[role]}</p></div>
      </div>
      <div className="grid gap-4 border-t border-slate-100 px-5 py-4 text-sm sm:grid-cols-2 sm:px-7">
        <div className="flex min-w-0 items-center gap-2 text-slate-600"><Building2 size={17} className="shrink-0 text-[var(--brand)]" /><span className="break-words">{brand.displayName}</span></div>
        <div className="flex min-w-0 items-center gap-2 text-slate-600"><ShieldCheck size={17} className="shrink-0 text-[var(--brand)]" /><span className="break-all">{publicId ? `User ID: ${publicId}` : 'Secure account'}</span></div>
      </div>
    </section>
    <AccountSecurity inline mode="account" close={back} />
  </div>;
}
