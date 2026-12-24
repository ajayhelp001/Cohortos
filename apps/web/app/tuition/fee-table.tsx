import { useEffect, useState } from 'react';
import { Eye, FileText } from 'lucide-react';
import { dateLabel } from '../timetable/calendar';
import { api } from '../shared/request';
import { Notice } from '../shared/feedback';
import { FeeDialog } from './fee-dialog';
import { ReceiptPreview } from './receipt-preview';
import { type Installment, money } from './installment';
import { FeeCard } from './fee-card';
import { type Row, timestamp } from './report';

function Manage({
  row,
  reload,
  receipt,
  close,
}: {
  row: Row;
  reload: () => void;
  receipt: boolean;
  close: () => void;
}) {
  const [fee, setFee] = useState<Installment>();
  const [allFees, setAllFees] = useState<Installment[]>([]);
  const [netFeePaise, setNetFeePaise] = useState<number | null>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api<{ fees: Installment[]; netFeePaise: number | null }>('students/' + row.studentId)
      .then((data) => {
        if (!active) return;
        const match = data.fees.find((x) => x.id === row.id);
        if (!match) throw Error('This schedule changed. Refresh the register.');
        setFee(match);
        setAllFees(data.fees);
        setNetFeePaise(data.netFeePaise);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [row]);
  if (receipt && fee) return <ReceiptPreview payments={fee.payments} close={close} />;
  return (
    <FeeDialog title={receipt ? 'Payment receipt' : 'Installment details'} close={close}>
      <div className="mb-4 break-words">
        <strong className="text-base">{row.name}</strong>
        <div className="mt-1 text-xs text-slate-600">
          {row.code} · {row.batch}
        </div>
      </div>
      {error ? (
        <Notice>{error}</Notice>
      ) : fee ? (
        <FeeCard
          admin
          fees={[fee]}
          balanceFees={allFees}
          netFeePaise={netFeePaise}
          name={row.name}
          studentId={row.studentId}
          reload={() => {
            close();
            reload();
          }}
        />
      ) : (
        <p role="status">Loading installment…</p>
      )}
    </FeeDialog>
  );
}

export function FeeTable({
  rows,
  open,
  reload,
}: {
  rows: Row[];
  open: (row: Row) => void;
  reload: () => void;
}) {
  const [selected, setSelected] = useState<{ row: Row; receipt: boolean }>();
  const icon =
    'inline-flex size-10 shrink-0 items-center justify-center rounded-xl border bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[var(--brand)]';
  const headings = ['Student', 'Due date', 'Scheduled', 'Received', 'Remaining', 'Status', 'View'];
  return (
    <>
      {' '}
      <table className="block w-full text-left text-sm xl:table">
        <thead className="hidden bg-slate-50 text-xs text-slate-600 xl:table-header-group">
          <tr>
            {headings.map((h) => (
              <th className="p-3" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block xl:table-row-group">
          {rows.map((r) => {
            return (
              <tr
                key={r.id ?? r.studentId}
                className="grid min-w-0 grid-cols-2 items-center gap-2 border-t py-4 xl:table-row xl:[&_td]:p-3"
              >
                <td className="col-span-2 min-w-0 break-words xl:max-w-56">
                  <button
                    className="text-left font-semibold underline decoration-slate-300 underline-offset-4 hover:decoration-current"
                    onClick={() => open(r)}
                  >
                    {r.name}
                  </button>
                  <small className="mt-1 block text-slate-500">
                    {r.code} · {r.batch}
                  </small>
                </td>
                <td>
                  <small className="block text-slate-500 xl:hidden">Due date</small>
                  {r.due ? dateLabel(r.due) : '—'}
                </td>
                {[r.scheduled, r.paid, r.remaining].map((n, i) => (
                  <td className="min-w-0 break-words tabular-nums" key={i}>
                    <small className="block text-slate-500 xl:hidden">{headings[i + 2]}</small>
                    {money(n)}
                    {i === 1 && r.receivedAt && (
                      <small className="block text-slate-500">{timestamp(r.receivedAt)} IST</small>
                    )}
                  </td>
                ))}
                <td>
                  <span
                    className={
                      'inline-flex rounded-full px-2 py-1 text-xs font-semibold ' +
                      (r.status === 'Paid'
                        ? 'bg-emerald-50 text-emerald-800'
                        : r.status === 'Overdue'
                          ? 'bg-rose-50 text-rose-700'
                          : r.status === 'Due today'
                            ? 'bg-amber-50 text-amber-900'
                            : 'bg-slate-100 text-slate-700')
                    }
                  >
                    {r.status}
                  </span>
                  {!!r.paid && !!r.remaining && (
                    <small className="block text-slate-500">Part paid</small>
                  )}
                </td>
                <td>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      title={r.id ? 'View installment' : 'Open profile'}
                      aria-label={(r.id ? 'View installment for ' : 'Open profile for ') + r.name}
                      className={icon}
                      onClick={() => (r.id ? setSelected({ row: r, receipt: false }) : open(r))}
                    >
                      <Eye size={18} />
                    </button>
                    {r.id && r.paid > 0 && (
                      <button
                        type="button"
                        aria-label={'Preview receipt for ' + r.name}
                        title="Preview receipt"
                        className={icon + ' !border-emerald-100 !text-emerald-700 hover:!bg-emerald-50'}
                        onClick={() => setSelected({ row: r, receipt: true })}
                      >
                        <FileText size={18} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {selected && <Manage {...selected} close={() => setSelected(undefined)} reload={reload} />}
    </>
  );
}
