import Link from 'next/link';

export default function ReferralPanel() {
  return <main className="grid min-h-svh place-items-center bg-[#ecebe8] p-4 text-slate-900">
    <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">CohortOS</p>
      <h1 className="mt-3 text-2xl font-semibold">Referral portal</h1>
      <p className="mt-2 text-sm text-slate-600">Partner accounts are being built. This portal will open after your partner account is activated.</p>
      <Link href="/" className="mt-6 inline-flex rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50">Back to CohortOS</Link>
    </section>
  </main>;
}
