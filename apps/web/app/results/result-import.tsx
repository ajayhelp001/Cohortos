'use client';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Check, FileUp, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Field } from '../shared/field';
import { Notice, ValidatedForm } from '../shared/feedback';
import { api } from '../shared/request';

type Row = { row: number; code: string; score: number | null; maximum: number | null; error: string };
export function ResultImport({ refresh, back }: { refresh: () => Promise<void>; back: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ exam: string; csv: string; rows: Row[] }>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (preview?.rows.some(row => row.error)) { setError('Fix marked rows and upload the file again.'); return; }
    setBusy(true); setError('');
    try {
      if (preview) {
        const result = await api<{ count: number }>('results/import', 'POST', { exam: preview.exam, csv: preview.csv, confirmed: true });
        toast.success(`${result.count} results published`);
        await refresh(); back();
      } else {
        const form = new FormData(event.currentTarget);
        const file = form.get('resultsFile');
        if (!(file instanceof File) || !file.size || file.size > 65000) throw Error('Choose a CSV file up to 65 KB.');
        const exam = String(form.get('exam') ?? '').trim(), csv = await file.text();
        const result = await api<{ rows: Row[] }>('results/import', 'POST', { exam, csv, confirmed: false });
        setPreview({ exam, csv, rows: result.rows });
      }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const invalid = preview?.rows.filter(row => row.error).length ?? 0;
  return <div className="mx-auto max-w-6xl space-y-4 motion-safe:animate-reveal">
    <button type="button" onClick={back} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium hover:bg-slate-50"><ArrowLeft size={16}/>All results</button>
    <ValidatedForm noValidate onSubmit={submit} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-5 sm:p-6"><span className="grid size-11 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,white)] text-[var(--brand)]"><FileUp size={20}/></span><div><h2 className="text-xl font-semibold">{preview ? 'Review results' : 'Import exam results'}</h2><p className="mt-1 text-sm text-slate-600">{preview ? 'Check every row before publishing to families.' : 'Upload marks for an externally conducted exam.'}</p></div></div>
      <div className="grid gap-5 p-5 sm:p-6">
        {preview ? <><div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm"><strong>{preview.exam}</strong><span>{preview.rows.length} rows</span><span className={invalid ? 'text-rose-700' : 'text-emerald-700'}>{invalid ? `${invalid} rows need correction` : 'Ready to publish'}</span></div><div className="max-h-[min(55vh,30rem)] overflow-auto rounded-xl border border-slate-200"><table className="w-full min-w-[28rem] text-left text-sm"><thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600"><tr><th className="p-3">CSV row</th><th className="p-3">Student ID</th><th className="p-3">Marks</th><th className="p-3">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{preview.rows.map(row => <tr key={row.row}><td className="p-3">{row.row}</td><td className="p-3 font-mono">{row.code}</td><td className="p-3">{row.error ? '—' : `${row.score}/${row.maximum}`}</td><td className={'p-3 ' + (row.error ? 'text-rose-700' : 'text-emerald-700')}>{row.error || 'Valid'}</td></tr>)}</tbody></table></div></> : <div className="grid gap-5 md:grid-cols-2"><Field name="exam" label="Exam name" required /><label className="grid gap-2 text-sm font-medium text-slate-700">Marks CSV<input required name="resultsFile" type="file" accept=".csv,text/csv" className="min-h-11 w-full rounded-xl border border-slate-300 bg-white p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5" /></label><p className="md:col-span-2 text-sm text-slate-600">Columns: studentId,score,maximum. Use public student IDs and whole marks. Maximum 500 rows.</p></div>}
        {error && <Notice>{error}</Notice>}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 p-4 sm:px-6">{preview && <button type="button" disabled={busy} onClick={() => { setPreview(undefined); setError(''); }} className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium">Choose another file</button>}<button type="submit" disabled={busy || !!invalid} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50">{preview ? <Check size={16}/> : <Upload size={16}/ >}{busy ? 'Working…' : preview ? 'Publish results' : 'Preview file'}</button></div>
    </ValidatedForm>
  </div>;
}
