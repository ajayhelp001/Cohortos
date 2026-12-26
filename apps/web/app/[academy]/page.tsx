import { notFound } from 'next/navigation';
import Home from '../workspace-app';

export default async function AcademyPanel({ params }: { params: Promise<{ academy: string }> }) {
  const { academy } = await params;
  if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(academy) || ['platform', 'panel', 'referral'].includes(academy)) notFound();
  const api = process.env.API_URL || 'http://127.0.0.1:4000';
  try {
    const response = await fetch(`${api}/public/branding/${academy}`, { cache: 'no-store' });
    if (!response.ok) notFound();
  } catch { notFound(); }
  return <Home portalAcademy={academy} />;
}
