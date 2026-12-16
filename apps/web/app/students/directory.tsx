'use client';
import { useState, useEffect, type FormEvent, type ReactNode } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Notice, ValidatedForm } from '../shared/feedback';
import { primary, subtle, input, Fees, ParentFields, payload } from './admission-fields';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { StudentStatusDialog } from './student-status-dialog';
import { Portrait } from './portrait';
import { StudentDetails, IdentityCard } from './student-card';
import { SelectField } from '../shared/select-field';

type Batch = { id: string; name: string; program: string };
export type Brand = {
  primaryText?: string | null;
  displayName: string;
  primary: string;
  secondary: string;
  logoUrl: string | null;
};
type Person = {
  user: { name: string; email?: string; mobile?: string; pending?: boolean; verified?: boolean };
  identities: { code: string }[];
};
type Row = { id: string; member: Person; batch: Batch; enrollment: string };
export type CardColors = {
  cardPrimary: string | null;
  cardSecondary: string | null;
  cardText: string | null;
};
export type Profile = Row & {
  statusVersion?: number;
  cardColors?: CardColors;
  cardGuardian?: { name: string; mobile: string | null } | null;
  photo?: string | null;
  address?: string;
  birthDate?: string;
  guardians?: { member: Person }[];
  fees?: { due: string; paise: number }[];
  history?: { batch: Batch; started: string | null; ended: string | null }[];
  results: { exam: string; score: number; maximum: number }[];
  attendance: { direction: string; occurredAt: string }[];
};
type Props = {
  role: string;
  batches: Batch[];
  brand: Brand;
  refresh: () => Promise<void>;
  initial: string;
  revision: unknown;
};
type Action = 'Edit photo & address' | 'Link parent' | 'Transfer batch' | 'Schedule fees' | 'Import CSV';
const idOf = (row: Row) => row.member.identities[0]?.code || row.enrollment;
function Modal({
  title,
  children,
  busy,
  close,
  button,
  submit,
}: {
  title: string;
  children: ReactNode;
  busy: boolean;
  close: () => void;
  button: string;
  submit: (e: FormEvent<HTMLFormElement>) => void;
}) {
  const { dialog, motion, dismiss } = useDialogMotion();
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
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={
        motion +
        'm-auto max-h-none w-[min(94vw,540px)] overflow-hidden rounded-3xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-sm'
      }
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) dismiss(close);
      }}
    >
      <ValidatedForm onSubmit={submit} className="flex max-h-[90dvh] flex-col">
        <header className="flex items-center justify-between border-b p-5">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <button type="button" disabled={busy} onClick={() => dismiss(close)} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-5">
          {children}
        </div>
        <footer className="flex flex-wrap justify-between gap-2 border-t p-4">
          <button type="button" className={subtle} disabled={busy} onClick={() => dismiss(close)}>
            Cancel
          </button>
          <button disabled={busy} className={primary}>
            {busy ? 'Please wait…' : button}
          </button>
        </footer>
      </ValidatedForm>
    </dialog>
  );
}
const headers =
  'name,email,mobile,batch,guardianName,guardianEmail,guardianMobile,guardianId,birthDate,address,amount,due';
type CsvRow = Record<string, string>;
function Import({ batches, close, done }: { batches: Batch[]; close: () => void; done: () => void }) {
  const [errors, setErrors] = useState<string[]>([]);
  const [rows, setRows] = useState<CsvRow[]>([]);
  const [invalid, setInvalid] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  async function file(f?: File) {
    setRows([]);
    setInvalid([]);
    setErrors([]);
    setReady(false);
    if (!f) return;
    setBusy(true);
    try {
      if (f.size > 600000) throw Error('Use a CSV under 600 KB.');
      const Papa = await import('papaparse');
      const parsed = Papa.parse<CsvRow>(await f.text(), {
        header: true,
        skipEmptyLines: 'greedy',
        transform: (v) => v.trim(),
        transformHeader: (v) => v.trim(),
      });
      if (parsed.errors.length || parsed.meta.fields?.join(',') !== headers)
        throw Error('Use the template headers and check the column count.');
      if (!parsed.data.length || parsed.data.length > 500)
        throw Error('Include 1 to 500 students per file.');
      setRows(parsed.data);
    } catch (e) {
      setErrors([(e as Error).message]);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rows.length) {
      setErrors(['Choose a CSV file first.']);
      return;
    }
    setBusy(true);
    try {
      const data = rows.map(({ batch, amount, due, ...rest }) => ({
        ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v)),
        batchId: batches.find((b) => b.name === batch)?.id || '',
        ...(amount || due ? { fees: [{ amount, due }] } : {}),
      }));
      const result = await api<{ errors: string[]; invalid?: number[]; created?: Row[] }>(
        'students/import',
        'POST',
        { rows: data, commit: ready },
      );
      setInvalid(result.invalid || []);
      setErrors(result.errors);
      if (result.created) {
        toast.success(result.created.length + ' students admitted');
        done();
      } else setReady(!result.errors.length);
    } catch (e) {
      setInvalid([]);
      setErrors([(e as Error).message]);
      setReady(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Import CSV"
      button={ready ? 'Confirm ' + rows.length + ' admissions' : 'Validate rows'}
      close={close}
      busy={busy}
      submit={submit}
    >
      <a
        className="text-sm font-semibold underline"
        download="admissions.csv"
        href={'data:text/csv;charset=utf-8,' + encodeURIComponent(headers + '\r\n')}
      >
        Download CSV template
      </a>
      <p className="text-sm text-slate-600">
        Up to 500 rows. Use exact batch names and YYYY-MM-DD dates. For a verified parent, enter their ID
        and email and leave guardian name and mobile blank. Optional amount is in INR.
      </p>
      <input
        className="min-w-0 rounded-xl border p-3 text-sm"
        disabled={busy}
        aria-label="CSV file"
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => file(e.target.files?.[0])}
      />
      {invalid.length > 0 ? (
        <div className="grid gap-2">
          <Notice warning>
            {invalid.length} invalid / {rows.length - invalid.length} valid. Fix and re-upload before
            saving.
          </Notice>
          {invalid.map((i, k) => (
            <p key={i} className="break-words rounded-lg bg-rose-50 p-3 text-sm text-rose-900">
              {rows[i].name} / {errors[k]}
            </p>
          ))}
        </div>
      ) : (
        errors.length > 0 && <Notice>{errors.join(' / ')}</Notice>
      )}
      {ready && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          All rows validated. Review before confirming.
        </p>
      )}
      {rows.map((r, i) =>
        invalid.includes(i) ? null : (
          <div key={i} className="break-words border-b pb-2 text-sm">
            <b>
              {i + 2}. {r.name}
            </b>{' '}
            · {r.batch}
            <p>
              {r.email} · {r.mobile}
            </p>
            <p>
              Guardian · {r.guardianEmail} {r.guardianId}
            </p>
            {r.amount && (
              <p>
                ₹{r.amount} · {r.due}
              </p>
            )}
          </div>
        ),
      )}
    </Modal>
  );
}
function Block({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="min-w-0 break-words rounded-2xl border bg-white p-5 text-sm shadow-sm [&_p]:mt-2 [&_p]:text-slate-600">
      <h3 className="mb-3 font-display text-base font-bold">{name}</h3>
      {children}
    </section>
  );
}
function Details({
  id,
  brand,
  role,
  batches,
  refresh,
  back,
}: { id: string; back: () => void } & Pick<Props, 'brand' | 'role' | 'batches' | 'refresh'>) {
  const [deactivate, setDeactivate] = useState(false);
  const [data, setData] = useState<Profile>();
  const [mode, setMode] = useState<Action>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    api<Profile>('students/' + id)
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, version]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const form = e.currentTarget;
      if (form.querySelector('[data-photo-busy]')) throw Error('Please wait for the photo preview.');
      const values =
        mode === 'Edit photo & address' ? Object.fromEntries(new FormData(form)) : payload(form);
      await api(
        'students/' + id + '/update',
        'POST',
        'photo' in values && values.photo === '' ? { ...values, photo: null } : values,
      );
      setMode(undefined);
      setVersion((v) => v + 1);
      toast.success('Student profile updated');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const student = data?.member.user;
  return (
    <div className="grid grid-cols-1 gap-4 motion-safe:animate-reveal">
      <div className="flex flex-wrap gap-2">
        <button className={subtle} onClick={back}>
          Back to directory
        </button>
        {role === 'ADMIN' &&
          data &&
          (['Link parent', 'Transfer batch', 'Schedule fees'] as const).map((v) => (
            <button
              key={v}
              className={subtle}
              onClick={() => {
                setMode(v);
                setError('');
              }}
            >
              {v}
            </button>
          ))}
        {role === 'ADMIN' && data && typeof data.statusVersion === 'number' && (
          <button
            className="inline-flex min-h-10 items-center rounded-xl border border-rose-200 bg-white px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 sm:ml-auto"
            onClick={() => setDeactivate(true)}
          >
            Deactivate student
          </button>
        )}
      </div>
      {deactivate && role === 'ADMIN' && data && typeof data.statusVersion === 'number' && (
        <StudentStatusDialog
          student={{
            id: data.id,
            code: idOf(data),
            name: data.member.user.name,
            version: data.statusVersion,
            academy: brand.displayName,
          }}
          action="deactivate"
          close={() => setDeactivate(false)}
          saved={() => {
            back();
            void refresh().catch(() => toast.warning('Student deactivated. Refresh to update totals.'));
          }}
        />
      )}
      {error && !mode && <Notice>{error}</Notice>}
      {!data && !error && <p role="status">Loading profile…</p>}
      {data && student && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.guardians ? (
            <>
              <IdentityCard
                data={data}
                brand={brand}
                onColors={(cardColors) =>
                  setData((current) => (current ? { ...current, cardColors } : current))
                }
                edit={
                  role === 'ADMIN'
                    ? () => {
                        setError('');
                        setMode('Edit photo & address');
                      }
                    : undefined
                }
              />
              <StudentDetails data={data} />
            </>
          ) : (
            <Block name={student.name}>
              <p>{idOf(data)}</p>
              <p>
                {data.batch.name} / {data.batch.program}
              </p>
            </Block>
          )}
          {data.fees && (
            <Block name="Scheduled fees">
              {data.fees.map((f) => (
                <p key={f.due}>
                  {f.due} · ₹{(f.paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              ))}
              {!data.fees.length && 'No installments scheduled.'}
            </Block>
          )}
          {data.history && (
            <Block name="Enrollment history">
              {data.history.map((h, i) => (
                <p key={i}>
                  {h.batch.name} · {h.batch.program} ·{' '}
                  {h.started
                    ? new Date(h.started).toLocaleDateString('en-IN')
                    : 'Start date unavailable'}{' '}
                  – {h.ended ? new Date(h.ended).toLocaleDateString('en-IN') : 'Current'}
                </p>
              ))}
            </Block>
          )}
          <Block name="Latest results">
            {data.results.map((r, i) => (
              <p key={i}>
                {r.exam} · {r.score}/{r.maximum}
              </p>
            ))}
            {!data.results.length && 'No results published.'}
          </Block>
          <Block name="Recent campus activity">
            {data.attendance.map((r, i) => (
              <p key={i}>
                {r.direction} ·{' '}
                {new Date(r.occurredAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </p>
            ))}
            {!data.attendance.length && 'No activity recorded.'}
          </Block>
        </div>
      )}
      {mode && (
        <Modal
          title={mode}
          button={mode === 'Edit photo & address' ? 'Save changes' : mode}
          close={() => {
            setError('');
            setMode(undefined);
          }}
          busy={busy}
          submit={submit}
        >
          {mode === 'Edit photo & address' ? (
            <>
              <Portrait initial={data?.photo} />
              <label className="grid gap-2 text-sm font-medium">
                Residential address
                <textarea
                  className={input + ' min-h-24 py-2'}
                  name="address"
                  maxLength={300}
                  defaultValue={data?.address ?? ''}
                  placeholder="House number, street, city, state and PIN code"
                />
              </label>
              <p className="text-xs text-slate-500">
                The address will appear on the back of the student ID.
              </p>
            </>
          ) : mode === 'Link parent' ? (
            <ParentFields />
          ) : mode === 'Transfer batch' ? (
            <SelectField
              name="batchId"
              label="New batch"
              required
              placeholder="Select another batch"
              options={batches
                .filter((b) => b.id !== data?.batch.id)
                .map((b) => ({ value: b.id, label: b.name + ' · ' + b.program }))}
            />
          ) : (
            <Fees required />
          )}
          {error && <Notice>{error}</Notice>}
        </Modal>
      )}
    </div>
  );
}
export default function Directory(props: Props) {
  const [q, setQ] = useState(props.initial),
    [page, setPage] = useState(1),
    [version, setVersion] = useState(0);
  const [rows, setRows] = useState<Row[]>(),
    [error, setError] = useState('');
  const [id, setId] = useState(''),
    [upload, setUpload] = useState(false);
  useEffect(() => {
    setQ(props.initial);
    setPage(1);
    setId('');
  }, [props.initial]);
  useEffect(() => {
    let active = true;
    setError('');
    setRows(undefined);
    const timer = setTimeout(
      () =>
        api<Row[]>('students?page=' + page + '&q=' + encodeURIComponent(q))
          .then((r) => {
            if (active) setRows(r);
          })
          .catch((e) => {
            if (active) setError(e.message);
          }),
      180,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, page, version, props.revision]);
  if (id)
    return (
      <Details
        {...props}
        id={id}
        back={() => {
          setId('');
          setVersion((v) => v + 1);
        }}
      />
    );
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap justify-between gap-3">
        <label className="relative min-w-0 flex-auto sm:max-w-sm">
          <Search className="absolute left-3 top-3.5 text-slate-500" size={17} />
          <input
            aria-label="Search students"
            className={input + ' pl-10'}
            placeholder="Name, student ID or batch"
            value={q}
            maxLength={120}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {props.role === 'ADMIN' && (
          <button className={primary} onClick={() => setUpload(true)}>
            Import CSV
          </button>
        )}
      </div>
      {error ? (
        <Notice>
          {error}{' '}
          <button className="underline" onClick={() => setVersion(version + 1)}>
            Retry
          </button>
        </Notice>
      ) : !rows ? (
        <div className="h-28 rounded-2xl bg-white p-5 motion-safe:animate-pulse" role="status">
          Loading students…
        </div>
      ) : (
        <div className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm">
          {!rows.length && <p className="p-6 text-sm text-slate-600">No students found.</p>}
          {rows.slice(0, 20).map((row) => (
            <button
              key={row.id}
              className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-4 text-left text-sm transition hover:bg-slate-50 sm:grid-cols-[1fr_1fr_1fr_auto]"
              onClick={() => setId(row.id)}
            >
              <b className="break-words">{row.member.user.name}</b>
              <span className="break-all font-mono text-xs text-slate-600 max-sm:col-start-1">
                {idOf(row)}
              </span>
              <span className="break-words max-sm:col-start-1">
                {row.batch.name} · {row.batch.program}
              </span>
              <ChevronRight size={16} className="max-sm:col-start-2 max-sm:row-start-1" />
            </button>
          ))}
        </div>
      )}
      {(page > 1 || (rows?.length ?? 0) > 20) && (
        <div className="flex items-center justify-between">
          <button className={subtle} disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          Page {page}
          <button
            className={subtle}
            disabled={(rows?.length ?? 0) <= 20}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {upload && (
        <Import
          batches={props.batches}
          close={() => setUpload(false)}
          done={() => {
            setUpload(false);
            setQ('');
            setPage(1);
            setVersion(version + 1);
            props.refresh().catch((e) => setError(e.message));
          }}
        />
      )}
    </div>
  );
}
