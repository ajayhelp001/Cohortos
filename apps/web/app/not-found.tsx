import Link from 'next/link';
import { ArrowRight, Building2, Compass, SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center bg-[#ecebe8] px-4 py-6 text-slate-900 sm:px-8 sm:py-10">
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        <header className="flex items-center gap-3 border-b border-slate-100 px-6 py-5 sm:px-10">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#635BDF] font-display text-xl font-bold text-white" aria-hidden="true">C</span>
          <div><p className="font-display text-lg font-bold leading-5">CohortOS</p><p className="mt-1 text-xs text-slate-500">Teach better. Manage smarter.</p></div>
        </header>
        <div className="grid gap-10 p-6 sm:p-10 md:grid-cols-[minmax(0,1fr)_220px] md:items-center md:gap-8 lg:p-14">
          <section aria-labelledby="not-found-title">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#f2f0ff] px-3 py-1.5 text-xs font-semibold text-[#4941ae]"><SearchX size={15} aria-hidden="true"/> Error 404</span>
            <h1 id="not-found-title" className="mt-5 font-display text-3xl font-bold tracking-tight sm:text-4xl">This page could not be found</h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">The link may be outdated, or the academy code in the address may be incorrect. Check the address or find your academy again.</p>
            <Link href="/" className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#635BDF] px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#635BDF]/25">
              <Building2 size={17} aria-hidden="true"/> Find your academy <ArrowRight size={16} aria-hidden="true"/>
            </Link>
          </section>
          <div aria-hidden="true" className="hidden aspect-square place-items-center rounded-[2rem] border border-[#635BDF]/10 bg-[#f5f4ff] md:grid">
            <div className="grid size-28 place-items-center rounded-[1.75rem] border border-[#635BDF]/15 bg-white text-[#635BDF] shadow-sm"><Compass size={52} strokeWidth={1.4}/></div>
          </div>
        </div>
      </div>
    </main>
  );
}
