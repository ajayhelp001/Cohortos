'use client';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Input, Hint, Notice, ValidatedForm } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import type { Setup } from './setup-dialog';

type Program = Setup['programs'][number];
const input = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]';
const button = 'inline-flex min-h-10 items-center gap-2 rounded-xl border bg-white px-3 text-sm font-semibold hover:bg-slate-50';
const date = (value: string | null) => value?.slice(0, 10) ?? '';
export function ProgramDetailsForm({ program, instituteType, back, saved }: { program: Program; instituteType?: Setup['instituteType']; back: () => void; saved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const exams = ([{ value: 'JEE', label: 'JEE' }, { value: 'NEET', label: 'NEET' }, { value: 'JEE_NEET', label: 'JEE + NEET' }])
    .filter(option => !instituteType || instituteType === 'JEE_NEET' || option.value === instituteType);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim() || null;
    const details = { yearLabel: value('yearLabel'), examType: value('examType'), level: value('level'), startsOn: value('startsOn'), endsOn: value('endsOn') };
    if (!!details.startsOn !== !!details.endsOn || (details.startsOn && details.endsOn && details.startsOn >= details.endsOn)) {
      setError('Choose both dates, with the end after the start.'); return;
    }
    setBusy(true); setError('');
    try {
      await api('academics/programs/' + encodeURIComponent(program.id) + '/details', 'PATCH', details);
      toast.success('Program details saved'); saved();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-3xl space-y-4 motion-safe:animate-reveal">
    <button type="button" className={button} onClick={back}><ArrowLeft size={16} /> Academic setup</button>
    <ValidatedForm onSubmit={submit} className="overflow-hidden rounded-3xl border bg-white shadow-sm">
      <header className="border-b p-5 sm:p-6"><h1 className="font-display text-xl font-bold">Program details</h1><p className="mt-1 text-sm text-slate-600">{program.name} · These details describe the program. Existing admissions and fees stay unchanged.</p></header>
      <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <label className="grid gap-1.5 text-sm font-medium">Program year<Input name="yearLabel" defaultValue={program.yearLabel ?? ''} className={input} placeholder="2027 or 2026–27" maxLength={20} /><Hint name="yearLabel" /></label>
        <SelectField name="examType" label="Exam type" defaultValue={program.examType ?? ''} placeholder="Choose exam type" options={exams} />
        <SelectField name="level" label="Class or level" defaultValue={program.level ?? ''} placeholder="Choose level" options={[{ value: '11TH', label: '11th' }, { value: '12TH', label: '12th' }, { value: 'DROPPER', label: 'Dropper' }]} />
        <div className="hidden sm:block" />
        <label className="grid gap-1.5 text-sm font-medium">Start date<Input name="startsOn" type="date" defaultValue={date(program.startsOn)} className={input} /><Hint name="startsOn" /></label>
        <label className="grid gap-1.5 text-sm font-medium">End date<Input name="endsOn" type="date" defaultValue={date(program.endsOn)} className={input} /><Hint name="endsOn" /></label>
        <p className="text-xs text-slate-600 sm:col-span-2">Program dates are saved for future access rules. Current timetable continues to use its academic-year and batch dates.</p>
        {error && <div className="sm:col-span-2"><Notice>{error}</Notice></div>}
      </div>
      <footer className="flex justify-end gap-2 border-t bg-slate-50 p-4"><button type="button" className={button} disabled={busy} onClick={back}>Cancel</button><button disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"><Save size={16} /> {busy ? 'Saving…' : 'Save details'}</button></footer>
    </ValidatedForm>
  </div>;
}
