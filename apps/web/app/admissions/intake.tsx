'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, Plus, Search, Users, X, Power, ShieldCheck, CircleCheck, Clock3, Ban } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { ValidatedForm, Input, Hint, Notice } from '../shared/feedback';
import type { StaffRecord } from './staff-form';

export type Lead = {
  editable?: boolean;
  code: string;
  name: string;
  mobile: string;
  program: string;
  followUp: string | null;
  creator: { user: { name: string } };
  student: { enrollment: string } | null;
  notes: { note: string; createdAt: string }[];
};
function StaffStatusDialog({ record, close, saved }: { record: StaffRecord; close: () => void; saved: () => void }) {
  const { dialog, motion, dismiss } = useDialogMotion();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = !!record.member.disabledAt;
  useEffect(() => {
    const node = dialog.current!, root = document.documentElement, old = root.style.overflow;
    root.style.overflow = 'hidden'; node.showModal();
    return () => { node.close(); root.style.overflow = old; };
  }, [dialog]);
  async function confirm() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await api('staff/' + encodeURIComponent(record.code) + '/status', 'PATCH', { active });
      toast.success(active ? 'Staff access restored' : 'Staff access deactivated');
      dismiss(saved);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby="staff-status-title" onCancel={e => { e.preventDefault(); if (!busy) dismiss(close); }} className={motion + 'm-auto w-[min(94vw,440px)] rounded-3xl bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/40'}>
    <div className="border-b p-5"><h2 id="staff-status-title" className="font-display text-lg font-bold">{active ? 'Reactivate staff?' : 'Deactivate staff?'}</h2></div>
    <div className="space-y-3 p-5"><p className="text-sm text-slate-700">{record.member.user.name} · {record.code}</p><p className="text-sm text-slate-600">{active ? 'This person can sign in again with their existing credentials.' : 'Current sessions will end immediately. Records and history stay saved.'}</p>{error && <Notice>{error}</Notice>}</div>
    <div className="flex justify-end gap-2 border-t p-4"><button type="button" className={secondary} disabled={busy} onClick={() => dismiss(close)}>Cancel</button><button type="button" className={action} disabled={busy} onClick={confirm}><Power size={16} /> {busy ? 'Saving…' : active ? 'Reactivate' : 'Deactivate'}</button></div>
  </dialog>;
}
type Employee = {
  code: string;
  member: StaffRecord['member'];
};
const action =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--ink)] transition hover:brightness-95 disabled:opacity-50';
const secondary =
  'rounded-xl border bg-white px-3 py-2 text-sm font-medium transition hover:bg-slate-50 disabled:opacity-50';
const control =
  'h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal shadow-sm outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] aria-[invalid=true]:border-rose-500 sm:text-sm';
function Field({
  name,
  label,
  type = 'text',
  value,
}: {
  name: string;
  label: string;
  type?: string;
  value?: string;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-medium">
      {label}
      <Input
        className={control}
        name={name}
        type={type}
        defaultValue={value}
        required={type !== 'date'}
        maxLength={name === 'note' ? 500 : 120}
        placeholder={type === 'tel' ? '10-digit mobile number' : undefined}
      />
      <Hint name={name} />
    </label>
  );
}
function Editor({
  lead,
  close,
  saved,
}: {
  lead?: Lead;
  close: () => void;
  saved: () => void;
}) {
  const { dialog, motion, dismiss } = useDialogMotion();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current!,
      root = document.documentElement,
      old = root.style.overflow;
    root.style.overflow = 'hidden';
    node.showModal();
    return () => {
      node.close();
      root.style.overflow = old;
    };
  }, [dialog]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (!values.followUp) delete values.followUp;
    setBusy(true);
    setError('');
    try {
      const { code } = await api<{ code: string }>(
        lead ? 'enquiries/' + lead.code + '/notes' : 'enquiries',
        'POST',
        values,
      );
      toast.success(lead ? 'Follow-up saved' : 'Enquiry saved', {
        description: code,
        duration: 9000,
      });
      dismiss(saved);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="intake-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) dismiss(close);
      }}
      className={
        motion +
        'm-auto max-h-none w-[min(94vw,480px)] overflow-hidden rounded-3xl bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-sm'
      }
    >
      <ValidatedForm className="flex max-h-[90dvh] flex-col" onSubmit={submit}>
        <header className="flex items-center gap-3 border-b p-4">
          <Users size={20} className="text-[var(--brand)]" />
          <h2 id="intake-title" className="flex-1 font-display text-lg font-bold">
            {lead ? 'Record follow-up' : 'New enquiry'}
          </h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={() => dismiss(close)}>
            <X size={20} />
          </button>
        </header>
        <div className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-5">
          {lead ? (
            <>
              <strong className="break-words">
                {lead.code} · {lead.name}
              </strong>
              <Field name="note" label="Conversation notes" />
            </>
          ) : (
            <>
              <Field name="name" label="Prospective student name" />
              <Field name="mobile" label="Mobile number" type="tel" />
              <Field name="program" label="Program of interest" />
            </>
          )}
          <Field name="followUp" label="Next follow-up (optional)" type="date" value={lead?.followUp ?? ''} />
          {error && <Notice>{error}</Notice>}
        </div>
        <footer className="flex justify-between gap-2 border-t p-4">
          <button type="button" className={secondary} disabled={busy} onClick={() => dismiss(close)}>
            Cancel
          </button>
          <button className={action} disabled={busy}>
            {busy ? 'Saving…' : lead ? 'Save follow-up' : 'Save enquiry'}
          </button>
        </footer>
      </ValidatedForm>
    </dialog>
  );
}
export default function Intake({
  staff,
  admin,
  canManageEnquiries,
  admit,
  refreshKey,
  openStaff,
  openRoles,
  editStaff,
}: {
  staff: boolean;
  admin: boolean;
  canManageEnquiries: boolean;
  admit: (lead: Lead) => void;
  refreshKey: unknown;
  openStaff?: () => void;
  openRoles?: () => void;
  editStaff?: (record: StaffRecord) => void;
}) {
  const [rows, setRows] = useState<(Lead | Employee)[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<Lead | true>();
  const [statusRecord, setStatusRecord] = useState<StaffRecord>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      api<(Lead | Employee)[]>(
        (staff ? 'staff' : 'enquiries') + '?page=' + page + '&q=' + encodeURIComponent(query),
      )
        .then((data) => {
          if (current) setRows(data);
        })
        .catch((e) => {
          if (current) setError(e.message);
        })
        .finally(() => {
          if (current) setLoading(false);
        });
    }, 180);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [staff, page, query, revision, refreshKey]);
  return (
    <section className="grid min-w-0 grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative min-w-0 flex-auto sm:max-w-sm">
          <Search size={17} className="absolute left-3 top-3.5 text-slate-500" />
          <input
            aria-label="Search directory"
            className={control + ' pl-10'}
            value={query}
            maxLength={120}
            placeholder="Search name, ID or mobile"
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {staff && <button type="button" className={secondary + ' inline-flex items-center justify-center gap-2'} onClick={openRoles}><ShieldCheck size={16} /> Manage roles</button>}
          {(staff || canManageEnquiries) && <button className={action} onClick={() => staff ? openStaff?.() : setEditor(true)}>
            <Plus size={17} />
            {staff ? 'Add staff' : 'New enquiry'}
          </button>}
        </div>
      </div>
      {loading ? (
        <div role="status" className="rounded-2xl bg-white p-6 motion-safe:animate-pulse">
          Loading…
        </div>
      ) : error ? (
        <Notice>
          {error}{' '}
          <button className="underline" onClick={() => setRevision((r) => r + 1)}>
            Retry
          </button>
        </Notice>
      ) : !rows.length ? (
        <div className="rounded-2xl bg-white p-10 text-center text-slate-600">
          {query ? 'No matching records' : staff ? 'No staff accounts yet' : 'No enquiries yet'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {rows.slice(0, 20).map((row) => {
            const person = 'member' in row ? row.member.user : row;
            return (
              <article
                key={row.code}
                className="min-w-0 break-words rounded-2xl border bg-white p-5 shadow-sm motion-safe:animate-reveal"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-semibold">
                    {row.code}
                  </span>
                  {'member' in row ? (
                    row.member.disabledAt ? <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700"><Ban size={13} aria-hidden="true" /> Deactivated</span>
                    : row.member.user.pending ? <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"><Clock3 size={13} aria-hidden="true" /> Pending activation</span>
                    : <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"><CircleCheck size={13} aria-hidden="true" /> Active</span>
                  ) : <span className="text-xs font-medium text-slate-600">{row.student ? 'Admitted · ' + row.student.enrollment : 'Open'}</span>}
                </div>
                <h3 className="mt-3 font-display text-lg font-bold">{person.name}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {person.mobile} · {'member' in row ? row.member.user.email : row.program}
                </p>
                {'member' in row && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
                  <span className="text-slate-600">{row.member.staffRole ? `${row.member.staffRole.name} · ${row.member.staffRole.permissions.length} rights` : [row.member.canEnquire && 'Enquiries', row.member.canAdmit && 'Admissions', row.member.canCollectFees && 'Fee collections'].filter(Boolean).join(' · ') || 'No task permissions'}</span>
                  <div className="flex flex-wrap gap-2"><button type="button" className={secondary} onClick={() => editStaff?.(row)}>Edit access</button><button type="button" className={secondary} onClick={() => setStatusRecord(row)}><Power size={15} className="mr-1 inline" />{row.member.disabledAt ? 'Reactivate' : 'Deactivate'}</button></div>
                </div>}
                {'notes' in row && (
                  <>
                    <p className="mt-3 text-xs text-slate-500">Created by {row.creator.user.name}</p>
                    {row.followUp && (
                      <p className="mt-2 flex items-center gap-2 text-sm">
                        <CalendarDays size={16} />
                        Next follow-up · {row.followUp}
                      </p>
                    )}
                    {!!row.notes.length && (
                      <details className="mt-3 text-sm">
                        <summary className="cursor-pointer font-medium">
                          Follow-up history ({row.notes.length})
                        </summary>
                        {row.notes.map((n) => (
                          <p key={n.createdAt} className="mt-2 rounded-lg bg-slate-50 p-3">
                            <small className="block text-slate-500">
                              {new Date(n.createdAt).toLocaleString('en-IN')}
                            </small>
                            {n.note}
                          </p>
                        ))}
                      </details>
                    )}
                    {!row.student && (row.editable || admin) && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {row.editable && <button className={secondary} onClick={() => setEditor(row)}>
                          Add follow-up
                        </button>}
                        {admin && (
                          <button className={action} onClick={() => admit(row)}>
                            Admit student
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
      {(page > 1 || rows.length > 20) && (
        <div className="flex items-center justify-between">
          <button
            className={secondary}
            disabled={page === 1 || loading}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          Page {page}
          <button
            disabled={rows.length <= 20 || loading}
            className={secondary}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {editor && (
        <Editor
          lead={editor === true ? undefined : editor}
          close={() => setEditor(undefined)}
          saved={() => {
            if (editor === true) {
              setQuery('');
              setPage(1);
            }
            setEditor(undefined);
            setRevision((r) => r + 1);
          }}
        />
      )}
      {statusRecord && <StaffStatusDialog record={statusRecord} close={() => setStatusRecord(undefined)} saved={() => { setStatusRecord(undefined); setRevision(r => r + 1); }} />}
    </section>
  );
}
