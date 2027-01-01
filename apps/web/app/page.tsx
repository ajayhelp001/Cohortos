'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Hint, Input, Notice, ValidatedForm } from './shared/feedback';

export default function PortalDirectory() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  function openAcademy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const slug = code.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(slug) || ['platform', 'panel', 'referral'].includes(slug)) {
      setError('Enter the academy code provided by your academy.');
      return;
    }
    location.assign('/' + slug);
  }
  return <main className="grid min-h-svh place-items-center bg-[#ecebe8] px-4 py-6 text-slate-900 sm:px-8 sm:py-10">
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-5 flex items-center gap-3 px-1 lg:hidden">
        <span className="grid size-10 place-items-center rounded-xl bg-[#635BDF] text-white"><Building2 size={21}/></span>
        <div><p className="font-display text-lg font-bold leading-tight">CohortOS</p><p className="text-xs text-slate-500">Academy workspace</p></div>
      </header>
      <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 lg:min-h-[590px] lg:grid-cols-[1.05fr_.95fr]">
        <aside className="relative hidden overflow-hidden bg-[#f5f4ff] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 size-[28rem] rounded-full border border-[#635BDF]/10"><div className="absolute inset-10 rounded-full border border-[#635BDF]/10"/><div className="absolute inset-20 rounded-full border border-[#635BDF]/10"/><div className="absolute inset-32 rounded-full border border-[#635BDF]/10"/></div>
          <div className="relative flex items-center gap-3"><span className="grid size-12 place-items-center rounded-2xl bg-[#635BDF] text-white"><Building2 size={23}/></span><div><p className="font-display text-xl font-bold leading-tight">CohortOS</p><p className="text-xs text-slate-500">Teach better. Manage smarter.</p></div></div>
          <div className="relative max-w-lg py-12"><span className="mb-6 grid size-14 place-items-center rounded-2xl border border-indigo-100 bg-white text-[#635BDF] shadow-sm"><ShieldCheck size={26}/></span><p className="text-xs font-bold uppercase tracking-[.18em] text-[#635BDF]">YOUR ACADEMY PORTAL</p><h1 className="mt-4 font-display text-4xl font-bold leading-[1.12] tracking-tight xl:text-5xl">Learning and campus life, in one place.</h1><p className="mt-5 max-w-md text-base leading-7 text-slate-600">Open your academy’s secure workspace with the academy code shared by its administrator.</p>
            <div className="mt-8 grid gap-3 text-sm text-slate-700"><div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white text-[#635BDF]"><KeyRound size={16}/></span>One academy code opens its sign-in page</div><div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white text-emerald-700"><LockKeyhole size={16}/></span>Your account access stays private</div></div>
          </div>
          <p className="relative text-xs text-slate-500">Use the code shared by your academy administrator.</p>
        </aside>
        <section className="flex min-w-0 flex-col justify-center p-5 sm:p-8 lg:p-10 xl:p-14" aria-labelledby="academy-finder-title">
          <div className="mb-7 hidden items-center gap-2 text-sm font-semibold text-slate-500 lg:flex"><span className="size-2 rounded-full bg-emerald-500"/> Secure academy access</div>
          <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-[#635BDF]"><Building2 size={21}/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-[#635BDF]">ACADEMY SIGN IN</p><h2 id="academy-finder-title" className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">Find your academy</h2><p className="mt-2 max-w-md text-sm leading-6 text-slate-600">Enter the unique academy code to continue to your login page.</p></div></div>
          {error && <div className="mt-5"><Notice>{error}</Notice></div>}
          <ValidatedForm onSubmit={openAcademy} className="mt-6 grid gap-4">
            <div><label htmlFor="academy-code" className="mb-1.5 block text-sm font-semibold">Academy code</label><div className="flex h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white px-3 shadow-sm transition focus-within:border-[#635BDF] focus-within:ring-4 focus-within:ring-indigo-100"><Building2 size={18} className="shrink-0 text-slate-500"/><Input id="academy-code" name="academy" required maxLength={50} value={code} onChange={event => { setCode(event.target.value); setError(''); }} autoCapitalize="none" spellCheck={false} autoComplete="organization" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" placeholder="e.g. dummy"/></div><Hint name="academy"/><p className="mt-1.5 text-xs leading-5 text-slate-500">Your academy administrator can share this code with you.</p></div>
            <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#635BDF] px-4 font-semibold text-white shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200">Open academy <ArrowRight size={17}/></button>
          </ValidatedForm>
          <div className="mt-6 border-t border-slate-100 pt-5">
            <Link href="/plans" className="mb-2 flex min-h-11 items-center justify-between rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDF]">View plans and pricing <ArrowRight size={16} className="text-slate-500"/></Link>
            <Link href="/referral" className="flex min-h-11 items-center justify-between rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDF]">Partner sign in <ArrowRight size={16} className="text-slate-500"/></Link>
          </div>
          <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-500"><LockKeyhole size={14} className="mt-0.5 shrink-0"/>Student, Parent, Faculty and Academy Admin use their academy’s sign-in page.</p>
        </section>
      </div>
      <footer className="mt-5 px-1 text-center text-xs text-slate-500 lg:text-left">CohortOS · Teach better. Manage smarter.</footer>
    </div>
  </main>;
}
