'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { money } from '../tuition/installment';
import { Input, Hint, useValidation } from '../shared/feedback';

export const input =
  'h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] aria-[invalid=true]:border-rose-500 sm:text-sm';
export const primary =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--ink)] transition hover:brightness-95 disabled:opacity-50';
export const subtle =
  'rounded-xl border bg-white px-3 py-2 text-sm font-medium transition hover:bg-slate-50 disabled:opacity-50';
export function ParentFields() {
  return (
    <>
      <label className="grid min-w-0 gap-2 text-sm font-medium">
        Verified parent ID
        <Input name="guardianId" required placeholder="Parent ID (PID)" className={input} />
        <Hint name="guardianId" />
      </label>
      <label className="grid min-w-0 gap-2 text-sm font-medium">
        Registered parent email
        <Input name="guardianEmail" type="email" required placeholder="parent@example.com" className={input} />
        <Hint name="guardianEmail" />
      </label>
    </>
  );
}
export function Fees({
  required = false,
  admission = false,
  basePaise,
  discountPaise = 0,
  initialFee,
  initialFees = [],
  template,
}: {
  required?: boolean;
  admission?: boolean;
  basePaise?: number | null;
  discountPaise?: number;
  initialFee?: string;
  initialFees?: { amount: string; due: string }[];
  template?: { due: string; shareBps: number }[] | null;
}) {
  const { clear } = useValidation();
  const [total, setTotal] = useState(initialFee ?? '');
  const [amounts, setAmounts] = useState<string[]>(initialFees.map(fee => fee.amount));
  const [dates, setDates] = useState<string[]>(initialFees.map(fee => fee.due));
  const edited = useRef(initialFees.length > 0);
  const scheduled = amounts.reduce((sum, v) => sum + Math.round((Number(v) || 0) * 100), 0);
  const difference = Math.round((Number(total) || 0) * 100) - scheduled;
  const [count, setCount] = useState(initialFees.length || (required ? 1 : 0));
  const netPaise = basePaise == null ? null : Math.max(0, basePaise - discountPaise);
  useEffect(() => {
    if (netPaise == null) return;
    const next = (netPaise / 100).toFixed(2);
    setTotal(next);
    if (!edited.current && !template?.length) setAmounts(old => count === 1 ? [next] : old);
  }, [netPaise, count, template]);
  useEffect(() => {
    if (!admission || !template?.length || netPaise == null || edited.current) return;
    let allocated = 0;
    const next = template.map((row, index) => {
      const paise = index === template.length - 1 ? netPaise - allocated : Math.floor(netPaise * row.shareBps / 10000);
      allocated += paise;
      return (paise / 100).toFixed(2);
    });
    setCount(template.length); setAmounts(next); setDates(template.map(row => row.due));
  }, [admission, template, netPaise]);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      {admission && basePaise != null && <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-3">
        <span>Program fee <strong className="block">{money(basePaise)}</strong></span>
        <span>Approved discount <strong className="block">{money(discountPaise)}</strong></span>
        <span>Net student fee <strong className="block">{money(netPaise ?? 0)}</strong></span>
      </div>}
      <div className={admission ? 'grid min-w-0 items-end gap-3 sm:grid-cols-2' : 'contents'}>
        {admission && (
          <label className="grid gap-1 text-sm font-semibold">
            Total student fee (₹)
            <Input
              name="totalFee"
              className={input}
              value={total}
              required
              placeholder="Enter total fee"
              inputMode="decimal"
              readOnly={basePaise != null}
              onChange={(e) => {
                const next = e.target.value;
                setTotal(next);
                if (count === 1 && (!amounts[0] || amounts[0] === total)) setAmounts([next]);
              }}
            />
            <Hint name="totalFee" />
          </label>
        )}
        <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm">
          <b>Scheduled {money(scheduled)}</b>
          {admission && total && (
            <span aria-live="polite" className={difference ? 'text-amber-800' : 'text-emerald-700'}>
              {difference === 0
                ? 'Fully allocated'
                : (difference > 0 ? 'To allocate ' : 'Over by ') + money(Math.abs(difference))}
            </span>
          )}
        </div>
      </div>
      <p className="text-sm text-slate-600">
        {count
          ? 'Use a separate due date for each installment.'
          : 'No fees scheduled. You can add installments later from the student profile.'}
      </p>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-sm">
            Amount (INR)
            <Input
              className={input}
              name={'amount' + i}
              value={amounts[i] ?? ''}
              onChange={(e) => {
                edited.current = true;
                const next = [...amounts];
                next[i] = e.target.value;
                setAmounts(next);
              }}
              required
              inputMode="decimal"
              placeholder="0.00"
            />
            <Hint name={'amount' + i} />
          </label>
          <label className="grid min-w-0 gap-1 text-sm">
            Due date
            <Input className={input} name={'due' + i} required type="date" value={dates[i] ?? ''} onChange={e => { edited.current = true; setDates(old => old.map((date, index) => index === i ? e.target.value : date)); }} />
            <Hint name={'due' + i} />
          </label>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {count < 24 && (
          <button
            className={subtle}
            type="button"
            onClick={() => {
              edited.current = true;
              if (admission && difference > 0)
                setAmounts([
                  ...Array.from({ length: count }, (_, i) => amounts[i] ?? ''),
                  (difference / 100).toFixed(2),
                ]);
              clear('totalFee');
              setDates(old => [...old, '']);
              setCount(count + 1);
            }}
          >
            <Plus size={15} className="mr-1 inline" />
            Add installment
          </button>
        )}
        {count > (required ? 1 : 0) && (
          <button
            className={subtle}
            type="button"
            onClick={() => {
              edited.current = true;
              setAmounts(amounts.slice(0, count - 1));
              setDates(dates.slice(0, count - 1));
              clear('totalFee');
              setCount(count - 1);
            }}
          >
            <Trash2 size={15} className="mr-1 inline" />
            Remove last installment
          </button>
        )}
      </div>
    </div>
  );
}
export function payload(form: HTMLFormElement) {
  const data = Object.fromEntries(new FormData(form));
  const fees = [];
  for (let i = 0; data['amount' + i] !== undefined; i++) {
    fees.push({ amount: data['amount' + i], due: data['due' + i] });
    delete data['amount' + i];
    delete data['due' + i];
  }
  for (const key of ['birthDate', 'address', 'currentClass', 'schoolName', 'targetExam', 'targetYear']) if (!data[key]) delete data[key];
  return { ...data, ...(fees.length ? { fees } : {}) };
}
