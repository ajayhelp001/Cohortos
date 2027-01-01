'use client';
import { useRef, useState, type SubmitEvent } from 'react';
import { api } from '../shared/request';
import { Hint, Input, Notice, ValidatedForm } from '../shared/feedback';
import { SelectField } from '../shared/select-field';

const field = 'mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[#635BDF] focus:ring-4 focus:ring-indigo-100';

export function ContactForm() {
  const requestId = useRef<string | null>(null);
  const [interest, setInterest] = useState('UNSURE');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const count = String(values.get('estimatedStudents') || '').trim();
    requestId.current ||= crypto.randomUUID();
    setBusy(true); setError('');
    try {
      await api('public/leads', 'POST', { requestId: requestId.current,
        name: String(values.get('contactName') || '').trim(), academyName: String(values.get('academyName') || '').trim(),
        email: String(values.get('email') || '').trim(), mobile: String(values.get('mobile') || '').trim() || undefined,
        interest, estimatedStudents: count ? Number(count) : null, consent: values.get('consent') === 'on',
        website: String(values.get('website') || '') });
      setSent(true);
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <section id="contact" className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
    <h2 className="font-display text-xl font-bold">Talk to CohortOS</h2>
    <p className="mt-1 text-sm leading-6 text-slate-600">Share your academy details. We will follow up to confirm the plan, pricing and setup steps.</p>
    {sent ? <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">Request received. The CohortOS team can follow up using the contact details you provided.</div>
      : <ValidatedForm onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Your name<Input name="contactName" required minLength={2} maxLength={120} placeholder="e.g. Priya Sharma" className={field}/><Hint name="contactName"/></label>
        <label className="text-sm font-medium">Academy name<Input name="academyName" required minLength={2} maxLength={160} placeholder="e.g. Sunrise Academy" className={field}/><Hint name="academyName"/></label>
        <label className="text-sm font-medium">Work email<Input name="email" type="email" required maxLength={180} placeholder="e.g. priya@academy.in" className={field}/><Hint name="email"/></label>
        <label className="text-sm font-medium">Mobile (optional)<Input name="mobile" type="tel" inputMode="numeric" maxLength={10} placeholder="10-digit mobile number" className={field}/><Hint name="mobile"/></label>
        <SelectField name="interest" label="Plan of interest" options={[{value:'UNSURE',label:'Help me choose'},{value:'BASIC',label:'Basic'},{value:'STANDARD',label:'Standard'},{value:'PREMIUM',label:'Premium'}]} onValueChange={setInterest}/>
        <label className="text-sm font-medium">Estimated students (optional)<Input name="estimatedStudents" type="number" min={1} max={1000000} step={1} placeholder="e.g. 250" className={field}/><Hint name="estimatedStudents"/></label>
        <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <label className="flex items-start gap-3 text-sm leading-5 sm:col-span-2"><input name="consent" type="checkbox" required className="mt-0.5 size-5 rounded border-slate-300 accent-[#635BDF]"/><span>I agree that CohortOS may contact me about this enquiry.</span></label>
        {error && <div className="sm:col-span-2"><Notice>{error}</Notice></div>}
        <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-[#635BDF] px-5 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2 sm:justify-self-start">{busy ? 'Sending request…' : 'Request a conversation'}</button>
      </ValidatedForm>}
  </section>;
}
