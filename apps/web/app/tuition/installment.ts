export type Refund = { id:string;paise:number;status:string;reason:string;createdAt:string;completedAt?:string|null };
export type Payment = {
  refundedPaise?: number;
  refunds?: Refund[];
  id: string;
  paise: number;
  channel: string;
  createdAt: string;
  reference?: string;
  receiptNumber: number;
  programName?: string | null;
  programFeePaise?: number | null;
  discountPaise?: number | null;
  netFeePaise?: number | null;
  issuer: string;
  studentName: string;
  studentCode: string;
  dueAtPayment: string;
  scheduledPaise: number;
  remainingPaise: number;
};
export const receiptCode = (p: Payment) => 'RCPT-' + String(p.receiptNumber).padStart(6, '0');
export type Installment = {
  version: number;
  id: string;
  due: string;
  paise: number;
  payments: Payment[];
};
export const money = (n: number) =>
  (n / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
export const paid = (f: Installment) => f.payments.reduce((n, p) => n + p.paise - (p.refundedPaise ?? 0), 0);
export const due = (f: Installment) => f.paise - paid(f);
export const channels = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'Direct UPI' },
  { value: 'BANK', label: 'Bank transfer' },
];
