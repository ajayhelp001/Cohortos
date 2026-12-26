'use client';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Building2 } from 'lucide-react';

export default function PortalDirectory() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  function openAcademy(event: FormEvent) {
    event.preventDefault();
    const slug = code.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(slug) || ['platform', 'panel', 'referral'].includes(slug)) {
      setError('Enter the academy code provided at registration.');
      return;
    }
    location.assign('/' + slug);
  }
  return <main className="grid min-h-svh place-items-center bg-[#ecebe8] p-4 text-slate-900">
    <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">CohortOS</p>
      <h1 className="mt-3 text-2xl font-semibold">Find your academy</h1>
      <p className="mt-2 text-sm text-slate-600">Enter your academy code to open its portal.</p>
      <form onSubmit={openAcademy} noValidate className="mt-6 space-y-3">
        <label htmlFor="academy-code" className="block text-sm font-medium">Academy code</label>
        <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 focus-within:ring-2 focus-within:ring-[var(--brand)]">
          <Building2 size={18} className="text-slate-500" />
          <input id="academy-code" value={code} onChange={event => { setCode(event.target.value); setError(''); }} autoCapitalize="none" spellCheck={false} className="h-12 min-w-0 flex-1 bg-transparent outline-none" placeholder="e.g. dummy" />
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 font-semibold text-[var(--ink)]">Open academy <ArrowRight size={17} /></button>
      </form>
    </section>
  </main>;
}
