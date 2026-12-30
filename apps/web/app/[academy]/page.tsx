import { notFound } from 'next/navigation';
import Home from '../workspace-app';

export default async function AcademyPanel({ params }: { params: Promise<{ academy: string }> }) {
  const { academy } = await params;
  if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(academy) || ['platform', 'panel', 'referral'].includes(academy)) notFound();
  const api = process.env.API_URL || 'http://127.0.0.1:4000';
  const response = await fetch(`${api}/public/branding/${academy}`, {
    cache: 'no-store', signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (response?.status === 400 || response?.status === 404) notFound();
  if (!response?.ok) return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 p-4">
      <section role="alert" className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm">
        <h1 className="font-display text-xl font-bold text-slate-900">Academy temporarily unavailable</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">We couldn't reach your academy. Wait a moment and try again.</p>
        <a href={`/${academy}`} className="mt-5 flex min-h-11 items-center justify-center rounded-xl bg-[#635BDF] font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">Try again</a>
      </section>
    </main>
  );
  return <Home portalAcademy={academy} />;
}
