'use client';
import { useState } from 'react';
import { Input, Hint } from '../shared/feedback';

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
        <Input name="guardianEmail" type="email" required className={input} />
        <Hint name="guardianEmail" />
      </label>
    </>
  );
}
export function Fees({ required = false }: { required?: boolean }) {
  const [count, setCount] = useState(required ? 1 : 0);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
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
              required
              inputMode="decimal"
              placeholder="0.00"
            />
            <Hint name={'amount' + i} />
          </label>
          <label className="grid min-w-0 gap-1 text-sm">
            Due date
            <Input className={input} name={'due' + i} required type="date" />
            <Hint name={'due' + i} />
          </label>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {count < 24 && (
          <button className={subtle} type="button" onClick={() => setCount(count + 1)}>
            + Add installment
          </button>
        )}
        {count > (required ? 1 : 0) && (
          <button className={subtle} type="button" onClick={() => setCount(count - 1)}>
            Remove last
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
  for (const key of ['birthDate', 'address']) if (!data[key]) delete data[key];
  return { ...data, ...(fees.length ? { fees } : {}) };
}
