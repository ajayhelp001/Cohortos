'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, Check, LockKeyhole } from 'lucide-react';
import { api } from '../shared/request';
import { SampleEstimate } from './sample-estimate';
import { ContactForm } from './contact-form';

type Plan = { id: string; version: number; code: 'BASIC' | 'STANDARD' | 'PREMIUM'; name: string;
  publicDescription: string; monthlyRatePaise: number | null; entitlements: { featureKey: string; state: string }[] };
const labels: Record<string, string> = {
  STUDENT_RECORDS: 'Student records', ATTENDANCE: 'Attendance', FEES: 'Fees', RESULTS: 'Published results',
  FAMILY_ACCESS: 'Family access', ASK_COHORTOS: 'Ask CohortOS', SMS_2FACTOR: '2Factor SMS eligibility',
  WHATSAPP_MSG91: 'MSG91 WhatsApp eligibility', ONLINE_TESTS: 'Online tests', HOSTED_ADDRESS: 'Hosted academy address',
  CUSTOM_DOMAIN: 'Custom domain', MINI_WEBSITE: 'Mini website',
};
const money = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const displayState = (state: string) => state === 'INCLUDED' ? 'Included' : state === 'ELIGIBLE' ? 'Available when configured' : state === 'OPTIONAL' ? 'Optional' : state === 'PREVIEW_ONLY' ? 'Preview' : 'Not included';

export function PublicPlans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let live = true;
    void api<Plan[]>('public/plans').then(rows => { if (live) setPlans(rows); }).catch(cause => { if (live) setError((cause as Error).message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);
  const features = [...new Set(plans.flatMap(plan => plan.entitlements.map(item => item.featureKey)))];
  return <main className="min-h-svh bg-[#ecebe8] px-4 py-6 text-slate-900 sm:px-8 sm:py-10">
    <div className="mx-auto w-full max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-4"><Link href="/" className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-[#635BDF] text-white"><Building2 size={21}/></span><span><strong className="block font-display text-lg">CohortOS</strong><span className="text-xs text-slate-600">Teach better. Manage smarter.</span></span></Link><Link href="/" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold">Find your academy <ArrowRight size={16}/></Link></header>
      <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#635BDF]">CohortOS plans</p><h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Choose the workspace that fits your academy</h1><p className="mt-3 max-w-2xl leading-6 text-slate-600">Compare the published features and monthly student rate. Final subscription terms are confirmed with the CohortOS team before an agreement.</p>
        {loading && <p role="status" className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">Loading published plans…</p>}
        {error && <div role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => location.reload()} className="mt-2 font-semibold underline">Retry</button></div>}
        {!loading && !error && plans.length === 0 && <p className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">Plan details are being prepared. Contact CohortOS for current options.</p>}
        {!loading && plans.length > 0 && <><div className="mt-6 grid gap-3 md:grid-cols-3">{plans.map(plan => <article key={plan.id} className="rounded-2xl border border-slate-200 p-4 sm:p-5"><div className="flex items-start justify-between gap-2"><div><h2 className="font-display text-xl font-bold">{plan.name}</h2><p className="mt-1 text-xs text-slate-500">{plan.code} · published version {plan.version}</p></div>{plan.monthlyRatePaise !== null && <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-[#5048c8]">Per student / month</span>}</div><p className="mt-4 text-2xl font-bold">{plan.monthlyRatePaise === null ? <span className="text-base text-slate-600">Ask for current rate</span> : money(plan.monthlyRatePaise)}{plan.monthlyRatePaise !== null && <span className="ml-1 text-xs font-medium text-slate-500">per student / month</span>}</p>{plan.publicDescription && <p className="mt-3 text-sm leading-6 text-slate-600">{plan.publicDescription}</p>}<p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500"><LockKeyhole size={14} className="mt-0.5 shrink-0"/>Estimate changes with active enrollment days. Tax and final terms are confirmed separately.</p></article>)}</div>
          <SampleEstimate plans={plans}/>
          <div className="mt-7"><h2 className="font-display text-xl font-bold">Published feature comparison</h2><div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">Feature</th>{plans.map(plan => <th key={plan.id} className="p-3">{plan.name}</th>)}</tr></thead><tbody>{features.map(key => <tr key={key} className="border-t border-slate-200"><th scope="row" className="p-3 font-medium">{labels[key] ?? key}</th>{plans.map(plan => { const state = plan.entitlements.find(item => item.featureKey === key)?.state ?? 'BLOCKED'; return <td key={plan.id} className="p-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${state === 'INCLUDED' ? 'bg-emerald-50 text-emerald-800' : state === 'BLOCKED' ? 'bg-slate-100 text-slate-600' : 'bg-indigo-50 text-indigo-800'}`}>{state === 'INCLUDED' && <Check size={13}/>} {displayState(state)}</span></td>; })}</tr>)}</tbody></table></div></div></>}
      </section>
      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="font-display text-lg font-semibold">How the estimate works</h2><p className="mt-2 text-sm leading-6 text-slate-600">The monthly estimate uses each enrolled student’s active days in the academy’s local calendar month. Admission day counts; withdrawal day does not. A plan rate that has not been published is shown as pending.</p></section>
      <ContactForm />
      <footer className="mt-5 text-center text-xs text-slate-500">CohortOS · Teach better. Manage smarter.</footer>
    </div>
  </main>;
}
