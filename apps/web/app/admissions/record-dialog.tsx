'use client';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { toast } from 'sonner';
import { ValidatedForm, Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Users, GraduationCap, X, Building2, ShieldCheck } from 'lucide-react';
import { type Lead } from './intake';
import { Portrait } from '../students/portrait';
import { ParentFields, Fees, payload as formPayload } from '../students/admission-fields';
import { api } from '../shared/request';
import { type Batch } from '../shared/types';
import { Field } from '../shared/field';
export function RecordDialog({
  kind,
  batches,
  onDone,
  onClose,
  programs = [],
  lead,
}: {
  programs?: { name: string }[];
  lead?: Lead;
  kind: 'academy' | 'student' | 'batch';
  batches: Batch[];
  onDone: () => Promise<void>;
  onClose: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [customProgram, setCustomProgram] = useState(false);
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [setup, setSetup] = useState<string>();
  const issued = useRef<string | undefined>(undefined);
  const { dialog, closing, dismiss, motion } = useDialogMotion();
  const body = useRef<HTMLDivElement>(null);
  const student = kind === 'student';
  const [existing, setExisting] = useState(false);
  const steps = student
    ? ['Enrollment', 'Student details', 'Guardian', 'Fee schedule']
    : kind === 'academy'
      ? ['Academy details', 'Administrator']
      : ['Batch details'];
  const last = step === steps.length - 1;
  const title = student ? 'Register student' : kind === 'academy' ? 'Create academy' : 'Create batch';
  const Icon = student ? Users : kind === 'academy' ? Building2 : GraduationCap;
  const missing = student && !batches.length;
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
    body.current?.focus({ preventScroll: true });
  }, [step, error]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || missing || closing) return;
    if (e.currentTarget.querySelector('[data-photo-busy]')) {
      setError('Please wait for the photo preview.');
      return;
    }
    if (!last) {
      setStep(step + 1);
      return;
    }
    const payload: Record<string, unknown> = formPayload(e.currentTarget);
    if (student && lead) payload.enquiryCode = lead.code;
    setBusy(true);
    setError('');
    try {
      if (!saved) {
        const result = await api<{
          enrollment?: string;
          guardianId?: string;
          adminId?: string;
          setupCode?: string;
        }>(kind === 'academy' ? 'academies' : student ? 'students' : 'batches', 'POST', payload);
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
      toast.success(
        student ? 'Student registered' : kind === 'academy' ? 'Academy created' : 'Batch created',
        { description: issued.current, duration: issued.current ? 12000 : 4500 },
      );
      dismiss(onClose);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="record-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy && !setup) dismiss(onClose);
      }}
      className={
        motion +
        'fixed inset-0 m-auto max-h-none w-[min(92vw,34rem)] max-w-none overflow-hidden rounded-2xl bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-sm'
      }
    >
      {setup ? (
        <section className="grid max-h-[90dvh] gap-4 overflow-y-auto p-6">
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
              dismiss(onClose);
              void onDone().catch(() => toast.error('Refresh the workspace to see your academy.'));
            }}
          >
            I saved the code
          </button>
        </section>
      ) : (
        <ValidatedForm
          noValidate
          onSubmit={submit}
          className="flex max-h-[min(90dvh,calc(100dvh-2rem))] flex-col"
        >
          <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 p-4 sm:px-6">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-[var(--brand)]">
              <Icon size={21} />
            </span>
            <div className="flex-1">
              <h2 id="record-title" className="text-lg font-semibold tracking-tight">
                {title}
              </h2>
              <p aria-live="polite" className="text-xs text-slate-500">
                {steps.length > 1 && `Step ${step + 1} of ${steps.length} · `}
                {steps[step]}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
              onClick={() => dismiss(onClose)}
              aria-label="Close"
            >
              <X size={19} />
            </button>
          </header>
          <div
            ref={body}
            tabIndex={-1}
            className="min-h-0 overflow-y-auto overscroll-contain p-4 outline-none sm:p-6"
          >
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
                disabled={busy || saved || closing}
                className={steps.length > 1 ? 'min-w-0 min-h-[242px]' : 'min-w-0'}
              >
                {kind === 'batch' ? (
                  <div className="grid gap-4">
                    <Field name="name" label="Batch name" />
                    {programs.length && !customProgram ? (
                      <SelectField
                        name="program"
                        label="Program"
                        required
                        placeholder="Choose a program"
                        options={programs.map((p) => ({ label: p.name, value: p.name }))}
                      />
                    ) : (
                      <Field name="program" label="Program" />
                    )}
                    {programs.length > 0 && (
                      <button
                        type="button"
                        className="min-h-10 text-left text-sm font-semibold text-[var(--brand)]"
                        onClick={() => setCustomProgram(!customProgram)}
                      >
                        {customProgram ? 'Choose an existing program' : '+ Create a new program'}
                      </button>
                    )}
                  </div>
                ) : kind === 'academy' ? (
                  <>
                    <div className={step === 0 ? 'grid gap-4 motion-safe:animate-reveal' : 'hidden'}>
                      <Field name="name" label="Academy name" />
                      <Field name="slug" label="Academy slug" placeholder="my-academy" />
                    </div>
                    <div className={step === 1 ? 'grid gap-4 motion-safe:animate-reveal' : 'hidden'}>
                      <Field name="adminName" label="Administrator name" />
                      <Field name="adminEmail" label="Administrator email" type="email" />
                      <Field name="adminPassword" label="Initial password" type="password" />
                    </div>
                  </>
                ) : (
                  <>
                    <div className={step === 0 ? 'grid gap-4 motion-safe:animate-reveal' : 'hidden'}>
                      {lead && (
                        <p className="text-sm font-semibold">
                          Admission from {lead.code} / {lead.program}
                        </p>
                      )}
                      <Field name="name" label="Student name" defaultValue={lead?.name} />
                      <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                        <ShieldCheck className="shrink-0 text-[var(--brand)]" size={18} />A student ID is
                        issued on confirmation. You can link a verified parent or create a new guardian.
                      </div>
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
                    </div>
                    <div className={step === 1 ? 'grid gap-4 motion-safe:animate-reveal' : 'hidden'}>
                      <Portrait />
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
                    <div className={step === 2 ? 'grid gap-4 motion-safe:animate-reveal' : 'hidden'}>
                      <div className="flex flex-wrap gap-2">
                        {['New guardian', 'Existing parent'].map((v, i) => (
                          <button
                            key={v}
                            type="button"
                            aria-pressed={existing === !!i}
                            onClick={() => setExisting(!!i)}
                            className="rounded-xl border px-3 py-2 text-sm aria-pressed:bg-[var(--brand)] aria-pressed:text-[var(--ink)]"
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                      <fieldset
                        disabled={existing}
                        className={existing ? 'hidden' : 'grid min-w-0 gap-4'}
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
                        className={existing ? 'grid min-w-0 gap-4' : 'hidden'}
                      >
                        <ParentFields />
                      </fieldset>
                    </div>
                    <div className={step === 3 ? 'grid gap-4 motion-safe:animate-reveal' : 'hidden'}>
                      <Fees />
                    </div>
                  </>
                )}
              </fieldset>
            )}
          </div>
          <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:px-6">
            <button
              type="button"
              disabled={busy}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-100"
              onClick={() => {
                if (step && !saved) {
                  setStep(step - 1);
                  setError('');
                } else dismiss(onClose);
              }}
            >
              {step && !saved ? 'Back' : 'Cancel'}
            </button>
            {!missing && (
              <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:brightness-95 disabled:opacity-60"
                disabled={busy}
              >
                {busy ? 'Saving…' : saved ? 'Refresh' : last ? title : 'Continue'}
                <ArrowRight size={16} />
              </button>
            )}
          </footer>
        </ValidatedForm>
      )}
    </dialog>
  );
}
