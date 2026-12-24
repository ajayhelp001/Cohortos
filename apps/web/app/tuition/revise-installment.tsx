import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Field } from '../shared/field';
import { SelectField } from '../shared/select-field';
import { Notice } from '../shared/feedback';
import { Modal } from '../students/modal';
import { dateLabel } from '../timetable/calendar';
import { type Installment, money, paid } from './installment';

type Props = {
  fee: Installment;
  fees: Installment[];
  netFeePaise?: number | null;
  studentId: string;
  name: string;
  action: 'edit' | 'delete';
  close: () => void;
  reload: () => void;
};
export function ReviseInstallment({ fee, fees, netFeePaise, studentId, name, action, close, reload }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remove = action === 'delete';
  const [amount, setAmount] = useState((fee.paise / 100).toFixed(2));
  const [offsetId, setOffsetId] = useState('');
  const needsBalance = netFeePaise != null && (remove || Math.round(Number(amount) * 100) !== fee.paise);
  const offset = fees.find(item => item.id === offsetId);
  return (
    <Modal
      title={remove ? 'Delete installment?' : 'Edit installment'}
      button={remove ? 'Delete installment' : 'Save changes'}
      danger={remove}
      busy={busy}
      close={close}
      submit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = new FormData(e.currentTarget);
        form.delete('offsetInstallment');
        const data = Object.fromEntries(form);
        if (needsBalance && !offset) { setError('Choose another installment to keep the total fee unchanged.'); return; }
        setBusy(true);
        setError('');
        try {
          await api('tuition/revise', 'POST', {
            ...data,
            action,
            confirmed: true,
            studentId,
            installmentId: fee.id,
            version: fee.version,
            expectedPaid: paid(fee),
            ...(needsBalance && offset ? { offset: { installmentId: offset.id, version: offset.version, expectedPaid: paid(offset) } } : {}),
          });
          toast.success(remove ? 'Installment deleted' : 'Installment updated');
          close();
          reload();
        } catch (e) {
          setError((e as Error).message);
          toast.error('Installment was not changed');
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="break-words rounded-xl bg-slate-50 p-3 text-sm">
        <b>{name}</b>
        <p>
          {dateLabel(fee.due)} · {money(fee.paise)}
        </p>
      </div>
      {remove ? (
        <p className="text-sm text-rose-800">
          {needsBalance ? 'This archives the unpaid installment and moves its amount to another installment. The total student fee stays unchanged.' : 'This removes the unpaid installment from the student balance and keeps an audit record.'}
        </p>
      ) : (
        <>
          <Field name="due" label="Due date" type="date" defaultValue={fee.due} />
          <Field
            name="amount"
            label="Installment amount (₹)"
            value={amount}
            onChange={event => setAmount(event.target.value)}
          />
          {!!paid(fee) && (
            <p className="text-sm text-slate-600">
              Already received {money(paid(fee))}. You can’t reduce the total below this amount.
            </p>
          )}
        </>
      )}
      {needsBalance && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><SelectField name="offsetInstallment" label="Balance against installment" placeholder="Choose another due date" options={fees.filter(item => item.id !== fee.id).map(item => ({ value: item.id, label: dateLabel(item.due) + ' · ' + money(item.paise) }))} onValueChange={setOffsetId} /><p className="mt-2 text-xs text-amber-900">The other installment changes by the opposite amount. Its new total cannot fall below payments already received.</p></div>}
      <Field name="reason" label={remove ? 'Reason for deletion' : 'Reason for correction'} />
      {error && <Notice>{error}</Notice>}
    </Modal>
  );
}
