'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Input, Notice } from '../shared/feedback';
import { control } from '../shared/field';
import { date } from '../shared/date';
import { StudentStatusDialog, type StatusStudent } from './student-status-dialog';

type Row = StatusStudent & { date: string; reason: string; slug: string };
type Page = { total: number; rows: Row[] };
const button =
  'min-h-11 rounded-xl border bg-white px-3 text-sm font-semibold transition hover:bg-slate-50 disabled:opacity-50';
export default function InactiveStudents({
  refresh,
  revision,
}: {
  refresh: () => Promise<void>;
  revision: unknown;
}) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page>();
  const [selected, setSelected] = useState<Row>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setData(undefined);
    setError('');
    const timer = setTimeout(
      () =>
        api<Page>('student-status?page=' + page + '&q=' + encodeURIComponent(q.trim()))
          .then((result) => {
            if (!active) return;
            if (!result.rows.length && page > 1) setPage(1);
            else setData(result);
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
  }, [q, page, revision, retry]);
  return (
    <section className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Input
          aria-label="Find inactive students"
          placeholder="Institute, student name or ID"
          maxLength={120}
          className={control + ' sm:max-w-sm'}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        {data && (
          <span className="text-sm text-slate-600">
            {data.total} inactive {data.total === 1 ? 'student' : 'students'}
          </span>
        )}
      </div>
      {error ? (
        <Notice>
          {error}{' '}
          <button className="underline" onClick={() => setRetry((v) => v + 1)}>
            Retry
          </button>
        </Notice>
      ) : !data ? (
        <div role="status" className="rounded-xl bg-slate-50 p-6 text-sm motion-safe:animate-pulse">
          Loading students…
        </div>
      ) : !data.rows.length ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {q ? 'No matching students.' : 'No students are currently deactivated.'}
        </p>
      ) : (
        <>
          {data.rows.map((row) => (
            <article
              key={row.id}
              className="grid min-w-0 grid-cols-1 items-center gap-3 break-words border-t py-4 text-sm md:grid-cols-[1fr_1fr_1fr_auto]"
            >
              <div className="min-w-0">
                <b>{row.name}</b>
                <p className="text-slate-500">{row.code}</p>
              </div>
              <div className="min-w-0">
                {row.academy}
                <p className="text-slate-500">{row.slug}</p>
              </div>
              <div>
                {row.reason}
                <p className="text-xs text-slate-500">{date(row.date)}</p>
              </div>
              <button
                className="min-h-11 rounded-xl bg-[var(--brand)] px-4 font-semibold text-[var(--ink)]"
                onClick={() => setSelected(row)}
              >
                Reactivate
              </button>
            </article>
          ))}
          {data.total > 20 && (
            <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              <button className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              Page {page}
              <button
                className={button}
                disabled={page * 20 >= data.total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </footer>
          )}
        </>
      )}
      {selected && (
        <StudentStatusDialog
          action="reactivate"
          student={selected}
          close={() => setSelected(undefined)}
          saved={() => {
            setSelected(undefined);
            setRetry((v) => v + 1);
            void refresh().catch(() => toast.warning('Access restored. Refresh to update totals.'));
          }}
        />
      )}
    </section>
  );
}
