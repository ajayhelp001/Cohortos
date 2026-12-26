import Link from 'next/link';
import { ArrowRight, Building2, SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col bg-[#ecebe8] px-4 py-5 text-slate-900 sm:px-6 sm:py-7">
      <header className="mx-auto flex w-full max-w-6xl items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#635BDF] font-display text-xl font-bold text-white" aria-hidden="true">C</span>
        <div className="min-w-0">
          <p className="font-display text-base font-bold leading-5">CohortOS</p>
          <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-slate-500">Academy OS</p>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-7 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(340px,.9fr)] lg:gap-16" aria-labelledby="not-found-title">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#635BDF]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#4941ae]">
            <SearchX size={15} aria-hidden="true" /> Error 404
          </span>
          <h1 id="not-found-title" className="mt-5 font-display text-4xl font-bold tracking-tight sm:text-5xl">Page not found</h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-slate-600">This page may have moved, or the academy code in the address might be incorrect. Check the link and try again.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#635BDF] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5149c5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#635BDF]">
              <Building2 size={17} aria-hidden="true" /> Find your academy <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/panel" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#635BDF]">Company panel</Link>
          </div>
        </div>

        <div className="relative mx-auto flex aspect-[5/4] w-full max-w-[460px] items-center justify-center overflow-hidden rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm" aria-hidden="true">
          <div className="absolute inset-x-0 top-0 h-12 border-b border-slate-100 bg-slate-50/70" />
          <div className="absolute left-7 top-[18px] flex gap-1.5"><span className="size-2 rounded-full bg-slate-300" /><span className="size-2 rounded-full bg-slate-300" /><span className="size-2 rounded-full bg-slate-300" /></div>
          <div className="relative mt-10 flex w-full max-w-[290px] flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center">
            <span className="grid size-16 place-items-center rounded-2xl bg-[#635BDF]/10 text-[#635BDF]"><SearchX size={31} strokeWidth={1.7} /></span>
            <span className="mt-5 h-2.5 w-36 rounded-full bg-slate-200" />
            <span className="mt-2.5 h-2.5 w-24 rounded-full bg-slate-200" />
            <span className="mt-5 inline-flex rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-slate-500">404 · Not found</span>
          </div>
        </div>
      </section>
      <footer className="mx-auto w-full max-w-6xl border-t border-slate-300/70 pt-4 text-xs text-slate-500">Teach better. Manage smarter.</footer>
    </main>
  );
}
