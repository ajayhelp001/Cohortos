'use client';
import { Checkbox } from '../shared/checkbox';
import { ArrowLeft, Gift, Wallet, Check, UserPlus, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { ValidatedForm, Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { ArrowRight, Users, GraduationCap, Building2, ShieldCheck } from 'lucide-react';
import { type Lead } from './intake';
import { Portrait } from '../students/portrait';
import { ParentFields, Fees, payload as formPayload } from '../students/admission-fields';
import { api } from '../shared/request';
import { type Batch } from '../shared/types';
import { Field } from '../shared/field';
export function RecordForm({
  onAcademyLock,
  kind,
  batches,
  onDone,
  onClose,
  lead,
}: {
  onAcademyLock?: (locked: boolean) => void;
  lead?: Lead;
  kind: 'academy' | 'student';
  batches: Batch[];
  onDone: () => Promise<void>;
  onClose: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [gift, setGift] = useState(true);
  const [saved, setSaved] = useState(false);
  const [setup, setSetup] = useState<string>();
  const issued = useRef<string | undefined>(undefined);
  const student = kind === 'student';
  const [existing, setExisting] = useState(false);
  const title = student ? 'Register student' : 'Create academy';
  const Icon = student ? Users : Building2;
  const missing = student && !batches.length;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (error || setup) window.scrollTo(0, 0);
  }, [setup, error]);
  const finish = onClose;
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || missing) return;
    if (e.currentTarget.querySelector('[data-photo-busy]')) {
      setError('Please wait for the photo preview.');
      return;
    }
    const payload: Record<string, unknown> = formPayload(e.currentTarget);
    if (kind === 'academy') {
      if (payload.issue) payload.gift = Number(payload.gift);
      else delete payload.gift;
      delete payload.issue;
      payload.school = payload.school === 'School';
      payload.testsEnabled = !!payload.testsEnabled;
      payload.examsEnabled = !!payload.examsEnabled;
    }
    if (student && lead) payload.enquiryCode = lead.code;
    if (kind === 'academy') onAcademyLock?.(true);
    setBusy(true);
    setError('');
    try {
      if (!saved) {
        const result = await api<{
          enrollment?: string;
          guardianId?: string;
          adminId?: string;
          setupCode?: string;
        }>(student ? 'students' : 'academies', 'POST', payload);
        issued.current = result.enrollment
          ? 'Student ' + result.enrollment + ' / Guardian ' + result.guardianId
          : result.adminId
            ? 'Admin ' + result.adminId
            : undefined;
        setSaved(true);
        if (result.setupCode) {
          setSetup(result.setupCode);
          return;
        }
      }
      await onDone();
      toast.success(student ? 'Student registered' : 'Academy created', {
        description: issued.current,
        duration: issued.current ? 12000 : 4500,
      });
      finish();
    } catch (e) {
      if (kind === 'academy') onAcademyLock?.(false);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const content = setup ? (
    <section className="mx-auto grid max-w-lg gap-4 p-6">
      <h2 id="record-title" className="text-lg font-semibold">
        Academy created
      </h2>
      <p>{issued.current}</p>
      <p className="text-sm">
        Share this single-use sign-in code separately from the initial password. You will only see it
        here.
      </p>
      <code className="break-all rounded-xl bg-slate-100 p-3">{setup}</code>
      <button
        type="button"
        disabled={busy}
        className="min-h-11 rounded-xl bg-[var(--brand)] text-[var(--ink)]"
        onClick={() => {
          onAcademyLock?.(false);
          finish();
          void onDone().catch(() => toast.error('Refresh the workspace to see your academy.'));
        }}
      >
        <Check size={16} className="mr-2 inline" />I saved the code
      </button>
    </section>
  ) : (
    <ValidatedForm noValidate onSubmit={submit} className="flex flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 p-4 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-[var(--brand)]">
          <Icon size={21} />
        </span>
        <div className="flex-1">
          <h2 id="record-title" className="text-lg font-semibold tracking-tight">
            {title}
          </h2>
          <p aria-live="polite" className="text-xs text-slate-500">
            {student ? 'Enrollment, family and fees' : 'Organization, administrator and access'}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm text-slate-600 hover:bg-slate-100"
          onClick={() => finish()}
          aria-label="Back"
        >
          <ArrowLeft size={16} />
          Back
        </button>
      </header>
      <div className="p-4 sm:p-6">
        {error && (
          <Notice>
            {saved ? 'Saved. Retry loading the workspace. ' : ''}
            {error}
          </Notice>
        )}
        {missing ? (
          <Notice warning>Create a batch before registering a student.</Notice>
        ) : (
          <fieldset
            disabled={busy || saved}
            className={
              student
                ? 'grid min-w-0 gap-6 divide-y divide-slate-200 [&>section+section]:pt-6'
                : 'grid min-w-0 items-start gap-6 lg:grid-cols-2'
            }
          >
            {kind === 'academy' ? (
              <>
                <div className="grid min-w-0 gap-4">
                  <h3 className="border-b pb-3 text-sm font-semibold">Academy details</h3>
                  <Field name="name" label="Academy name" />
                  <SelectField
                    name="school"
                    label="Organization"
                    defaultValue="Institute"
                    options={['Institute', 'School'].map((value) => ({ value, label: value }))}
                  />
                  <Field name="slug" label="Academy slug" placeholder="my-academy" />
                </div>
                <div className="grid min-w-0 gap-4">
                  <h3 className="border-b pb-3 text-sm font-semibold">Administrator</h3>
                  <Field name="adminName" label="Administrator name" />
                  <Field name="adminEmail" label="Administrator email" type="email" />
                  <Field name="adminPassword" label="Initial password" type="password" />
                </div>
                <div className="grid min-w-0 gap-3 rounded-2xl bg-slate-50 p-4 lg:col-span-2 lg:grid-cols-2 lg:gap-x-6">
                  <div className="grid content-start gap-3">
                    <h3 className="text-sm font-semibold">Paper access</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <Checkbox name="testsEnabled" label="Test" />
                      <Checkbox name="examsEnabled" label="Exam" />
                    </div>
                    <p className="text-xs text-slate-600">
                      Enable either or both. You can change access later in Exams.
                    </p>
                  </div>
                  <div className="grid min-w-0 gap-3">
                    <h3 className="text-sm font-semibold">
                      <Gift size={16} className="mr-2 inline" />
                      Welcome offer
                    </h3>
                    <Checkbox
                      name="issue"
                      onChange={setGift}
                      label="Grant a one-time credit gift"
                      defaultChecked
                    />
                    <fieldset disabled={!gift} className={gift ? 'min-w-0' : 'hidden'}>
                      <Field name="gift" type="number" label="Gift credits" defaultValue="2000" />
                    </fieldset>
                  </div>
                </div>
              </>
            ) : (
              <>
                <section className="grid min-w-0 gap-4">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <GraduationCap size={19} />
                    Student details
                  </h3>
                  {lead && (
                    <p className="text-sm font-semibold">
                      Admission from {lead.code} / {lead.program}
                    </p>
                  )}

                  <Portrait />
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                    <Field name="name" label="Student name" defaultValue={lead?.name} />

                    <SelectField
                      label="Batch"
                      name="batchId"
                      required
                      placeholder="Select a batch"
                      options={batches.map((b) => ({
                        value: b.id,
                        label: b.name + ' \u00b7 ' + b.program,
                      }))}
                    />

                    <Field name="email" label="Student email" type="email" />
                    <Field
                      name="mobile"
                      defaultValue={lead?.mobile}
                      label="Student mobile"
                      type="tel"
                      placeholder="10-digit mobile number"
                    />
                    <Field
                      name="birthDate"
                      type="date"
                      label="Date of birth (optional)"
                      required={false}
                    />
                    <Field name="address" label="Address (optional)" required={false} />
                  </div>
                  <p className="flex items-center gap-2 text-xs text-slate-600">
                    <ShieldCheck size={16} />A student ID will be issued on registration.
                  </p>
                </section>
                <section className="grid min-w-0 gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="flex items-center gap-2 font-semibold">
                      <Users size={18} />
                      Parent or guardian
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {['New guardian', 'Existing parent'].map((v, i) => (
                        <button
                          key={v}
                          type="button"
                          aria-pressed={existing === !!i}
                          onClick={() => setExisting(!!i)}
                          className="rounded-xl border px-3 py-2 text-sm aria-pressed:bg-[var(--brand)] aria-pressed:text-[var(--ink)]"
                        >
                          {i ? (
                            <Link2 size={16} className="mr-2 inline" />
                          ) : (
                            <UserPlus size={16} className="mr-2 inline" />
                          )}
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                  <fieldset
                    disabled={existing}
                    className={existing ? 'hidden' : 'grid min-w-0 gap-4 lg:grid-cols-3'}
                  >
                    <Field name="guardianName" label="Guardian name" />
                    <Field name="guardianEmail" label="Guardian email" type="email" />
                    <Field
                      name="guardianMobile"
                      label="Guardian mobile"
                      type="tel"
                      placeholder="10-digit mobile number"
                    />
                  </fieldset>
                  <fieldset
                    disabled={!existing}
                    className={existing ? 'grid min-w-0 gap-4 sm:grid-cols-2' : 'hidden'}
                  >
                    <ParentFields />
                  </fieldset>
                </section>
                <section className="grid min-w-0 gap-4">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <Wallet size={18} />
                    Fees and installments
                  </h3>
                  <Fees admission required />
                </section>
              </>
            )}
          </fieldset>
        )}
      </div>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50 px-4 py-3 sm:px-6">
        <button
          type="button"
          disabled={busy}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-100"
          onClick={finish}
        >
          <ArrowLeft className="mr-1 inline" size={16} />
          Back
        </button>
        {!missing && (
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:brightness-95 disabled:opacity-60"
            disabled={busy}
          >
            {busy ? 'Saving...' : saved ? 'Refresh' : title}
            <ArrowRight size={16} />
          </button>
        )}
      </footer>
    </ValidatedForm>
  );
  return (
    <div className="mx-auto max-w-6xl rounded-[20px] border border-black/5 bg-white shadow-sm motion-safe:animate-reveal">
      {content}
    </div>
  );
}
