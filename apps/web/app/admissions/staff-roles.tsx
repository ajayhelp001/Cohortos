'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Pencil, Plus, Save, ShieldCheck, Trash2, UsersRound, KeyRound, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Checkbox } from '../shared/checkbox';
import { Input, Notice, ValidatedForm } from '../shared/feedback';
import { FeeDialog } from '../tuition/fee-dialog';

export type StaffRole = {
  id: string;
  name: string;
  template: string | null;
  system: boolean;
  permissions: { key: string; scope: string }[];
  _count: { members: number };
};
type Listing = {
  templates: Record<string, string[]>;
  catalog: { key: string; available: boolean }[];
  roles: StaffRole[];
};
const rights = [
  { key: 'enquiries.view_own', name: 'View own enquiries', detail: "Read only; the staff member's own leads" },
  { key: 'enquiries.view_all', name: 'View all enquiries', detail: 'Read only; other staff leads cannot be edited' },
  { key: 'enquiries.manage', name: 'Enquiries and follow-ups', detail: 'Own leads only' },
  { key: 'admissions.create', name: 'Student admissions', detail: 'Verify mobiles and complete admission' },
  { key: 'fees.view', name: 'View fee dues', detail: 'Academy fee register' },
  { key: 'fees.collect', name: 'Record payments', detail: 'Cash, UPI and bank receipts' },
  { key: 'fees.discount', name: 'Request admission discounts', detail: 'Academy Admin approves every staff discount' },
  { key: 'fees.report', name: 'Fee reports', detail: 'Monthly discounts and program totals; no CSV export' },
  { key: 'fees.edit_plan', name: 'Reschedule installments', detail: 'Change due date with a reason; amount and deletion stay Admin-only' },
  { key: 'exports.request', name: 'Export fee CSV', detail: 'Download filtered fee register, up to 10,000 installments; audited' },
];
const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]';

export default function StaffRoles({ back }: { back: () => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [listing, setListing] = useState<Listing>();
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<StaffRole>();
  const [deleting, setDeleting] = useState<StaffRole>();
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [batchScoped, setBatchScoped] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    api<Listing>('staff-roles')
      .then(data => { if (live) setListing(data); })
      .catch(cause => { if (live) setError((cause as Error).message); });
    return () => { live = false; };
  }, [revision]);

  function edit(role?: StaffRole) {
    setSelected(role);
    setName(role?.name ?? '');
    setPermissions(role?.permissions.map(item => item.key) ?? []);
    setBatchScoped(role?.permissions.filter(item => item.scope === 'ASSIGNED').map(item => item.key) ?? []);
    setError('');
    if (role) requestAnimationFrame(() => formRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    }));
  }

  function toggleRight(key: string, checked: boolean) {
    if (!checked) setBatchScoped(current => current.filter(item => item !== key));
    setPermissions(current => {
      if (checked) return [...new Set([
        ...current, key,
        ...(['fees.collect', 'fees.report', 'fees.edit_plan'].includes(key) ? ['fees.view'] : []),
        ...(key === 'fees.discount' ? ['admissions.create'] : []),
      ])];
      return current.filter(item => item !== key
        && (key !== 'fees.view' || !['fees.collect', 'fees.report', 'fees.edit_plan'].includes(item))
        && (key !== 'admissions.create' || item !== 'fees.discount'));
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      await api(selected ? `staff-roles/${selected.id}` : 'staff-roles', selected ? 'PATCH' : 'POST', { name, permissions, batchScoped });
      toast.success(selected ? 'Role updated for assigned staff' : 'Staff role created');
      edit(); setRevision(value => value + 1);
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }

  async function remove(role: StaffRole) {
    if (role._count.members) { toast.error('Reassign staff before deleting this role.'); return; }
    setBusy(true);
    try {
      await api(`staff-roles/${role.id}`, 'DELETE');
      toast.success('Role deleted'); setDeleting(undefined); setRevision(value => value + 1);
    } catch (cause) { toast.error((cause as Error).message); }
    finally { setBusy(false); }
  }

  function rightControl(right: typeof rights[number]) {
    return <div key={right.key} className="min-w-0 space-y-2">
      <Checkbox name={right.key} label={right.name} description={right.detail}
        checked={permissions.includes(right.key)} onChange={checked => toggleRight(right.key, checked)} />
      {right.key === 'admissions.create' && permissions.includes(right.key) &&
        <div className="ml-2 border-l-2 border-[var(--brand)] pl-3">
          <Checkbox name="admissionBatchScope" label="Only assigned batches"
            description="Choose batches on each staff member's access page."
            checked={batchScoped.includes(right.key)}
            onChange={checked => setBatchScoped(current => checked
              ? [...current, right.key] : current.filter(item => item !== right.key))} />
        </div>}
    </div>;
  }

  return <div className="w-full min-w-0 space-y-4 motion-safe:animate-reveal">
    <button type="button" className={button} onClick={back}><ArrowLeft size={16} /> All staff</button>
    <div className="space-y-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <header className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,white)] text-[var(--brand)]"><ShieldCheck size={21} /></span>
        <div><h1 className="font-display text-xl font-bold">Staff roles</h1>
          <p className="text-sm text-slate-600">Create a role, then assign it on a staff member's access page. Changes apply immediately.</p></div>
      </header>

      <section aria-labelledby="saved-roles-heading" className="space-y-3 border-t border-slate-200 pt-5">
        <div className="flex items-center justify-between gap-3"><div>
          <h2 id="saved-roles-heading" className="font-semibold">Saved roles</h2>
          <p className="text-xs text-slate-600">{listing ? `${listing.roles.length} roles available` : 'Loading roles…'}</p>
        </div><UsersRound size={19} className="text-slate-500" /></div>
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
  {listing?.roles.map(role => {
    const isSelected = selected?.id === role.id;
    return (
      <article key={role.id}
        className={'group flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ' +
          (isSelected ? 'border-[var(--brand)] ring-2 ring-[color-mix(in_srgb,var(--brand)_20%,transparent)]' : 'border-slate-200 hover:border-slate-300')}>

        <div className="flex items-start gap-3 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,white)] text-[var(--brand)]">
            <ShieldCheck size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-semibold text-slate-900" title={role.name}>{role.name}</h3>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                <KeyRound size={12} /> {role.permissions.length} {role.permissions.length === 1 ? 'right' : 'rights'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                <Users size={12} /> {role._count.members} staff
              </span>
            </div>
          </div>
        </div>

        <div className="mt-auto flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <button type="button" className={button + ' bg-white'} onClick={() => edit(role)}>
            <Pencil size={15} /> Edit
          </button>
          <button type="button"
            className={button + ' border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50'}
            disabled={busy || !!role._count.members}
            title={role._count.members ? 'Reassign staff before deleting' : undefined}
            onClick={() => setDeleting(role)}>
            <Trash2 size={15} /> Delete
          </button>
        </div>
      </article>
    );
  })}

  {listing && !listing.roles.length && (
    <p className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
      No roles yet. Start with a template or create a custom one below.
    </p>
  )}
</div>
      </section>

      <ValidatedForm formRef={formRef} onSubmit={save}
        className="scroll-mt-5 space-y-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><div>
          <h2 className="font-display text-lg font-semibold">{selected ? `Edit ${selected.name}` : 'New role'}</h2>
          <p className="text-xs text-slate-600">Choose only the tasks this staff role should access.</p>
        </div>{selected && <button type="button" className={button} onClick={() => edit()}><Plus size={15} /> New role instead</button>}</div>
        <label className="grid max-w-2xl gap-1.5 text-sm font-medium">Role name
          <Input name="roleName" value={name} onChange={event => setName(event.target.value)} required maxLength={80}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 outline-none focus:ring-2 focus:ring-[var(--brand)]"
            placeholder="e.g. Accountant" />
        </label>
        {!selected && <div><span className="text-xs font-semibold text-slate-600">Quick templates</span>
          <div className="mt-2 flex flex-wrap gap-2">{Object.entries(listing?.templates ?? {}).map(([title, keys]) =>
            <button key={title} type="button" className={button}
              onClick={() => { setName(title); setPermissions(keys); setBatchScoped([]); }}>
              {title}{!keys.length ? ' · upcoming module' : ''}
            </button>)}</div>
        </div>}
        <div className="grid gap-5 border-t border-slate-200 pt-5 lg:grid-cols-2">
          <section className="space-y-2"><h3 className="text-sm font-semibold">Enquiries & admissions</h3>
            {rights.filter(right => !right.key.startsWith('fees.') && right.key !== 'exports.request').map(rightControl)}</section>
          <section className="space-y-2"><h3 className="text-sm font-semibold">Fees & exports</h3>
            {rights.filter(right => right.key.startsWith('fees.') || right.key === 'exports.request').map(rightControl)}</section>
        </div>
        <details className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
          <summary className="cursor-pointer font-semibold text-slate-800">Rights reserved for later modules</summary>
          <p className="mt-2">These rights cannot be granted until their module has a scoped server implementation.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">{listing?.catalog.filter(item => !item.available).map(item =>
            <span key={item.key} className="rounded-md border border-slate-200 px-2 py-1">{item.key}</span>)}</div>
        </details>
        {error && <Notice>{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
          <button type="button" className={button} onClick={() => edit()}>Clear</button>
          <button disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50">
            {selected ? <Save size={16} /> : <Plus size={16} />}{busy ? 'Saving...' : selected ? 'Save role' : 'Create role'}
          </button>
        </div>
      </ValidatedForm>
    </div>
    {deleting && <FeeDialog title="Delete staff role?" close={() => { if (!busy) setDeleting(undefined); }}>
      <div className="space-y-4 p-2"><p>Delete <strong>{deleting.name}</strong>? This role has no assigned staff.</p>
        <div className="flex justify-end gap-2"><button type="button" className={button} onClick={() => setDeleting(undefined)}>Cancel</button>
          <button type="button" disabled={busy} className={button + ' border-rose-300 text-rose-700'} onClick={() => void remove(deleting)}><Trash2 size={15} /> Delete role</button></div>
      </div>
    </FeeDialog>}
  </div>;
}
