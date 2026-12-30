'use client';
import { Checkbox } from '../shared/checkbox';
import { ArrowLeft, Gift, Wallet, Check, UserPlus, Link2, Smartphone, Clock3, RefreshCw, RotateCcw, Percent } from 'lucide-react';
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
import { OtpBoxes } from '../auth/otp-boxes';
export function RecordForm({
  onAcademyLock,
  kind,
  role,
  canDiscount,
  resumeAdmissionId,
  registerDraftSave,
  onDraftCreated,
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
  canDiscount: boolean;
  resumeAdmissionId?: string;
  registerDraftSave?: (save: () => Promise<void>) => void;
  onDraftCreated?: (id: string) => void;
  batches: Batch[];
  onDone: () => Promise<void>;
  onClose: () => void;
  onViewStudent?: (id: string) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [gift, setGift] = useState(true);
  const [saved, setSaved] = useState(false);
  const [draftId, setDraftId] = useState<string>();
  const [verificationPhones, setVerificationPhones] = useState<{ student: string; parent: string }>();
  const [developmentCode, setDevelopmentCode] = useState<string>();
  const [verifiedPhones, setVerifiedPhones] = useState<{ student: boolean; parent: boolean }>({ student: false, parent: false });
  const [resendSeconds, setResendSeconds] = useState({ student: 0, parent: 0 });
  const [expiresSeconds, setExpiresSeconds] = useState(0);
  const [registrationResult, setRegistrationResult] = useState<{ id: string; enrollment: string; guardianId: string }>();
  const issued = useRef<string | undefined>(undefined);
  const student = kind === 'student';
  const [existing, setExisting] = useState(false);
  const [nextRoll, setNextRoll] = useState<string>();
  const [programFees, setProgramFees] = useState<{ batchId: string; standardFeePaise: number | null; registrationFeePaise: number | null; installmentTemplate: { due: string; shareBps: number }[] | null; status: 'OPEN' | 'CLOSED' }[]>([]);
  const [batchId, setBatchId] = useState('');
  const [selectedProgram, setSelectedProgram] = useState(lead?.program ?? '');
  const [discount, setDiscount] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [percentError, setPercentError] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [discountApprovalId, setDiscountApprovalId] = useState('');
  const [discountStatus, setDiscountStatus] = useState('');
  const [requestId, setRequestId] = useState(resumeAdmissionId?.startsWith('work:') ? '' : resumeAdmissionId ?? '');
  const [workDraftId, setWorkDraftId] = useState(resumeAdmissionId?.startsWith('work:') ? resumeAdmissionId.slice(5) : '');
  const workDraftIdRef = useRef(resumeAdmissionId?.startsWith('work:') ? resumeAdmissionId.slice(5) : '');
  const creatingDraft = useRef<Promise<string> | null>(null);
  const [restored, setRestored] = useState<Record<string, unknown> | null>(null);
  const [draftLoading, setDraftLoading] = useState(!!resumeAdmissionId);
  const [draftFailed, setDraftFailed] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initial = (name: string) => typeof restored?.[name] === 'string' ? restored[name] as string : undefined;
  const program = selectedProgram || batches.find(b => b.id === batchId)?.program || '';
  const restoredFees = Array.isArray(restored?.fees) ? restored.fees.filter((fee): fee is { amount: string; due: string } => !!fee && typeof fee.amount === 'string' && typeof fee.due === 'string') : [];
  const basePaise = programFees.find(p => p.batchId === batchId)?.standardFeePaise;
  const registrationFeePaise = programFees.find(p => p.batchId === batchId)?.registrationFeePaise;
  const installmentTemplate = programFees.find(p => p.batchId === batchId)?.installmentTemplate;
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
    api<{ batchId: string; standardFeePaise: number | null; registrationFeePaise: number | null; installmentTemplate: { due: string; shareBps: number }[] | null; status: 'OPEN' | 'CLOSED' }[]>('students/admission-programs').then(setProgramFees).catch(() => {});
  }, [student]);
  useEffect(() => {
    if (!resumeAdmissionId) return;
    if (resumeAdmissionId.startsWith('work:')) {
      api<{ draft: Record<string, unknown>; discount: { id: string; status: string; discountPaise: number; expiresAt: string } | null }>('admission-work-drafts/' + resumeAdmissionId.slice(5))
        .then(result => {
          setRestored(result.draft); setBatchId(String(result.draft.batchId ?? '')); setExisting(!!result.draft.guardianId);
          setDiscount(result.discount ? (result.discount.discountPaise / 100).toFixed(2) : String(result.draft.discountAmount ?? ''));
          setDiscountReason(String(result.draft.discountReason ?? ''));
          if (result.discount) { setRequestId(result.discount.id); setDiscountApprovalId(result.discount.id); setDiscountStatus(new Date(result.discount.expiresAt).getTime() <= Date.now() ? 'EXPIRED' : result.discount.status); }
        }).catch(error => { setError((error as Error).message); setDraftFailed(true); }).finally(() => setDraftLoading(false));
      return;
    }
    api<{ draft: Record<string, unknown>; discountPaise: number; status: string; expiresAt: string }>('admission-discounts/' + resumeAdmissionId + '/draft')
      .then(result => {
        setRestored(result.draft);
        setBatchId(String(result.draft.batchId ?? ''));
        setExisting(!!result.draft.guardianId);
        setDiscount((result.discountPaise / 100).toFixed(2));
        setDiscountReason(String(result.draft.discountReason ?? ''));
        setDiscountApprovalId(resumeAdmissionId);
        setDiscountStatus(new Date(result.expiresAt).getTime() <= Date.now() ? 'EXPIRED' : result.status);
      }).catch(error => { setError((error as Error).message); setDraftFailed(true); }).finally(() => setDraftLoading(false));
  }, [resumeAdmissionId]);
  useEffect(() => {
    if (!discountApprovalId || discountStatus !== 'PENDING') return;
    let active = true;
    async function poll() {
      try {
        const rows = await api<{ id: string; status: string; discountPaise: number; expiresAt: string }[]>('admission-discounts');
        if (!active) return;
        const row = rows.find(item => item.id === discountApprovalId);
        if (!row) return;
        setDiscountStatus(new Date(row.expiresAt).getTime() <= Date.now() ? 'EXPIRED' : row.status);
        if (row.status === 'APPROVED') setDiscount((row.discountPaise / 100).toFixed(2));
      } catch { /* Manual status check remains available. */ }
    }
    const timer = window.setInterval(poll, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [discountApprovalId, discountStatus]);
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);
  async function saveDraft() {
    if (!student || !formRef.current) return undefined;
    const value: Record<string, unknown> = formPayload(formRef.current);
    if (!workDraftIdRef.current && !requestId && !value.name && !value.mobile && !value.batchId) return undefined;
    const draft = JSON.stringify(value);
    if (workDraftIdRef.current) { await api('admission-work-drafts/' + workDraftIdRef.current, 'PATCH', { draft }); return workDraftIdRef.current; }
    if (requestId) { await api('admission-discounts/' + requestId + '/draft', 'PATCH', { draft }); return undefined; }
    if (!creatingDraft.current) creatingDraft.current = api<{ id: string }>('admission-work-drafts', 'POST', { draft }).then(result => { workDraftIdRef.current = result.id; setWorkDraftId(result.id); onDraftCreated?.(result.id); return result.id; }).finally(() => { creatingDraft.current = null; });
    return creatingDraft.current;
  }
  useEffect(() => {
    registerDraftSave?.(async () => { await saveDraft(); });
    return () => registerDraftSave?.(async () => {});
  }, [requestId, workDraftId, registerDraftSave]);
  function queueDraftSave() {
    if (!student) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void saveDraft().catch(() => toast.error('Admission draft was not saved. Try again.')); }, 500);
  }
  useEffect(() => {
    if (error) window.scrollTo(0, 0);
  }, [error]);
  useEffect(() => {
    if (!draftId || (!resendSeconds.student && !resendSeconds.parent)) return;
    const timer = window.setTimeout(() => setResendSeconds(value => ({ student: Math.max(0, value.student - 1), parent: Math.max(0, value.parent - 1) })), 1000);
    return () => window.clearTimeout(timer);
  }, [draftId, resendSeconds]);
  useEffect(() => {
    if (!draftId || expiresSeconds <= 0) return;
    const timer = window.setTimeout(() => setExpiresSeconds(Math.max(0, expiresSeconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [draftId, expiresSeconds]);
  const finish = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (!registrationResult) void saveDraft().catch(() => toast.error('Admission draft could not be saved.'));
    onClose();
  };
  async function resendCode(recipient: 'student' | 'parent') {
    if (!draftId) return;
    setBusy(true); setError('');
    try {
      const response = await api<{ developmentCode?: string }>('students/verification/resend', 'POST', { id: draftId, recipient });
      if (response.developmentCode) setDevelopmentCode(response.developmentCode);
      setResendSeconds(value => ({ ...value, [recipient]: 60 }));
      toast.success(`Fresh ${recipient} code sent`, { description: `Only the ${recipient}'s code changed.` });
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || missing) return;
    if (e.currentTarget.querySelector('[data-photo-busy]')) {
      setError('Please wait for the photo preview.');
      return;
    }
    const payload: Record<string, unknown> = formPayload(e.currentTarget);
    if (student) {
      delete payload.programChoice;
      if (!discount) { delete payload.discountAmount; delete payload.discountReason; }
      if (discount) {
        payload.discountAmount = discount;
        if (discountApprovalId && discountStatus === 'APPROVED') payload.discountApprovalId = discountApprovalId;
        else if (role === 'STAFF') {
          if (discountStatus !== 'APPROVED' || !discountApprovalId) { setError('Wait for Academy Admin to approve this discount.'); return; }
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
          const savedId = await saveDraft();
          if (savedId) payload.workDraftId = savedId;
          const sent = await api<{ id: string; developmentCode?: string }>('students/verification/send', 'POST', payload);
          setDraftId(sent.id);
          setVerificationPhones({ student: String(payload.mobile ?? '').slice(-4), parent: String(payload.guardianMobile ?? '').slice(-4) });
          setDevelopmentCode(sent.developmentCode);
          setResendSeconds({ student: 60, parent: 60 });
          setExpiresSeconds(300);
          toast.success('Verification codes sent', { description: 'Ask the student and parent for their separate codes.' });
          return;
        }
        const result = await api<{
          enrollment?: string;
          guardianId?: string;
          adminId?: string;
          setupEmailQueued?: boolean;
        }>('academies', 'POST', payload);
        issued.current = result.enrollment
          ? 'Student ' + result.enrollment + ' / Guardian ' + result.guardianId
          : result.adminId
            ? 'Admin ' + result.adminId
            : undefined;
        setSaved(true);
      }
      await onDone();
      toast.success(student ? 'Student registered' : 'Academy created', {
        description: student ? issued.current : issued.current + ' · Admin setup link queued to the registered email (valid 48 hours).',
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
  const content = draftLoading ? <div role="status" className="p-8 text-sm text-slate-600">Loading saved admission…</div> : draftFailed ? <div className="grid gap-4 p-6"><Notice>{error || 'Saved admission could not be loaded.'}</Notice><button type="button" onClick={onClose} className="min-h-10 w-fit rounded-xl border px-4 text-sm font-medium">Back to pending registrations</button></div> : registrationResult ? (
    <section className="mx-auto w-full max-w-3xl p-5 sm:p-8" aria-live="polite">
      <div className="flex items-start gap-4 border-b border-slate-200 pb-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><Check size={24}/></span>
        <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Admission confirmed</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Registration complete</h2><p className="mt-1 text-sm text-slate-600">Student and parent mobiles are verified. Their accounts are ready for password setup.</p></div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-medium text-slate-600">Student roll number</p><p className="mt-2 font-mono text-xl font-semibold tracking-wide text-slate-950">{registrationResult.enrollment}</p><p className="mt-2 text-xs text-emerald-700">Mobile verified</p></div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-medium text-slate-600">Parent ID</p><p className="mt-2 font-mono text-xl font-semibold tracking-wide text-slate-950">{registrationResult.guardianId}</p><p className="mt-2 text-xs text-emerald-700">Mobile verified</p></div>
      </div>
      <div className="mt-4 rounded-xl border border-[color-mix(in_srgb,var(--brand)_18%,white)] bg-[color-mix(in_srgb,var(--brand)_5%,white)] p-4 text-sm text-slate-700"><p className="font-semibold text-slate-900">Next step</p><p className="mt-1">Share each ID privately with its owner. For a new account, choose Create password on the academy sign-in page and verify the registered mobile. Existing parents can sign in with their usual password.</p></div>
      <div className="mt-5 flex flex-wrap gap-2">
        {onViewStudent && <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)]" onClick={() => onViewStudent(registrationResult.id)}>View student profile <ArrowRight size={16}/></button>}
        <button type="button" className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50" onClick={finish}>Done</button>
      </div>
      <p className="mt-4 text-xs text-slate-500">The printable ID card is available in the student profile.</p>
    </section>
  ) : draftId ? (
    <ValidatedForm noValidate className="mx-auto grid w-full max-w-3xl gap-5 p-5 sm:p-7 lg:p-8" onSubmit={async event => {
      event.preventDefault();
      if (busy) return;
      const values = new FormData(event.currentTarget);
      const studentCode = String(values.get('studentCode') ?? '').trim();
      const parentCode = String(values.get('parentCode') ?? '').trim();
      const validStudentShape = verifiedPhones.student || /^\d{6}$/.test(studentCode);
      const validParentShape = verifiedPhones.parent || /^\d{6}$/.test(parentCode);
      if (!validStudentShape || !validParentShape) {
        setError('Enter the six-digit OTP for each mobile that is not verified yet.');
        event.currentTarget.querySelector<HTMLInputElement>(`[data-otp-name="${!validStudentShape ? 'studentCode' : 'parentCode'}"] input:not([type="hidden"])`)?.focus();
        return;
      }
      setBusy(true); setError('');
      try {
        const result = await api<{ id: string; enrollment: string; guardianId: string }>('students/verification/complete','POST',{
          id: draftId, ...(verifiedPhones.student ? {} : { studentCode }), ...(verifiedPhones.parent ? {} : { parentCode }),
        });
        issued.current = 'Student ' + result.enrollment + ' / Parent ' + result.guardianId;
        setSaved(true);
        setRegistrationResult(result);
        void onDone().catch(() => toast.error('Refresh the workspace to see the new student.'));
        toast.success('Student and parent registered', { description: issued.current, duration: 12000 });
      } catch(e) {
        const message = (e as Error).message;
        const partial = message.match(/\{.*"studentVerified".*\}/);
        if (partial) {
          try {
            const state = JSON.parse(partial[0]) as { studentVerified?: boolean; parentVerified?: boolean };
            const studentOk = !!state.studentVerified, parentOk = !!state.parentVerified;
            setVerifiedPhones({ student: studentOk, parent: parentOk });
            const verifiedName = state.studentVerified ? 'Student' : 'Parent';
            toast.success(`${verifiedName} mobile verified`);
            setError(studentOk ? 'Parent OTP is incorrect. Enter the parent code again.' : 'Student OTP is incorrect. Enter the student code again.');
            return;
          } catch { /* fall through to the normal API message */ }
        }
        if (message.includes('Student OTP is incorrect. Parent OTP is valid.')) { setVerifiedPhones(v => ({ ...v, parent: true })); toast.success('Parent mobile verified'); setError('Student OTP is incorrect. Enter the student code again.'); }
        else if (message.includes('Parent OTP is incorrect. Student OTP is valid.')) { setVerifiedPhones(v => ({ ...v, student: true })); toast.success('Student mobile verified'); setError('Parent OTP is incorrect. Enter the parent code again.'); }
        else setError(message);
      }
      finally { setBusy(false); }
    }}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_12%,white)] text-[var(--brand)]"><Smartphone size={20} /></span>
          <div><h2 className="text-xl font-semibold tracking-tight">Verify both mobiles</h2><p className="mt-1 text-sm text-slate-600">Enter each person's separate 6-digit code to finish admission.</p></div>
        </div>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700" role="status"><Clock3 size={14} />{expiresSeconds > 0 ? `Expires in ${Math.floor(expiresSeconds / 60)}:${String(expiresSeconds % 60).padStart(2, '0')}` : 'Codes expired'}</p>
      </div>
      {developmentCode && <Notice warning>Local development code for both numbers: {developmentCode}</Notice>}
      {error && <Notice>{error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"><div><p className="text-sm font-semibold">Student mobile</p><p className="mt-0.5 text-xs text-slate-600">Code sent to number ending <strong className="font-mono text-slate-900">{verificationPhones?.student || '••••'}</strong></p></div>{verifiedPhones.student ? <p className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800"><Check size={16} />Student mobile verified</p> : <><OtpBoxes name="studentCode" label="Student's 6-digit OTP" /><button type="button" disabled={busy || resendSeconds.student > 0 || expiresSeconds <= 0} className="inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--brand)] hover:bg-[color-mix(in_srgb,var(--brand)_8%,white)] disabled:text-slate-400" onClick={() => void resendCode('student')}><RefreshCw size={15} />{resendSeconds.student > 0 ? `Resend student code in ${resendSeconds.student}s` : 'Resend student code'}</button></>}</div>
        <div className="grid content-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"><div><p className="text-sm font-semibold">Parent mobile</p><p className="mt-0.5 text-xs text-slate-600">Code sent to number ending <strong className="font-mono text-slate-900">{verificationPhones?.parent || '••••'}</strong></p></div>{verifiedPhones.parent ? <p className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800"><Check size={16} />Parent mobile verified</p> : <><OtpBoxes name="parentCode" label="Parent's 6-digit OTP" /><button type="button" disabled={busy || resendSeconds.parent > 0 || expiresSeconds <= 0} className="inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--brand)] hover:bg-[color-mix(in_srgb,var(--brand)_8%,white)] disabled:text-slate-400" onClick={() => void resendCode('parent')}><RefreshCw size={15} />{resendSeconds.parent > 0 ? `Resend parent code in ${resendSeconds.parent}s` : 'Resend parent code'}</button></>}</div>
      </div>
      <p className="text-xs text-slate-500">Up to 5 verification attempts are allowed. Check the last 4 digits before entering each code.</p>
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-5">
        <button disabled={busy || expiresSeconds <= 0} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 font-semibold text-[var(--ink)] disabled:opacity-50">Verify and register <ArrowRight size={16} /></button>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm" onClick={() => { setDraftId(undefined); setVerificationPhones(undefined); toast.message('Start registration again', { description: 'You will need to re-enter the details and request fresh codes.' }); }}><RotateCcw size={15} />Start over</button>
      </div>
    </ValidatedForm>
  ) : (
    <ValidatedForm formRef={formRef} noValidate onSubmit={submit} onInput={queueDraftSave} onChange={queueDraftSave} className="flex flex-col">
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
                  <Field name="legalName" label="Legal registered name" />
                  <Field name="ownerName" label="Owner name" />
                  <Field name="email" label="Academy contact email" type="email" />
                  <Field name="phone" label="Academy contact mobile" type="tel" />
                </div>
                <div className="grid min-w-0 gap-4">
                  <h3 className="border-b pb-3 text-sm font-semibold">Address and tax details</h3>
                  <Field name="address" label="Registered address" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field name="city" label="City" />
                    <Field name="state" label="State" />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field name="pincode" label="6-digit pincode" />
                    <Field name="pan" label="Business PAN" />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field name="gstin" label="GSTIN (if registered)" required={false} />
                    <Field name="aadhaarLast4" label="Owner ID last 4 digits" />
                  </div>
                  <p className="text-xs text-slate-600">Only the last four owner ID digits are stored. PAN and GSTIN are encrypted.</p>
                </div>
                <div className="grid min-w-0 gap-4 lg:col-span-2">
                  <h3 className="border-b pb-3 text-sm font-semibold">Administrator account</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                  <Field name="adminName" label="Administrator name" />
                  <Field name="adminEmail" label="Administrator email" type="email" />
                  <Field name="adminMobile" label="Administrator registered mobile" type="tel" />
                  </div>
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

                  <Portrait initial={initial('photo')} onValueChange={queueDraftSave} />
                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    Student roll number: <strong>{nextRoll ?? 'Loading...'}</strong>
                    <span className="mt-1 block text-xs text-slate-500">Reserved on registration; another admission may change this preview.</span>
                  </p>
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                      <Field name="name" label="Student name" defaultValue={initial('name') ?? lead?.name} />

                    <SelectField
                      label="Program"
                      name="programChoice"
                      defaultValue={program}
                      onValueChange={value => { setSelectedProgram(value); setBatchId(''); setDiscount(''); setDiscountApprovalId(''); setDiscountStatus(''); }}
                      required
                      placeholder="Choose a program first"
                      options={[...new Set(batches.map(b => b.program))].sort().map(value => ({ value, label: value }))}
                    />
                    <SelectField
                      key={program}
                      label="Batch"
                      name="batchId"
                      defaultValue={initial('batchId')}
                      onValueChange={value => { setBatchId(value); setDiscount(''); setDiscountPercent(''); setPercentError(''); setDiscountApprovalId(''); setDiscountStatus(''); setRequestId(''); }}
                      required
                      placeholder="Select a batch"
                      options={batches.filter(b => b.program === program).map((b) => ({
                        value: b.id,
                        label: b.name + ' \u00b7 ' + b.program + (programFees.find(p => p.batchId === b.id)?.status === 'CLOSED' ? ' · Closed' : ''),
                      }))}
                    />

                    <Field
                      name="mobile"
                      defaultValue={initial('mobile') ?? lead?.mobile}
                      onChange={() => { if (requestId) { setRequestId(''); setDiscountApprovalId(''); setDiscountStatus(''); toast.info('Student mobile changed. Request discount again.'); } }}
                      label="Student mobile"
                      type="tel"
                      placeholder="10-digit mobile number"
                    />
                    <Field
                      name="birthDate"
                      type="date"
                      defaultValue={initial('birthDate') ?? lead?.birthDate ?? undefined}
                      label="Date of birth (optional)"
                      required={false}
                    />
                    <Field name="address" label="Address (optional)" defaultValue={initial('address') ?? lead?.address ?? undefined} required={false} />
                    <Field name="currentClass" label="Current class (optional)" defaultValue={initial('currentClass') ?? lead?.currentClass ?? undefined} required={false} />
                    <Field name="schoolName" label="School / college (optional)" defaultValue={initial('schoolName') ?? lead?.schoolName ?? undefined} required={false} />
                    <Field name="targetExam" label="Target exam (optional)" defaultValue={initial('targetExam') ?? lead?.targetExam ?? undefined} required={false} />
                    <Field name="targetYear" type="number" label="Target exam year (optional)" defaultValue={initial('targetYear') ?? (lead?.targetYear ? String(lead.targetYear) : undefined)} required={false} />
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
                    <Field name="guardianName" label="Guardian name" defaultValue={initial('guardianName') ?? lead?.guardianName ?? undefined} />
                    <Field
                      name="guardianMobile"
                      defaultValue={initial('guardianMobile') ?? lead?.guardianMobile ?? undefined}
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
                  {registrationFeePaise != null && basePaise != null && <div className="rounded-xl border border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_7%,white)] p-3 text-sm">
                    <strong className="block">Suggested admission payment: ₹{(Math.min(registrationFeePaise, Math.max(0, basePaise - discountPaise)) / 100).toFixed(2)}</strong>
                    <span className="text-slate-600">Included in the program fee. After admission, Academy Admin records the received payment and the remaining balance updates automatically. No payment is marked received on this form.</span>
                  </div>}
                  {basePaise != null && canDiscount && <div className="grid gap-3 rounded-xl border border-slate-200 p-4">
                    <p className="text-sm font-semibold">Program discount</p>
                    <p className="text-xs text-slate-600">Program fee: ₹{(basePaise / 100).toFixed(2)}. Leave discount blank when none applies.</p>
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                      <Field name="discountAmount" label="Discount amount (₹, optional)" required={false} value={discount} onChange={e => { setDiscount(e.target.value); setDiscountPercent(''); setPercentError(''); setDiscountApprovalId(''); setDiscountStatus(''); }} />
                      <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-800">Discount percent (optional)
                        <input type="text" inputMode="decimal" autoComplete="off" value={discountPercent} onChange={e => { setDiscountPercent(e.target.value); setPercentError(''); }} placeholder="For example 10" aria-describedby="discount-percent-help" className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]" />
                      </label>
                      <button type="button" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold hover:bg-slate-50" onClick={() => {
                        const match = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(discountPercent.trim());
                        if (!match || basePaise == null) { setPercentError('Enter a percent from 0.01 to 99.99 with at most two decimals.'); return; }
                        const basisPoints = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
                        if (basisPoints < 1 || basisPoints >= 10000) { setPercentError('Discount must be above 0% and below 100%.'); return; }
                        const paise = Math.round(basePaise * basisPoints / 10000);
                        if (paise < 1 || paise >= basePaise) { setPercentError('This percent must leave a positive net fee.'); return; }
                        setDiscount((paise / 100).toFixed(2)); setDiscountApprovalId(''); setDiscountStatus(''); setPercentError('');
                      }}><Percent size={15} /> Apply</button>
                    </div>
                    <p id="discount-percent-help" className="text-xs text-slate-500">Apply percent to calculate the rupee discount. The saved admission uses the exact rupee amount shown above.</p>
                    {percentError && <p role="alert" className="text-xs font-medium text-red-700">{percentError}</p>}
                    <Field name="discountReason" label="Reason for discount" required={false} value={discountReason} onChange={e => setDiscountReason(e.target.value)} />
                    {role === 'STAFF' && discount && <div className="flex flex-wrap items-center gap-2">
                      <button type="button" className="min-h-10 rounded-xl border px-3 text-sm font-medium" onClick={async () => {
                        try {
                          const form = formRef.current;
                          const mobile = (form?.elements.namedItem('mobile') as HTMLInputElement | null)?.value ?? '';
                          const draft = form ? JSON.stringify(formPayload(form)) : '{}';
                          const savedId = await saveDraft();
                          const result = await api<{ id: string }>('admission-discounts', 'POST', { batchId, studentMobile: mobile, amount: discount, reason: discountReason, draft, ...(savedId ? { workDraftId: savedId } : {}) });
                          setRequestId(result.id); setDiscountApprovalId(result.id); setDiscountStatus('PENDING'); toast.success('Discount approval requested and admission saved');
                        } catch (e) { setError((e as Error).message); }
                      }}>Request Admin approval</button>
                      {discountApprovalId && <button type="button" className="min-h-10 rounded-xl border px-3 text-sm font-medium" onClick={async () => {
                        try { const rows = await api<{ id: string; status: string; discountPaise: number; expiresAt: string }[]>('admission-discounts'); const row = rows.find(r => r.id === discountApprovalId); setDiscountStatus(row ? new Date(row.expiresAt).getTime() <= Date.now() ? 'EXPIRED' : row.status : 'Unavailable'); if (row?.status === 'APPROVED') setDiscount((row.discountPaise / 100).toFixed(2)); }
                        catch (e) { setError((e as Error).message); }
                      }}>Check approval</button>}
                      {discountStatus && <span role="status" className="text-sm font-semibold">{discountStatus}</span>}
                    </div>}
                  </div>}
                  <Fees key={batchId} admission required basePaise={basePaise} discountPaise={discountPaise} template={installmentTemplate} initialFee={initial('totalFee')} initialFees={restoredFees} />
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
    <div className={`mx-auto rounded-[20px] border border-black/5 bg-white shadow-sm motion-safe:animate-reveal ${draftId || registrationResult ? 'max-w-3xl' : 'max-w-6xl'}`}>
      {content}
    </div>
  );
}
