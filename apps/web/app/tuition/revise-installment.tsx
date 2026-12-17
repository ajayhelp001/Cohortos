import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Field } from '../shared/field';
import { Notice } from '../shared/feedback';
import { Modal } from '../students/modal';
import { dateLabel } from '../timetable/calendar';
import { type Installment, money, paid } from './installment';

type Props = {
  fee: Installment;
  studentId: string;
  name: string;
  action: 'edit' | 'delete';
  close: () => void;
  reload: () => void;
};
export function ReviseInstallment({ fee, studentId, name, action, close, reload }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remove = action === 'delete';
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
        const data = Object.fromEntries(new FormData(e.currentTarget));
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
          This removes the unpaid installment from the student and parent balances. The institute keeps
          an audit record.
        </p>
      ) : (
        <>
          <Field name="due" label="Due date" type="date" defaultValue={fee.due} />
          <Field
            name="amount"
            label="Installment amount (₹)"
            defaultValue={(fee.paise / 100).toFixed(2)}
          />
          {!!paid(fee) && (
            <p className="text-sm text-slate-600">
              Already received {money(paid(fee))}. You can’t reduce the total below this amount.
            </p>
          )}
        </>
      )}
      <Field name="reason" label={remove ? 'Reason for deletion' : 'Reason for correction'} />
      {error && <Notice>{error}</Notice>}
    </Modal>
  );
}
