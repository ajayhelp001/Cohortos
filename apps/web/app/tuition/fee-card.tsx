import { useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '../students/modal';
import { primary } from '../students/admission-fields';
import { Field } from '../shared/field';
import { SelectField } from '../shared/select-field';
import { Notice } from '../shared/feedback';
import { api } from '../shared/request';
import { today, dateLabel } from '../timetable/calendar';

import { Pencil, Trash2 } from 'lucide-react';
import { type Installment, paid, due, money, channels } from './installment';
import { PaymentHistory } from './payment-history';
import { SandboxCheckout } from './sandbox-checkout';
import { ReviseInstallment } from './revise-installment';
export type { Installment } from './installment';
export function FeeCard({
  sandboxGateway,
  fees,
  balanceFees,
  admin,
  reload,
  studentId,
  name,
  netFeePaise,
}: {
  fees: Installment[];
  balanceFees?: Installment[];
  sandboxGateway?: string;
  admin: boolean;
  reload: () => void;
  studentId: string;
  name: string;
  netFeePaise?: number | null;
}) {
  const [change, setChange] = useState<{ fee: Installment; action: 'edit' | 'delete' }>();
  const [selected, select] = useState<Installment>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [channel, setChannel] = useState('CASH');
  if (!fees.length) return <>No installments scheduled.</>;
  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
        {Object.entries({
          Scheduled: fees.reduce((n, f) => n + f.paise, 0),
          Paid: fees.reduce((n, f) => n + paid(f), 0),
          Remaining: fees.reduce((n, f) => n + due(f), 0),
          Overdue: fees.reduce((n, f) => n + (f.due < today() ? due(f) : 0), 0),
        }).map(([label, n]) => (
          <div key={label} className="min-w-0 break-words">
            <small className="block text-slate-500">{label}</small>
            <strong className={label === 'Overdue' && n ? 'text-rose-700' : ''}>{money(n)}</strong>
          </div>
        ))}
      </div>
      {fees.map((f) => (
        <article key={f.id} className="grid gap-2 border-t pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>
              {dateLabel(f.due)} · {money(f.paise)}
            </strong>
            <span
              className={
                'rounded-full px-2 py-1 text-xs font-semibold ' +
                (!due(f)
                  ? 'bg-emerald-50 text-emerald-800'
                  : f.due < today()
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-slate-100')
              }
            >
              {!due(f) ? 'Paid' : f.due < today() ? 'Overdue' : paid(f) ? 'Part paid' : 'Scheduled'}
            </span>
          </div>
          <p>
            Paid {money(paid(f))} · Remaining {money(due(f))}
          </p>
          {!admin && sandboxGateway && due(f) > 0 && (
            <SandboxCheckout key={f.id} fee={f} gateway={sandboxGateway} />
          )}
          {admin && (
            <div className="flex flex-wrap gap-2">
              {due(f) > 0 && (
                <button
                  className={primary + ' justify-self-start'}
                  onClick={() => {
                    select(f);
                    setChannel('CASH');
                    setError('');
                  }}
                >
                  Record payment
                </button>
              )}
              <button
                type="button"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-slate-50"
                onClick={() => setChange({ fee: f, action: 'edit' })}
              >
                <Pencil size={15} />
                Edit
              </button>
              {!f.payments.length && (
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-100 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                  onClick={() => setChange({ fee: f, action: 'delete' })}
                >
                  <Trash2 size={15} />
                  Delete
                </button>
              )}
            </div>
          )}
        </article>
      ))}
      <PaymentHistory fees={fees} admin={admin} reload={reload} />
      {admin && change && (
        <ReviseInstallment
          {...change}
          fees={balanceFees ?? fees}
          netFeePaise={netFeePaise}
          name={name}
          studentId={studentId}
          close={() => setChange(undefined)}
          reload={reload}
        />
      )}
      {admin && selected && (
        <Modal
          title="Confirm direct payment"
          button="Confirm received"
          close={() => select(undefined)}
          busy={busy}
          submit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const values = Object.fromEntries(new FormData(e.currentTarget));
            if (Math.round(Number(values.amount) * 100) > due(selected)) {
              setError('Enter an amount within the remaining balance.');
              return;
            }
            setBusy(true);
            setError('');
            try {
              await api('tuition/manual', 'POST', {
                ...values,
                confirmed: true,
                studentId,
                installmentId: selected.id,
                version: selected.version,
              });
              select(undefined);
              toast.success('Payment recorded');
              reload();
            } catch (e) {
              setError((e as Error).message);
              toast.error('Payment was not recorded');
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="break-words rounded-xl bg-slate-50 p-3 text-sm">
            <b>{name}</b>
            <p>
              Due {dateLabel(selected.due)} · Remaining {money(due(selected))}
            </p>
          </div>
          <SelectField
            name="channel"
            label="Payment method"
            options={channels}
            onValueChange={setChannel}
          />
          <Field name="amount" label="Amount received (₹)" placeholder="0.00" />
          <Field
            name="reference"
            label={channel === 'CASH' ? 'Cash receipt number' : 'Bank transaction reference'}
            placeholder="Unique reference"
          />
          <p className="text-sm text-slate-600">
            Confirm only after checking the cash or bank credit. This records a payment already received.
          </p>
          {error && <Notice>{error}</Notice>}
        </Modal>
      )}
    </div>
  );
}
