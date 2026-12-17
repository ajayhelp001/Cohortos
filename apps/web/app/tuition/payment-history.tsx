import { RefundDialog } from './refund-dialog';
import { useState } from 'react';
import { ReceiptPreview } from './receipt-preview';
import { CircleCheck, FileText } from 'lucide-react';
import { type Installment, type Payment, type Refund, receiptCode, channels, money } from './installment';
import { dateLabel } from '../timetable/calendar';

export function PaymentHistory({ fees, admin, reload }: { reload:()=>void; fees: Installment[]; admin: boolean }) {
  const [change,setChange] = useState<{payment:Payment;refund?:Refund;action:"request"|"complete"|"cancel"}>();
  const [preview, setPreview] = useState<Payment>();
  const payments = fees.flatMap((f) => f.payments).sort((a, b) => b.receiptNumber - a.receiptNumber);
  if (!payments.length) return null;
  return (
    <section className="min-w-0 border-t pt-4" aria-label="Payment history">
      <h3 className="mb-3 font-semibold">Payment history ({payments.length})</h3>
      <ol className="grid max-h-96 gap-3 overflow-y-auto overscroll-contain">
        {payments.map((t) => (
          <li key={t.id} className="grid min-w-0 gap-1 rounded-xl border p-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-base text-slate-900">{money(t.paise)}</strong>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 font-semibold text-emerald-800">
                <CircleCheck size={14} />
                Received
              </span>
            </div>
            <time dateTime={t.createdAt}>
              {new Date(t.createdAt).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'Asia/Kolkata',
              })}{' '}
              IST
            </time>
            <span>
              {channels.find((c) => c.value === t.channel)?.label ?? t.channel} · Installment due{' '}
              {dateLabel(t.dueAtPayment)}
            </span>
            <button
              type="button"
              className="mt-1 inline-flex min-h-10 flex-wrap items-center justify-start gap-2 justify-self-start rounded-xl border bg-white px-3 py-2 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
              onClick={() => setPreview(t)}
            >
              <FileText size={16} /> View receipt · {receiptCode(t)}
            </button>
            {(t.refunds??[]).map(r=><div key={r.id} className="mt-2 grid gap-2 rounded-lg bg-slate-50 p-3">
              <strong>Refund {money(r.paise)} ? {r.status}</strong>
              <span className="break-words">{r.reason}</span>
              <span>{new Date(r.completedAt??r.createdAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</span>
              {admin&&r.status==='PENDING'&&<div className="flex flex-wrap gap-2">
                <button className="min-h-10 rounded-lg border bg-white px-3" onClick={()=>setChange({payment:t,refund:r,action:'complete'})}>Confirm return</button>
                <button className="min-h-10 rounded-lg border bg-white px-3" onClick={()=>setChange({payment:t,refund:r,action:'cancel'})}>Cancel request</button>
              </div>}
            </div>)}
            {admin&&['CASH','UPI','BANK'].includes(t.channel)&&t.paise>(t.refunds??[]).filter(r=>r.status!=='CANCELLED').reduce((n,r)=>n+r.paise,0)&&
              <button className="min-h-10 justify-self-start rounded-xl border px-3 text-rose-700" onClick={()=>setChange({payment:t,action:'request'})}>Request refund</button>}
            {admin && t.reference && <span className="break-all">Reference · {t.reference}</span>}
          </li>
        ))}
      </ol>
      {change&&<RefundDialog {...change} close={()=>setChange(undefined)} reload={reload}/>}
      {preview && <ReceiptPreview payments={[preview]} close={() => setPreview(undefined)} />}
    </section>
  );
}
