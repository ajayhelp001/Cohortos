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
  role,
  resumeAdmissionId,
  batches,
  onDone,
  onClose,
  onViewStudent,
  lead,
}: {
  onAcademyLock?: (locked: boolean) => void;
  lead?: Lead;
  kind: 'academy' | 'student';
  role: string;
  resumeAdmissionId?: string;
  batches: Batch[];
  onDone: () => Promise<void>;
  onClose: () => void;
  onViewStudent?: (id: string) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [gift, setGift] = useState(true);
  const [saved, setSaved] = useState(false);
  const [setup, setSetup] = useState<string>();
  const [draftId, setDraftId] = useState<string>();
  const [developmentCode, setDevelopmentCode] = useState<string>();
  const [resendSeconds, setResendSeconds] = useState(0);
  const [expiresSeconds, setExpiresSeconds] = useState(0);
  const [registrationResult, setRegistrationResult] = useState<{ id: string; enrollment: string; guardianId: string }>();
  const issued = useRef<string | undefined>(undefined);
  const student = kind === 'student';
  const [existing, setExisting] = useState(false);
  const [nextRoll, setNextRoll] = useState<string>();
  const [programFees, setProgramFees] = useState<{ batchId: string; standardFeePaise: number | null }[]>([]);
  const [batchId, setBatchId] = useState('');
  const [discount, setDiscount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [discountApprovalId, setDiscountApprovalId] = useState('');
  const [discountStatus, setDiscountStatus] = useState('');
  const [requestId, setRequestId] = useState(resumeAdmissionId ?? '');
  const [restored, setRestored] = useState<Record<string, unknown> | null>(null);
  const [draftLoading, setDraftLoading] = useState(!!resumeAdmissionId);
  const formRef = useRef<HTMLFormElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initial = (name: string) => typeof restored?.[name] === 'string' ? restored[name] as string : undefined;
  const basePaise = programFees.find(p => p.batchId === batchId)?.standardFeePaise;
  const discountPaise = /^\d+(?:\.\d{1,2})?$/.test(discount) ? Math.round(Number(discount) * 100) : 0;
  const title = student ? 'Register student' : 'Create academy';
  const Icon = student ? Users : Building2;
  const missing = student && !batches.length;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (!student) return;
    let live = true;
    api<{ rollNumber: string }>('students/next-roll').then(result => {
      if (live) setNextRoll(result.rollNumber);
    }).catch(() => {});
    return () => { live = false; };
  }, [student]);
  useEffect(() => {
    if (!student) return;
    api<{ batchId: string; standardFeePaise: number | null }[]>('students/admission-programs').then(setProgramFees).catch(() => {});
  }, [student]);
  useEffect(() => {
    if (!resumeAdmissionId) return;
    api<{ draft: Record<string, unknown>; discountPaise: number; status: string; expiresAt: string }>('admission-discounts/' + resumeAdmissionId + '/draft')
      .then(result => {
        setRestored(result.draft);
        setBatchId(String(result.draft.batchId ?? ''));
        setExisting(!!result.draft.guardianId);
        setDiscount((result.discountPaise / 100).toFixed(2));
        setDiscountReason(String(result.draft.discountReason ?? ''));
        setDiscountApprovalId(resumeAdmissionId);
        setDiscountStatus(new Date(result.expiresAt).getTime() <= Date.now() ? 'EXPIRED' : result.status);
      }).catch(error => setError((error as Error).message)).finally(() => setDraftLoading(false));
  }, [resumeAdmissionId]);
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);
  async function saveDraft(id = requestId) {
    if (!id || !formRef.current) return;
    const draft = JSON.stringify(formPayload(formRef.current));
    await api('admission-discounts/' + id + '/draft', 'PATCH', { draft });
  }
  function queueDraftSave() {
    if (!requestId) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void saveDraft().catch(() => toast.error('Admission draft was not saved. Try again.')); }, 500);
  }
  useEffect(() => {
    if (error || setup) window.scrollTo(0, 0);
  }, [setup, error]);
  useEffect(() => {
    if (!draftId || resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds(Math.max(0, resendSeconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [draftId, resendSeconds]);
  useEffect(() => {
    if (!draftId || expiresSeconds <= 0) return;
    const timer = window.setTimeout(() => setExpiresSeconds(Math.max(0, expiresSeconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [draftId, expiresSeconds]);
  const finish = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (requestId && !registrationResult) void saveDraft().catch(() => toast.error('Admission draft could not be saved.'));
    onClose();
  };
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || missing) return;
    if (e.currentTarget.querySelector('[data-photo-busy]')) {
      setError('Please wait for the photo preview.');
      return;
    }
    const payload: Record<string, unknown> = formPayload(e.currentTarget);
    if (student) {
      if (!discount) { delete payload.discountAmount; delete payload.discountReason; }
      if (discount) {
        payload.discountAmount = discount;
        if (role === 'STAFF') {
          if (discountStatus !== 'APPROVED' || !discountApprovalId) { setError('Wait for Academy Admin to approve this discount.'); return; }
          payload.discountApprovalId = discountApprovalId;
        } else payload.discountReason = discountReason;
      }
    }
    if (kind === 'academy') {
      if (payload.issue) payload.gift = Number(payload.gift);
      else delete payload.gift;
      delete payload.issue;
      payload.testsEnabled = !!payload.testsEnabled;
      payload.examsEnabled = !!payload.examsEnabled;
    }
    if (student && lead) payload.enquiryCode = lead.code;
    if (kind === 'academy') onAcademyLock?.(true);
    setBusy(true);
    setError('');
    try {
      if (!saved) {
        if (student) {
          const sent = await api<{ id: string; developmentCode?: string }>('students/verification/send', 'POST', payload);
          setDraftId(sent.id);
          setDevelopmentCode(sent.developmentCode);
          setResendSeconds(60);
          setExpiresSeconds(300);
          toast.success('Verification codes sent', { description: 'Ask the student and parent for their separate codes.' });
          return;
        }
        const result = await api<{
          enrollment?: string;
          guardianId?: string;
          adminId?: string;
          setupCode?: string;
        }>('academies', 'POST', payload);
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
  const content = draftLoading ? <div role="status" className="p-8 text-sm text-slate-600">Loading saved admission…</div> : registrationResult ? (
    <section className="mx-auto grid max-w-lg gap-4 p-6" aria-live="polite">
      <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Check size={24}/></span>
      <h2 className="text-xl font-semibold">Registration complete</h2>
      <p className="text-sm text-slate-600">Both mobiles are verified. Share each ID only with its owner. Each person can choose a password through Forgot password using their registered mobile.</p>
      <div className="grid gap-2 rounded-xl border bg-slate-50 p-4 text-sm">
        <p>Student roll number <strong className="ml-2 font-mono">{registrationResult.enrollment}</strong></p>
        <p>Parent ID <strong className="ml-2 font-mono">{registrationResult.guardianId}</strong></p>
      </div>
      <p className="text-xs text-slate-600">The printable student ID card is available from the student profile.</p>
      {onViewStudent && <button type="button" className="min-h-11 rounded-xl bg-[var(--brand)] px-4 font-semibold text-[var(--ink)]" onClick={() => onViewStudent(registrationResult.id)}>View profile and ID card <ArrowRight size={16} className="ml-1 inline" /></button>}
      <button type="button" className="min-h-11 rounded-xl border px-4 text-sm" onClick={finish}>Done</button>
    </section>
  ) : setup ? (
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
  ) : draftId ? (
    <ValidatedForm noValidate className="mx-auto grid max-w-lg gap-4 p-5 sm:p-7" onSubmit={async event => {
      event.preventDefault();
      if (busy) return;
      const values = new FormData(event.currentTarget);
      const studentCode = String(values.get('studentCode') ?? '').trim();
      const parentCode = String(values.get('parentCode') ?? '').trim();
      if (!/^\d{6}$/.test(studentCode) || !/^\d{6}$/.test(parentCode)) {
        setError('Enter both 6-digit codes.');
        event.currentTarget.querySelector<HTMLInputElement>(!/^\d{6}$/.test(studentCode) ? '[name="studentCode"]' : '[name="parentCode"]')?.focus();
        return;
      }
      setBusy(true); setError('');
      try {
        const result = await api<{ id: string; enrollment: string; guardianId: string }>('students/verification/complete','POST',{
          id: draftId, studentCode, parentCode,
        });
        issued.current = 'Student ' + result.enrollment + ' / Parent ' + result.guardianId;
        setSaved(true);
        setRegistrationResult(result);
        void onDone().catch(() => toast.error('Refresh the workspace to see the new student.'));
        toast.success('Student and parent registered', { description: issued.current, duration: 12000 });
      } catch(e) { setError((e as Error).message); }
      finally { setBusy(false); }
    }}>
      <h2 className="text-xl font-semibold">Verify both mobiles</h2>
      <p className="text-sm text-slate-600">Enter the codes received by the student and parent. Up to 5 verification attempts are allowed.</p>
      <p className="rounded-xl bg-slate-50 p-3 text-sm font-medium text-slate-700" role="status">{expiresSeconds > 0 ? `Codes expire in ${Math.floor(expiresSeconds / 60)}:${String(expiresSeconds % 60).padStart(2, '0')}` : 'Codes expired. Start over to request new ones.'}</p>
      {developmentCode && <Notice warning>Local development code for both numbers: {developmentCode}</Notice>}
      {error && <Notice>{error}</Notice>}
      <Field name="studentCode" label="Student's 6-digit code" type="tel" />
      <Field name="parentCode" label="Parent's 6-digit code" type="tel" />
      <div className="flex flex-wrap gap-2">
        <button disabled={busy || expiresSeconds <= 0} className="min-h-11 rounded-xl bg-[var(--brand)] px-4 font-semibold text-[var(--ink)] disabled:opacity-50">Verify and register <ArrowRight size={16} className="ml-1 inline" /></button>
        <button type="button" disabled={busy || resendSeconds > 0 || expiresSeconds <= 0} className="min-h-11 rounded-xl border px-4 text-sm disabled:opacity-50" onClick={async()=>{
          if (!draftId) return;
          setBusy(true); setError('');
          try { const response=await api<{developmentCode?:string}>('students/verification/resend','POST',{id:draftId}); setDevelopmentCode(response.developmentCode); setResendSeconds(60); setExpiresSeconds(300); toast.success('Fresh codes sent'); }
          catch(e) { setError((e as Error).message); }
          finally { setBusy(false); }
        }}>{resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend codes'}</button>
        <button type="button" className="min-h-11 rounded-xl border px-4 text-sm" onClick={() => { setDraftId(undefined); toast.message('Start registration again', { description: 'You will need to re-enter the details and request fresh codes.' }); }}>Start over</button>
      </div>
    </ValidatedForm>
  ) : (
    <ValidatedForm ref={formRef} noValidate onSubmit={submit} onInput={queueDraftSave} onChange={queueDraftSave} className="flex flex-col">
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
                  <SelectField
                    name="instituteType"
                    label="Institute type"
                    required
                    options={[{value:'JEE',label:'JEE'},{value:'NEET',label:'NEET'},{value:'JEE_NEET',label:'JEE + NEET'}]}
                  />
                  <Field name="name" label="Academy name" />
                  <Field name="slug" label="Unique academy code" placeholder="my-academy" />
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

                  <Portrait initial={initial('photo')} />
                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    Student roll number: <strong>{nextRoll ?? 'Loading...'}</strong>
                    <span className="mt-1 block text-xs text-slate-500">Reserved on registration; another admission may change this preview.</span>
                  </p>
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                    <Field name="name" label="Student name" defaultValue={initial('name') ?? lead?.name} />

                    <SelectField
                      label="Batch"
                      name="batchId"
                      defaultValue={initial('batchId')}
                      onValueChange={value => { setBatchId(value); setDiscount(''); setDiscountApprovalId(''); setDiscountStatus(''); }}
                      required
                      placeholder="Select a batch"
                      options={batches.map((b) => ({
                        value: b.id,
                        label: b.name + ' \u00b7 ' + b.program,
                      }))}
                    />

                    <Field
                      name="mobile"
                      defaultValue={initial('mobile') ?? lead?.mobile}
                      label="Student mobile"
                      type="tel"
                      placeholder="10-digit mobile number"
                    />
                    <Field
                      name="birthDate"
                      type="date"
                      defaultValue={initial('birthDate')}
                      label="Date of birth (optional)"
                      required={false}
                    />
                    <Field name="address" label="Address (optional)" defaultValue={initial('address')} required={false} />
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
                    <Field name="guardianName" label="Guardian name" defaultValue={initial('guardianName')} />
                    <Field
                      name="guardianMobile"
                      defaultValue={initial('guardianMobile')}
                      label="Guardian mobile"
                      type="tel"
                      placeholder="10-digit mobile number"
                    />
                  </fieldset>
                  <fieldset
                    disabled={!existing}
                    className={existing ? 'grid min-w-0 gap-4 sm:grid-cols-2' : 'hidden'}
                  >
                    <Field name="guardianId" label="Verified parent ID" defaultValue={initial('guardianId')} />
                    <Field name="guardianMobile" label="Registered parent mobile" defaultValue={initial('guardianMobile')} type="tel" placeholder="10-digit mobile number" />
                  </fieldset>
                </section>
                <section className="grid min-w-0 gap-4">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <Wallet size={18} />
                    Fees and installments
                  </h3>
                  {basePaise != null && <div className="grid gap-3 rounded-xl border border-slate-200 p-4">
                    <p className="text-sm font-semibold">Program discount</p>
                    <p className="text-xs text-slate-600">Program fee: ₹{(basePaise / 100).toFixed(2)}. Leave discount blank when none applies.</p>
                    <Field name="discountAmount" label="Discount amount (₹, optional)" required={false} value={discount} onChange={e => { setDiscount(e.target.value); setDiscountApprovalId(''); setDiscountStatus(''); }} />
                    <Field name="discountReason" label="Reason for discount" required={false} value={discountReason} onChange={e => setDiscountReason(e.target.value)} />
                    {role === 'STAFF' && discount && <div className="flex flex-wrap items-center gap-2">
                      <button type="button" className="min-h-10 rounded-xl border px-3 text-sm font-medium" onClick={async () => {
                        try {
                          const mobile = (document.querySelector('[name="mobile"]') as HTMLInputElement | null)?.value ?? '';
                          const result = await api<{ id: string }>('admission-discounts', 'POST', { batchId, studentMobile: mobile, amount: discount, reason: discountReason });
                          setDiscountApprovalId(result.id); setDiscountStatus('PENDING'); toast.success('Discount approval requested');
                        } catch (e) { setError((e as Error).message); }
                      }}>Request Admin approval</button>
                      {discountApprovalId && <button type="button" className="min-h-10 rounded-xl border px-3 text-sm font-medium" onClick={async () => {
                        try { const rows = await api<{ id: string; status: string }[]>('admission-discounts'); setDiscountStatus(rows.find(r => r.id === discountApprovalId)?.status ?? 'Unavailable'); }
                        catch (e) { setError((e as Error).message); }
                      }}>Check approval</button>}
                      {discountStatus && <span role="status" className="text-sm font-semibold">{discountStatus}</span>}
                    </div>}
                  </div>}
                  <Fees admission required basePaise={basePaise} discountPaise={discountPaise} />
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
