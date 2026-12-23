'use client';
import { useState, useEffect } from 'react';
import { Plus, CalendarDays, BookOpen, Layers, GraduationCap, Pencil, ArrowLeft, Save, LockKeyhole, LockKeyholeOpen } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Notice, Input, Hint, ValidatedForm } from '../shared/feedback';
import { Checkbox } from '../shared/checkbox';
import { SetupForm, type Kind, type Setup } from './setup-dialog';
import { BatchPlan } from './batch-plan';
import { Progress, SyllabusTracker, type SyllabusTarget } from './syllabus';
import { today, shift } from '../timetable/calendar';
import { InstallmentTemplateForm } from './installment-template-form';
import { ProgramDetailsForm } from './program-details-form';
import { Modal } from '../students/modal';

const button =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold transition hover:bg-slate-50';
const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
function Catalogue({
  title,
  icon: Icon,
  items,
  add,
  label,
  edit,
  editTemplate,
  editDetails,
  changeStatus,
}: {
  title: string;
  icon: typeof Plus;
  items: { id: string; name: string; detail?: string }[];
  add: () => void;
  label: string;
  edit?: (id: string) => void;
  editTemplate?: (id: string) => void;
  editDetails?: (id: string) => void;
  changeStatus?: (id: string) => void;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-semibold">
        <Icon size={18} className="text-[var(--brand)]" />
        {title}
        <span className="ml-auto text-sm text-slate-500">{items.length}</span>
      </h2>
      <ul className="my-3 max-h-52 divide-y overflow-y-auto text-sm">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 font-medium">
            <span className="min-w-0 break-words">{i.name}
              {i.detail && <span className="mt-1 block text-xs font-normal text-slate-500">{i.detail}</span>}
            </span>
            {(edit || editTemplate || editDetails || changeStatus) && <span className="flex flex-wrap gap-2">{editDetails && <button type="button" onClick={() => editDetails(i.id)} className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 text-xs font-semibold hover:bg-slate-50"><Pencil size={14} /> Details</button>}{edit && <button type="button" onClick={() => edit(i.id)} className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 text-xs font-semibold hover:bg-slate-50"><Pencil size={14} /> Set fee</button>}{editTemplate && <button type="button" onClick={() => editTemplate(i.id)} className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 text-xs font-semibold hover:bg-slate-50"><CalendarDays size={14} /> Installments</button>}{changeStatus && <button type="button" onClick={() => changeStatus(i.id)} className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 text-xs font-semibold hover:bg-slate-50"><LockKeyhole size={14} /> Access</button>}</span>}
          </li>
        ))}
        {!items.length && <li className="py-4 text-slate-500">No {title.toLowerCase()} yet.</li>}
      </ul>
      <button onClick={add} className={button + ' w-full'}>
        <Plus size={16} />
        {label}
      </button>
    </section>
  );
}
export default function AcademicSetup({
  revision,
  refresh,
  newBatch,
  scheduleClass,
  initialBatch,
}: {
  revision: unknown;
  refresh: () => Promise<void>;
  newBatch: () => void;
  scheduleClass: (assignmentId: string, date: string) => void;
  initialBatch?: string;
}) {
  const [data, setData] = useState<Setup>();
  const [kind, setKind] = useState<Kind>();
  const [plan, setPlan] = useState<{ yearId?: string; batchId?: string } | undefined>(() =>
    initialBatch ? { batchId: initialBatch } : undefined,
  );
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const [syllabusTarget, setSyllabusTarget] = useState<SyllabusTarget>();
  const [feeProgram, setFeeProgram] = useState<Setup['programs'][number]>();
  const [templateProgram, setTemplateProgram] = useState<Setup['programs'][number]>();
  const [detailsProgram, setDetailsProgram] = useState<Setup['programs'][number]>();
  const [statusProgram, setStatusProgram] = useState<Setup['programs'][number]>();
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [feeBusy, setFeeBusy] = useState(false);
  const [feeError, setFeeError] = useState('');
  useEffect(() => {
    let active = true;
    setError('');
    api<Setup>('academics')
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [revision, retry]);
  if (error)
    return (
      <Notice>
        {error}{' '}
        <button className="underline" onClick={() => setRetry((v) => v + 1)}>
          Try again
        </button>
      </Notice>
    );
  if (!data)
    return (
      <div role="status" className="rounded-2xl bg-white p-8 text-sm motion-safe:animate-pulse">
        Loading academic setup…
      </div>
    );
  if (templateProgram) return <InstallmentTemplateForm program={templateProgram} back={() => setTemplateProgram(undefined)} saved={async () => { const updated = await api<Setup>('academics'); setData(updated); setTemplateProgram(undefined); }} />;
  if (detailsProgram) return <ProgramDetailsForm program={detailsProgram} instituteType={data.instituteType} back={() => setDetailsProgram(undefined)} saved={async () => { const updated = await api<Setup>('academics'); setData(updated); setDetailsProgram(undefined); }} />;
  if (feeProgram) return <div className="mx-auto max-w-3xl space-y-4 motion-safe:animate-reveal">
    <button type="button" onClick={() => setFeeProgram(undefined)} className={button}><ArrowLeft size={16} /> Academic setup</button>
    <ValidatedForm onSubmit={async e => {
      e.preventDefault();
      if (feeBusy) return;
      setFeeBusy(true); setFeeError('');
      try {
        const form = new FormData(e.currentTarget);
        const amount = String(form.get('standardFee') ?? '');
        const registrationAmount = String(form.get('registrationFee') ?? '').trim() || null;
        await api('academics/programs/' + encodeURIComponent(feeProgram.id) + '/fee', 'PATCH', { amount, registrationAmount });
        const updated = await api<Setup>('academics');
        setData(updated); setFeeProgram(undefined);
        toast.success('Program fee saved', { description: 'New admissions will use the current standard fee.' });
      } catch (error) { setFeeError((error as Error).message); }
      finally { setFeeBusy(false); }
    }} className="overflow-hidden rounded-3xl border bg-white shadow-sm">
      <header className="border-b p-5 sm:p-6"><h1 className="font-display text-xl font-bold">Program standard fee</h1><p className="mt-1 text-sm text-slate-600">{feeProgram.name} · Changes apply to future admissions. Existing student schedules remain unchanged.</p></header>
      <div className="grid gap-3 p-5 sm:p-6"><label className="grid gap-2 text-sm font-medium">Standard fee (₹)
        <Input name="standardFee" required inputMode="decimal" defaultValue={feeProgram.standardFeePaise == null ? '' : (feeProgram.standardFeePaise / 100).toFixed(2)} className="h-11 rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]" placeholder="0.00" /><Hint name="standardFee" /></label>
        <label className="grid gap-2 text-sm font-medium">Suggested payment at admission (₹, optional)
          <Input name="registrationFee" inputMode="decimal" defaultValue={feeProgram.registrationFeePaise == null ? '' : (feeProgram.registrationFeePaise / 100).toFixed(2)} className="h-11 rounded-xl border border-slate-300 bg-white px-3 outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]" placeholder="Leave blank if none" /><Hint name="registrationFee" /></label>
        <p className="text-xs text-slate-600">This is part of the program fee, not an extra charge. The balance decreases only after Academy Admin records the actual payment against an installment.</p>
        {feeError && <Notice>{feeError}</Notice>}
      </div>
      <footer className="flex justify-end gap-2 border-t bg-slate-50 p-4"><button type="button" onClick={() => setFeeProgram(undefined)} className={button}>Cancel</button><button disabled={feeBusy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"><Save size={16} /> {feeBusy ? 'Saving…' : 'Save standard fee'}</button></footer>
    </ValidatedForm>
  </div>;
  const { years, programs, subjects, batches, assignments } = data;
  const names = new Map(subjects.map((s) => [s.id, s.name]));
  const groups = new Map<string, string[]>();
  for (const row of assignments) {
    const key = row.yearId + '/' + row.batchId;
    const list = groups.get(key) ?? [];
    list.push(row.subjectId);
    groups.set(key, list);
  }
  const ready = years.length && batches.length && subjects.length;
  const assignedTeachers = data.teaching ?? [];
  const scheduled = new Set(
    (data.lessons ?? [])
      .filter((l) => {
        const next =
          l.firstDate > today()
            ? l.firstDate
            : shift(today(), (l.weekday - new Date(today()).getUTCDay() + 7) % 7);
        return next <= l.lastDate && (!l.stoppedOn || next < l.stoppedOn);
      })
      .map((l) => l.assignmentId),
  );
  const rows = batches
    .flatMap((batch) => {
      const configured = years.filter((y) => groups.has(y.id + '/' + batch.id));
      return (configured.length ? configured : [undefined]).map((year) => ({
        batch,
        year,
        subjects: year ? (groups.get(year.id + '/' + batch.id) ?? []) : [],
        term:
          year &&
          ((data.terms ?? []).find((t) => t.yearId === year.id && t.batchId === batch.id) ?? year),
      }));
    })
    .map((r) => {
      const teachers = assignedTeachers.filter(
        (t) => t.yearId === r.year?.id && t.batchId === r.batch.id,
      );
      const missing = r.subjects.filter((id) => !teachers.some((t) => t.subjectId === id)).length;
      const unscheduled = r.subjects.filter(
        (id) =>
          teachers.some((t) => t.subjectId === id) &&
          !teachers.some((t) => t.subjectId === id && scheduled.has(t.id)),
      ).length;
      return {
        ...r,
        teachers,
        missing,
        unscheduled,
        incomplete:
          (!r.term || r.term.endsOn.slice(0, 10) >= today()) &&
          (!r.subjects.length || missing > 0 || unscheduled > 0),
      };
    })
    .filter(
      (r) =>
        (!onlyIncomplete || r.incomplete) &&
        [
          r.batch.name,
          r.batch.program,
          r.year?.name,
          ...r.subjects.map((id) => names.get(id)),
          ...(data.teaching ?? [])
            .filter((t) => t.yearId === r.year?.id && t.batchId === r.batch.id)
            .map((t) => t.teacher),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
  if (syllabusTarget)
    return (
      <SyllabusTracker
        target={syllabusTarget}
        admin
        back={() => {
          setSyllabusTarget(undefined);
          setRetry((v) => v + 1);
        }}
      />
    );
  if (plan)
    return (
      <BatchPlan
        data={data}
        initial={plan}
        close={() => setPlan(undefined)}
        saved={() => {
          setPlan(undefined);
          setRetry((v) => v + 1);
        }}
      />
    );
  if (kind)
    return (
      <SetupForm
        kind={kind}
        data={data}
        close={() => setKind(undefined)}
        saved={() => {
          setKind(undefined);
          setRetry((v) => v + 1);
          if (kind === 'program')
            void refresh().catch(() =>
              toast.warning('Program saved. Refresh before creating a batch.'),
            );
        }}
      />
    );
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <div className="order-2 grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <Catalogue
          title="Academic years"
          icon={CalendarDays}
          items={years.map((y) => ({
            ...y,
            detail: formatDate(y.startsOn) + ' – ' + formatDate(y.endsOn),
          }))}
          label="Add academic year"
          add={() => setKind('year')}
        />
        <Catalogue
          title="Programs"
          icon={Layers}
          items={programs.map((p) => ({
            ...p,
            detail: `${p.status === 'CLOSED' ? 'Closed to new admissions' : 'Open for admissions'} · ${p._count.batches} ${p._count.batches === 1 ? 'batch' : 'batches'} · ${p.standardFeePaise == null ? 'Fee not set' : '₹' + (p.standardFeePaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          }))}
          label="Add program"
          add={() => setKind('program')}
          edit={id => setFeeProgram(programs.find(p => p.id === id))}
          editTemplate={id => setTemplateProgram(programs.find(p => p.id === id))}
          editDetails={id => setDetailsProgram(programs.find(p => p.id === id))}
          changeStatus={id => { setStatusError(''); setStatusProgram(programs.find(p => p.id === id)); }}
        />
        <Catalogue
          title="Subjects"
          icon={BookOpen}
          items={subjects}
          label="Add subject"
          add={() => setKind('subject')}
        />
      </div>
      <section className="order-1 min-w-0 rounded-2xl border border-black/5 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto flex items-center gap-2 font-semibold">
            <GraduationCap size={20} />
            Batch teaching plans
          </h2>
          <button className={button} onClick={newBatch}>
            <Plus size={16} />
            New batch
          </button>
          <button
            className="min-h-11 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"
            disabled={!ready}
            onClick={() => setPlan({})}
          >
            Configure batch
          </button>
        </div>
        {!ready && (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            To assign a subject, add{' '}
            {[
              !years.length && 'an academic year',
              !batches.length && 'a batch',
              !subjects.length && 'a subject',
            ]
              .filter(Boolean)
              .join(' and ')}
            .
          </p>
        )}
        {batches.length > 0 && (
          <>
            <Input
              aria-label="Filter batch subjects"
              placeholder="Search batch, subject or teacher"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="my-4 h-11 w-full rounded-xl border px-3 text-sm outline-none focus:ring-2 focus:ring-[var(--brand)] sm:max-w-sm"
            />
            <Checkbox name="onlyIncomplete" label="Show incomplete plans only" checked={onlyIncomplete} onChange={setOnlyIncomplete} />
            <div className="grid gap-3">
              {rows.map((r) => (
                <article
                  key={r.batch.id + '/' + (r.year?.id ?? '')}
                  className="min-w-0 rounded-xl border p-4 text-sm"
                >
                  <header className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 break-words">
                      <h3 className="font-semibold">{r.batch.name}</h3>
                      <p className="mt-1 text-xs text-slate-600">
                        {r.batch.program}
                        {r.year && ' · ' + r.year.name}
                      </p>
                      {r.term && (
                        <p className="mt-1 text-xs text-slate-600">
                          {formatDate(r.term.startsOn)} – {formatDate(r.term.endsOn)}
                          {!data.terms?.some(
                            (t) => t.yearId === r.year?.id && t.batchId === r.batch.id,
                          ) && ' · academic year dates'}
                        </p>
                      )}
                    </div>
                    <button
                      className={button}
                      onClick={() => setPlan({ batchId: r.batch.id, yearId: r.year?.id })}
                    >
                      <Pencil size={15} /> {r.year ? 'Edit plan' : 'Set up batch'}
                    </button>
                  </header>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {r.batch.activeStudents !== undefined && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
                        {r.batch.activeStudents} active students
                      </span>
                    )}
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
                      {r.subjects.length} subjects
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
                      {new Set(r.teachers.map((t) => t.memberId)).size} teachers
                    </span>
                    {r.term && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
                        {r.term.endsOn.slice(0, 10) < today()
                          ? 'Ended'
                          : r.term.startsOn.slice(0, 10) > today()
                            ? 'Upcoming'
                            : 'Active'}
                      </span>
                    )}
                    {r.term && r.term.endsOn.slice(0, 10) >= today() && (
                      <span
                        className={
                          'rounded-lg px-2.5 py-1.5 font-medium ' +
                          (r.incomplete
                            ? 'bg-amber-50 text-amber-900'
                            : 'bg-emerald-50 text-emerald-800')
                        }
                      >
                        {r.incomplete
                          ? [
                              r.missing ? `${r.missing} missing teachers` : '',
                              r.unscheduled ? `${r.unscheduled} unscheduled subjects` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          : 'Schedule configured'}
                      </span>
                    )}
                  </div>
                  {r.subjects.length ? (
                    <div className="mt-3 divide-y rounded-lg border">
                      <div className="grid grid-cols-[1fr_1fr] gap-2 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                        <span>{r.subjects.length} subjects</span>
                        <span>Teaching faculty / timetable</span>
                      </div>
                      {r.subjects.map((id) => {
                        const teachers = (data.teaching ?? []).filter(
                          (t) =>
                            t.yearId === r.year?.id &&
                            t.batchId === r.batch.id &&
                            t.subjectId === id,
                        );
                        return (
                          <div
                            key={id}
                            className="grid min-w-0 gap-2 px-3 py-3 sm:grid-cols-[1fr_2fr]"
                          >
                            <div className="min-w-0 space-y-2">
                              <strong className="break-words">{names.get(id)}</strong>
                              {r.year && (
                                <>
                                  <Progress
                                    total={
                                      data.syllabus?.find(
                                        (s) =>
                                          s.yearId === r.year?.id &&
                                          s.batchId === r.batch.id &&
                                          s.subjectId === id,
                                      )?.total ?? 0
                                    }
                                    completed={
                                      data.syllabus?.find(
                                        (s) =>
                                          s.yearId === r.year?.id &&
                                          s.batchId === r.batch.id &&
                                          s.subjectId === id,
                                      )?.completed ?? 0
                                    }
                                  />
                                  <button
                                    className={button}
                                    onClick={() =>
                                      setSyllabusTarget({
                                        yearId: r.year!.id,
                                        batchId: r.batch.id,
                                        subjectId: id,
                                      })
                                    }
                                  >
                                    <BookOpen size={14} /> Syllabus
                                  </button>
                                </>
                              )}
                            </div>
                            <div className="grid min-w-0 gap-2">
                              {teachers.length ? (
                                teachers.map((t) => (
                                  <div
                                    key={t.id}
                                    className="flex min-w-0 flex-wrap items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0 break-words">
                                      <span>{t.teacher}</span>
                                      {(data.lessons ?? [])
                                        .filter((l) => l.assignmentId === t.id)
                                        .map((l) => (
                                          <p key={l.id} className="mt-1 text-xs text-slate-600">
                                            {
                                              ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][
                                                l.weekday
                                              ]
                                            }{' '}
                                            · {l.startTime}–{l.endTime} IST · from{' '}
                                            {formatDate(l.firstDate)}
                                          </p>
                                        ))}
                                    </div>
                                    {r.term &&
                                      r.term.endsOn.slice(0, 10) >=
                                        new Date(Date.now() + 330 * 60000)
                                          .toISOString()
                                          .slice(0, 10) && (
                                        <button
                                          className={button}
                                          onClick={() =>
                                            scheduleClass(t.id, r.term!.startsOn.slice(0, 10))
                                          }
                                        >
                                          <CalendarDays size={15} /> Schedule class
                                        </button>
                                      )}
                                  </div>
                                ))
                              ) : (
                                <span className="text-amber-800">Teacher not assigned</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg bg-slate-50 p-3 text-slate-600">
                      Choose an academic year, subjects and teachers to set up this batch.
                    </p>
                  )}
                </article>
              ))}
            </div>
            {!rows.length && <p className="text-sm text-slate-500">No matching assignments.</p>}
          </>
        )}
      </section>
      {statusProgram && <Modal title={(statusProgram.status === 'OPEN' ? 'Close' : 'Reopen') + ' program?'} busy={statusBusy} close={() => setStatusProgram(undefined)} button={<><LockKeyholeOpen size={16} /> {statusProgram.status === 'OPEN' ? 'Close program' : 'Reopen program'}</>} submit={async e => {
        e.preventDefault(); if (statusBusy) return;
        setStatusBusy(true); setStatusError('');
        try {
          const status = statusProgram.status === 'OPEN' ? 'CLOSED' : 'OPEN';
          await api('academics/programs/' + encodeURIComponent(statusProgram.id) + '/status', 'PATCH', { status });
          setData(await api<Setup>('academics')); setStatusProgram(undefined);
          toast.success(status === 'CLOSED' ? 'Program closed to new admissions' : 'Program reopened');
        } catch (cause) { setStatusError((cause as Error).message); }
        finally { setStatusBusy(false); }
      }}><p className="text-sm text-slate-700">{statusProgram.name}</p><p className="text-sm text-slate-600">{statusProgram.status === 'OPEN' ? 'New admissions to batches in this program will stop. Existing students, installments and history remain available.' : 'New admissions to this program will be allowed again.'}</p>{statusError && <Notice>{statusError}</Notice>}</Modal>}
    </div>
  );
}
