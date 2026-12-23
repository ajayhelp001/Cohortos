'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Pencil, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Checkbox } from '../shared/checkbox';
import { Input, Notice, ValidatedForm } from '../shared/feedback';
import { FeeDialog } from '../tuition/fee-dialog';

export type StaffRole = { id: string; name: string; template: string | null; system: boolean; permissions: { key: string; scope: string }[]; _count: { members: number } };
type Listing = { templates: Record<string, string[]>; roles: StaffRole[] };
const rights = [
  { key: 'enquiries.manage', name: 'Enquiries and follow-ups', detail: 'Own leads only' },
  { key: 'admissions.create', name: 'Student admissions', detail: 'Verify mobiles and complete admission' },
  { key: 'fees.view', name: 'View fee dues', detail: 'Academy fee register' },
  { key: 'fees.collect', name: 'Record payments', detail: 'Cash, UPI and bank receipts' },
];
const button = 'inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold hover:bg-slate-50';
export default function StaffRoles({ back }: { back: () => void }) {
  const [listing, setListing] = useState<Listing>();
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<StaffRole>();
  const [deleting, setDeleting] = useState<StaffRole>();
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; api<Listing>('staff-roles').then(data => { if (live) setListing(data); }).catch(cause => { if (live) setError((cause as Error).message); }); return () => { live = false; }; }, [revision]);
  function edit(role?: StaffRole) { setSelected(role); setName(role?.name ?? ''); setPermissions(role?.permissions.map(item => item.key) ?? []); setError(''); }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError('');
    try {
      await api(selected ? `staff-roles/${selected.id}` : 'staff-roles', selected ? 'PATCH' : 'POST', { name, permissions });
      toast.success(selected ? 'Role updated for assigned staff' : 'Staff role created'); edit(); setRevision(value => value + 1);
    } catch (cause) { setError((cause as Error).message); } finally { setBusy(false); }
  }
  async function remove(role: StaffRole) {
    if (role._count.members) { toast.error('Reassign staff before deleting this role.'); return; }
    setBusy(true);
    try { await api(`staff-roles/${role.id}`, 'DELETE'); toast.success('Role deleted'); setDeleting(undefined); setRevision(value => value + 1); }
    catch (cause) { toast.error((cause as Error).message); } finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-5xl space-y-4 motion-safe:animate-reveal">
    <button type="button" className={button} onClick={back}><ArrowLeft size={16} /> All staff</button>
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-3"><ShieldCheck size={22} className="text-[var(--brand)]" /><div><h1 className="font-display text-xl font-bold">Staff roles</h1><p className="text-sm text-slate-600">Create a role, then assign it on a staff member’s access page. Changes apply to assigned staff immediately.</p></div></div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><div className="space-y-2"><h2 className="font-semibold">Saved roles</h2>{listing?.roles.map(role => <div key={role.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><strong className="block">{role.name}</strong><span className="text-xs text-slate-600">{role.permissions.length} rights · {role._count.members} staff</span></div><div className="flex gap-2"><button type="button" className={button} onClick={() => edit(role)}><Pencil size={15} /> Edit</button><button type="button" className={button + ' text-rose-700'} disabled={busy || !!role._count.members} onClick={() => setDeleting(role)}><Trash2 size={15} /> Delete</button></div></div>)}{listing && !listing.roles.length && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No roles yet. Start with a template or create a custom one.</p>}</div>
      <ValidatedForm onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 p-4"><h2 className="font-semibold">{selected ? 'Edit role' : 'New role'}</h2><label className="grid gap-1 text-sm font-medium">Role name<Input name="roleName" value={name} onChange={event => setName(event.target.value)} required maxLength={80} className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 outline-none focus:ring-2 focus:ring-[var(--brand)]" placeholder="e.g. Accountant" /></label>
        {!selected && <div><span className="text-xs font-semibold text-slate-600">Quick templates</span><div className="mt-2 flex flex-wrap gap-2">{Object.entries(listing?.templates ?? {}).map(([title, keys]) => <button key={title} type="button" className={button} onClick={() => { setName(title); setPermissions(keys); }}>{title}</button>)}</div></div>}
        <div className="space-y-2">{rights.map(right => <Checkbox key={right.key} name={right.key} label={right.name} description={right.detail} checked={permissions.includes(right.key)} onChange={checked => setPermissions(current => checked ? [...current, right.key] : current.filter(key => key !== right.key))} />)}</div>
        <p className="text-xs text-slate-600">Only live, tested rights appear here. Refunds, exports, settings and academic data remain Admin-only.</p>{error && <Notice>{error}</Notice>}
        <div className="flex justify-end gap-2"><button type="button" className={button} onClick={() => edit()}>Clear</button><button disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50">{selected ? <Save size={16} /> : <Plus size={16} />}{busy ? 'Saving...' : selected ? 'Save role' : 'Create role'}</button></div>
      </ValidatedForm></div>
    </div>
    {deleting && <FeeDialog title="Delete staff role?" close={() => { if (!busy) setDeleting(undefined); }}><div className="space-y-4 p-2"><p>Delete <strong>{deleting.name}</strong>? This role has no assigned staff.</p><div className="flex justify-end gap-2"><button type="button" className={button} onClick={() => setDeleting(undefined)}>Cancel</button><button type="button" disabled={busy} className={button + ' border-rose-300 text-rose-700'} onClick={() => void remove(deleting)}><Trash2 size={15} /> Delete role</button></div></div></FeeDialog>}
  </div>;
}
