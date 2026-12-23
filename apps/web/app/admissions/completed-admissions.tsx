'use client';
import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { api } from '../shared/request';

type Row = { id: string; enrollment: string; name: string; batchName: string; admittedBy: string; admittedAt: string; mine: boolean };
export function CompletedAdmissions({ admin = false, open }: { admin?: boolean; open?: (id: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { let live = true; api<Row[]>('students/my-admissions?page=' + page).then(data => { if (live) { setRows(data); setError(''); } }).catch(e => { if (live) setError((e as Error).message); }); return () => { live = false; }; }, [page]);
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="border-b border-slate-200 p-4 sm:p-5"><h2 className="font-semibold text-slate-950">{admin ? 'Completed admissions' : 'My admissions'}</h2><p className="mt-1 text-sm text-slate-600">{admin ? 'See which staff member completed each admission.' : 'Students you registered successfully.'}</p></div>
    {error ? <p role="alert" className="p-5 text-sm text-rose-700">{error}</p> : rows.length === 0 ? <p className="p-5 text-sm text-slate-600">No completed admissions yet.</p> : <div className="divide-y divide-slate-100">{rows.slice(0, 20).map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"><div className="min-w-0"><p className="font-semibold text-slate-950">{row.name} <span className="ml-1 font-mono text-xs font-normal text-slate-500">{row.enrollment}</span></p><p className="mt-1 text-sm text-slate-600">{row.batchName} · {admin ? `Admitted by ${row.admittedBy}` : 'Your admission'} · {new Date(row.admittedAt).toLocaleDateString('en-IN')}</p></div>{open && <button type="button" className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50" onClick={() => open(row.id)}>View student <ChevronRight size={16}/></button>}</div>)}</div>}
    {(page > 1 || rows.length > 20) && <div className="flex items-center justify-between border-t p-4 text-sm"><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button><span>Page {page}</span><button type="button" disabled={rows.length <= 20} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button></div>}
  </section>;
}
