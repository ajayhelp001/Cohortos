'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowRight, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import dynamic from 'next/dynamic';
import type { Brand } from '../students/directory';
import { primary, subtle } from '../students/admission-fields';
import type { Batch } from '../shared/types';
import { Input, Notice } from '../shared/feedback';
import { control, labelStyle } from '../shared/field';
import { SelectField } from '../shared/select-field';
import { Panel } from '../shared/panel';
import { FeeTotals } from './fee-totals';
import { FeeTable } from './fee-table';
import { DiscountRequests } from './discount-requests';
import { DiscountReport } from './discount-report';
import { ProgramReport } from './program-report';
import { type Report, defaults, getReport, statuses, download } from './report';

const Details = dynamic(() => import('../students/directory').then((m) => m.Details), {
  loading: () => <p role="status">Loading profile…</p>,
});

type Props = {
  revision: unknown;
  brand: Brand;
  batches: Batch[];
  refresh: () => Promise<void>;
  initial?: string;
  dashboard?: (student?: string) => void;
};
export default function Fees({ revision, brand, batches, refresh, initial = '', dashboard }: Props) {
  const [student, setStudent] = useState(initial);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(defaults);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [reset, setReset] = useState(0);
  const update = (key: keyof typeof defaults, value: string) => {
    setFilters((old) => ({ ...old, [key]: value }));
    setPage(1);
  };
  const reload = () => setVersion((v) => v + 1);
  useEffect(() => {
    if (student) return;
    let active = true;
    setReport(undefined);
    setError('');
    const timer = setTimeout(
      () =>
        getReport(filters, page, dashboard ? 'dashboard' : 'list')
          .then((r) => {
            if (!active) return;
            if (!dashboard && page > 1 && !r.rows.length) {
              setPage(1);
              return;
            }
            setReport(r);
          })
          .catch((e) => {
            if (active) setError(e.message);
          }),
      filters.q ? 230 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [student, page, filters, version, revision, !!dashboard]);
  if (student)
    return (
      <Details
        key={student}
        id={student}
        backLabel="Back to fees"
        back={() => setStudent('')}
        role="ADMIN"
        brand={brand}
        refresh={refresh}
        batches={batches}
      />
    );
  return (
    <>
    {!dashboard && <DiscountRequests batches={batches} />}
    {!dashboard && <DiscountReport />}
    {!dashboard && <ProgramReport />}
    <Panel
      title={dashboard ? 'Fee overview' : 'Fee register'}
      subtitle={
        dashboard
          ? 'All active students · Totals across all due dates · Up to 5 rows per view'
          : 'Totals cover every matching installment. Dates filter by due date, in IST.'
      }
      action={
        dashboard ? (
          <button className={primary} onClick={() => dashboard()}>
            View fees <ArrowRight size={16} />
          </button>
        ) : (
          <button
            className={subtle + ' inline-flex items-center gap-2'}
            disabled={busy || !report?.count}
            onClick={async () => {
              setBusy(true);
              try {
                await download(filters);
                toast.success('Fee CSV downloaded');
              } catch (e) {
                toast.error((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Download size={16} />
            {busy ? 'Exporting…' : 'Export CSV'}
          </button>
        )
      }
    >
      {!dashboard && (
        <div key={reset} className="mb-4 grid min-w-0 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelStyle}>
            Student or batch
            <Input
              className={control}
              placeholder="Name, student ID or batch"
              maxLength={120}
              value={filters.q}
              onChange={(e) => update('q', e.target.value)}
            />
          </label>
          <SelectField
            name="feeStatus"
            defaultValue={filters.status}
            label="Payment status"
            options={Object.entries(statuses).map(([value, label]) => ({ value, label }))}
            onValueChange={(v) => update('status', v)}
          />
          <SelectField
            name="feeBatch"
            defaultValue={filters.batch}
            label="Batch"
            options={[
              { value: '', label: 'All batches' },
              ...batches.map((b) => ({ value: b.id, label: b.name + ' · ' + b.program })),
            ]}
            onValueChange={(v) => update('batch', v)}
          />
          <label className={labelStyle}>
            Due from
            <Input
              className={control}
              type="date"
              value={filters.from}
              onChange={(e) => update('from', e.target.value)}
            />
          </label>
          <label className={labelStyle}>
            Due through
            <Input
              className={control}
              type="date"
              value={filters.to}
              onChange={(e) => update('to', e.target.value)}
            />
          </label>
          <button
            className={subtle + ' h-11'}
            onClick={() => {
              setFilters(defaults);
              setPage(1);
              setReset((v) => v + 1);
            }}
          >
            Reset filters
          </button>
        </div>
      )}
      {dashboard && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {Object.entries({
            all: 'All',
            overdue: 'Overdue',
            today: 'Due today',
            upcoming: 'Upcoming',
            received: 'Recent collections',
          }).map(([key, text]) => (
            <button
              key={key}
              aria-pressed={filters.status === key}
              className="min-h-10 rounded-xl border px-3 text-xs font-semibold transition hover:bg-slate-50 aria-pressed:border-transparent aria-pressed:bg-[var(--brand)] aria-pressed:text-[var(--ink)]"
              onClick={() => update('status', key)}
            >
              {text}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <Notice>
          {error}{' '}
          <button className="underline" onClick={reload}>
            Retry
          </button>
        </Notice>
      ) : !report ? (
        <div role="status" className="rounded-xl bg-slate-50 p-5 text-sm motion-safe:animate-pulse">
          Loading fees…
        </div>
      ) : (
        <>
          <FeeTotals totals={report.totals} />
          <div className="mt-4 min-w-0">
            {report.rows.length ? (
              <FeeTable
                rows={report.rows}
                open={(r) => (dashboard ? dashboard(r.studentId) : setStudent(r.studentId))}
                reload={reload}
              />
            ) : (
              <p className="p-4 text-center text-sm text-slate-500">No matching records.</p>
            )}
          </div>
          {!dashboard && report.count > 20 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <button
                className={subtle}
                aria-label="Previous page"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              {page} / {Math.ceil(report.count / 20)} · {report.count} records
              <button
                className={subtle}
                aria-label="Next page"
                disabled={page * 20 >= report.count}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </Panel>
    </>
  );
}
