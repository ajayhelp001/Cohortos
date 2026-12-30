'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Save, UserRoundPlus, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Checkbox } from '../shared/checkbox';
import { Hint, Input, Notice, ValidatedForm } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import type { StaffRole } from './staff-roles';

export type StaffRecord = { code: string; member: { canAdmit: boolean; canEnquire: boolean; canCollectFees: boolean; staffRoleId: string | null; staffBatches: { batchId: string }[]; staffRole: { name: string; permissions: { key: string }[] } | null; disabledAt: string | null; user: { name: string; email: string; mobile: string; pending: boolean } } };
export function StaffForm({ record, back, saved }: { record?: StaffRecord; back: () => void; saved: () => void }) {
  const [canAdmit, setCanAdmit] = useState(record?.member.canAdmit ?? false);
  const [canEnquire, setCanEnquire] = useState(record?.member.canEnquire ?? false);
  const [canCollectFees, setCanCollectFees] = useState(record?.member.canCollectFees ?? false);
  const [roleId, setRoleId] = useState(record?.member.staffRoleId ?? '');
  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [batches, setBatches] = useState<{ id: string; name: string; program: string }[]>([]);
  const [batchIds, setBatchIds] = useState<string[]>(record?.member.staffBatches?.map(item => item.batchId) ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { let live = true; api<{ roles: StaffRole[] }>('staff-roles').then(result => { if (live) setRoles(result.roles); }).catch(cause => { if (live) setError((cause as Error).message); }); return () => { live = false; }; }, []);
  useEffect(() => { let live = true; api<{ id: string; name: string; program: string }[]>('staff-batches').then(result => { if (live) setBatches(result); }).catch(cause => { if (live) setError((cause as Error).message); }); return () => { live = false; }; }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      if (record) {
        if (roleId) await api('staff/' + encodeURIComponent(record.code) + '/role', 'PATCH', { roleId });
        else await api('staff/' + encodeURIComponent(record.code) + '/permissions', 'PATCH', { canAdmit, canEnquire, canCollectFees });
        await api('staff/' + encodeURIComponent(record.code) + '/batches', 'PATCH', { batchIds });
        toast.success('Staff permissions updated');
      } else {
        const data = new FormData(event.currentTarget);
        const values = { name: String(data.get('name') ?? ''), email: String(data.get('email') ?? ''), mobile: String(data.get('mobile') ?? '') };
        const result = await api<{ code: string }>('staff', 'POST', { ...values, batchIds, canAdmit: roleId ? false : canAdmit, canEnquire: roleId ? false : canEnquire, canCollectFees: roleId ? false : canCollectFees, ...(roleId ? { staffRoleId: roleId } : {}) });
        toast.success('Staff account created', { description: result.code });
      }
      saved();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const field = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm shadow-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]';
  return <div className="w-full space-y-4 motion-safe:animate-reveal">
    <button type="button" onClick={back} className="inline-flex min-h-10 items-center gap-2 rounded-xl border bg-white px-3 text-sm font-medium hover:bg-slate-50"><ArrowLeft size={16} /> All staff</button>
    <ValidatedForm onSubmit={submit} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center gap-3 border-b p-5 sm:p-6"><span className="grid size-10 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,white)] text-[var(--brand)]"><UserRoundPlus size={19} /></span><div><h1 className="font-display text-xl font-bold">{record ? 'Edit staff access' : 'Register staff'}</h1><p className="text-sm text-slate-600">{record ? `${record.member.user.name} · ${record.code}` : 'Create an ID and choose exactly what this person can do.'}</p></div></header>
      <div className="grid gap-6 p-5 sm:p-6">
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><h2 className="sm:col-span-2 xl:col-span-3 font-semibold">Staff details</h2>
          {(['name','email','mobile'] as const).map(name => <label key={name} className="grid gap-1.5 text-sm font-medium">{name === 'name' ? 'Full name' : name === 'email' ? 'Work email' : 'Mobile number'}
            <Input name={name} type={name === 'email' ? 'email' : name === 'mobile' ? 'tel' : 'text'} defaultValue={record?.member.user[name] ?? ''} disabled={!!record} required={!record} className={field} placeholder={name === 'mobile' ? '10-digit mobile number' : name === 'email' ? 'name@academy.com' : 'Enter staff full name'} /><Hint name={name} /></label>)}
        </section>
        <section className="grid gap-3 border-t pt-5"><div className="flex items-start gap-2"><ShieldCheck size={18} className="mt-0.5 text-[var(--brand)]" /><div><h2 className="font-semibold">Access permissions</h2><p className="text-sm text-slate-600">Only checked tasks are available. Changes take effect in the current session too.</p></div></div>
          <div className="w-full max-w-sm"><SelectField name="staffRole" label="Staff role" options={[{ value: '', label: 'Custom permissions' }, ...roles.map(role => ({ value: role.id, label: role.name }))]} defaultValue={roleId} onValueChange={setRoleId} /></div>
          {roleId ? <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{roles.find(role => role.id === roleId)?.permissions.map(item => item.key).join(' · ') || 'Role permissions'} · Updates to this role take effect for all assigned staff.</p> : <>
          <Checkbox name="canEnquire" label="Enquiries and follow-ups" description="Create and manage only their own enquiries." checked={canEnquire} onChange={setCanEnquire} />
          <Checkbox name="canAdmit" label="Register students" description="Verify student and parent mobiles, then complete an admission." checked={canAdmit} onChange={setCanAdmit} />
          <Checkbox name="canCollectFees" label="Fee register and collections" description="View academy fee balances and record verified cash, UPI or bank collections. No installment edits, refunds, exports or student academic profiles." checked={canCollectFees} onChange={setCanCollectFees} />
          </>}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><h3 className="font-semibold">Assigned batches</h3><p className="mt-1 text-xs text-slate-600">Used when a role right is limited to assigned batches. An empty selection grants no access for those rights.</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{batches.map(batch => <Checkbox key={batch.id} name={'batch-' + batch.id} label={batch.name} description={batch.program} checked={batchIds.includes(batch.id)} onChange={checked => setBatchIds(current => checked ? [...current, batch.id] : current.filter(id => id !== batch.id))} />)}</div></div>
        </section>
        {error && <Notice>{error}</Notice>}
      </div>
      <footer className="flex flex-wrap justify-end gap-2 border-t bg-slate-50 p-4"><button type="button" onClick={back} disabled={busy} className="min-h-11 rounded-xl border bg-white px-4 text-sm font-semibold">Cancel</button><button disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"><Save size={16} /> {busy ? 'Saving…' : record ? 'Save access' : 'Create staff ID'}</button></footer>
    </ValidatedForm>
  </div>;
}
