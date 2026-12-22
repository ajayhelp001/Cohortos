'use client';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Save, UserRoundPlus, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Checkbox } from '../shared/checkbox';
import { Hint, Input, Notice, ValidatedForm } from '../shared/feedback';

export type StaffRecord = { code: string; member: { canAdmit: boolean; canEnquire: boolean; user: { name: string; email: string; mobile: string; pending: boolean } } };
export function StaffForm({ record, back, saved }: { record?: StaffRecord; back: () => void; saved: () => void }) {
  const [canAdmit, setCanAdmit] = useState(record?.member.canAdmit ?? false);
  const [canEnquire, setCanEnquire] = useState(record?.member.canEnquire ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      if (record) {
        await api('staff/' + encodeURIComponent(record.code) + '/permissions', 'PATCH', { canAdmit, canEnquire });
        toast.success('Staff permissions updated');
      } else {
        const values = Object.fromEntries(new FormData(event.currentTarget));
        const result = await api<{ code: string }>('staff', 'POST', { ...values, canAdmit, canEnquire });
        toast.success('Staff account created', { description: result.code });
      }
      saved();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const field = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]';
  return <div className="mx-auto max-w-4xl space-y-4 motion-safe:animate-reveal">
    <button type="button" onClick={back} className="inline-flex min-h-10 items-center gap-2 rounded-xl border bg-white px-3 text-sm font-medium hover:bg-slate-50"><ArrowLeft size={16} /> All staff</button>
    <ValidatedForm onSubmit={submit} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center gap-3 border-b p-5 sm:p-6"><span className="grid size-10 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,white)] text-[var(--brand)]"><UserRoundPlus size={19} /></span><div><h1 className="font-display text-xl font-bold">{record ? 'Edit staff access' : 'Register staff'}</h1><p className="text-sm text-slate-600">{record ? `${record.member.user.name} · ${record.code}` : 'Create an ID and choose exactly what this person can do.'}</p></div></header>
      <div className="grid gap-6 p-5 sm:p-6">
        <section className="grid gap-4 sm:grid-cols-2"><h2 className="sm:col-span-2 font-semibold">Staff details</h2>
          {(['name','email','mobile'] as const).map(name => <label key={name} className="grid gap-1.5 text-sm font-medium">{name === 'name' ? 'Full name' : name === 'email' ? 'Work email' : 'Mobile number'}
            <Input name={name} type={name === 'email' ? 'email' : name === 'mobile' ? 'tel' : 'text'} defaultValue={record?.member.user[name] ?? ''} disabled={!!record} required={!record} className={field} placeholder={name === 'mobile' ? '10-digit mobile number' : undefined} /><Hint name={name} /></label>)}
        </section>
        <section className="grid gap-3 border-t pt-5"><div className="flex items-start gap-2"><ShieldCheck size={18} className="mt-0.5 text-[var(--brand)]" /><div><h2 className="font-semibold">Access permissions</h2><p className="text-sm text-slate-600">Only checked tasks are available. Changes take effect in the current session too.</p></div></div>
          <Checkbox name="canEnquire" label="Enquiries and follow-ups" description="Create and manage only their own enquiries." checked={canEnquire} onChange={setCanEnquire} />
          <Checkbox name="canAdmit" label="Register students" description="Verify student and parent mobiles, then complete an admission." checked={canAdmit} onChange={setCanAdmit} />
          <p className="text-xs text-slate-500">Fees and finance permissions will be added with the Phase 1.7 fee workflow.</p>
        </section>
        {error && <Notice>{error}</Notice>}
      </div>
      <footer className="flex flex-wrap justify-end gap-2 border-t bg-slate-50 p-4"><button type="button" onClick={back} disabled={busy} className="min-h-11 rounded-xl border bg-white px-4 text-sm font-semibold">Cancel</button><button disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"><Save size={16} /> {busy ? 'Saving…' : record ? 'Save access' : 'Create staff ID'}</button></footer>
    </ValidatedForm>
  </div>;
}
