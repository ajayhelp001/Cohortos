import { useState } from 'react';
import { CircleCheck, Download } from 'lucide-react';
import { toast } from 'sonner';
import { primary } from '../students/admission-fields';
import { SelectField } from '../shared/select-field';
import { FeeDialog } from './fee-dialog';
import { channels, money, receiptCode, type Payment } from './installment';
import { timestamp } from './report';
import { dateLabel } from '../timetable/calendar';

export function ReceiptPreview({ payments, close }: { payments: Payment[]; close: () => void }) {
  const [id, select] = useState(payments[0]?.id);
  const [busy, setBusy] = useState(false);
  const p = payments.find((t) => t.id === id) ?? payments[0];
  if (!p)
    return (
      <FeeDialog title="Payment receipt" close={close}>
        No confirmed payment was found.
      </FeeDialog>
    );
  const code = receiptCode(p);
  const fields = [
    ['Student', p.studentName],
    ['Student ID', p.studentCode],
    ...(p.programName ? [['Program', p.programName]] : []),
    ...(p.programFeePaise != null && p.netFeePaise != null ? [
      ['Program fee', money(p.programFeePaise)],
      ['Admission discount', money(p.discountPaise ?? 0)],
      ['Net program fee', money(p.netFeePaise)],
    ] : []),
    ['Payment date', timestamp(p.createdAt) + ' IST'],
    ['Payment method', channels.find((c) => c.value === p.channel)?.label ?? p.channel],
    ['Installment due', dateLabel(p.dueAtPayment)],
    ['Installment total', money(p.scheduledPaise)],
    ['Previously received', money(p.scheduledPaise - p.remainingPaise - p.paise)],
    ['Balance after payment', money(p.remainingPaise)],
  ];
  async function download() {
    setBusy(true);
    try {
      const color = getComputedStyle(document.querySelector('dialog[open]') ?? document.body)
        .getPropertyValue('--brand')
        .trim();
      const { downloadReceipt } = await import('./receipt-pdf');
      await downloadReceipt(p, fields, color);
      toast.success('Receipt downloaded');
    } catch {
      toast.error('Could not generate the PDF. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <FeeDialog
      title="Payment receipt"
      close={close}
      footer={
        <button type="button" className={primary} disabled={busy} onClick={download}>
          <Download size={16} />
          {busy ? 'Preparing PDF…' : 'Download PDF'}
        </button>
      }
    >
      {payments.length > 1 && (
        <div className="mb-4">
          <SelectField
            label="Select payment"
            name="receipt"
            onValueChange={select}
            options={payments.map((t) => ({
              value: t.id,
              label: receiptCode(t) + ' · ' + money(t.paise),
            }))}
          />
        </div>
      )}
      <article key={id} className="overflow-hidden rounded-2xl border text-sm motion-safe:animate-fade">
        <div className="border-t-[5px] border-[var(--brand)] p-4 sm:p-6">
          <h3 className="break-words font-display text-xl font-bold">{p.issuer}</h3>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <strong className="text-xs text-slate-600">Receipt no. {code}</strong>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
              <CircleCheck size={14} />
              Received
            </span>
          </div>
          <div className="my-4 rounded-xl bg-[var(--brand)] p-4 text-[var(--ink)]">
            <span className="text-xs font-medium">Amount received</span>
            <strong className="mt-1 block break-words text-2xl tabular-nums">{money(p.paise)}</strong>
          </div>
          <dl className="divide-y">
            {fields.map(([k, v]) => (
              <div key={k} className="grid min-w-0 gap-1 py-2 sm:grid-cols-[2fr_3fr]">
                <dt className="text-slate-500">{k}</dt>
                <dd className="min-w-0 break-words font-semibold sm:text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="break-all border-t bg-slate-50 p-4 text-xs text-slate-600">
          Payment ID · {p.id}
        </div>
      </article>
    </FeeDialog>
  );
}
