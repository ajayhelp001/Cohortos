'use client';
import { Input, Hint } from './feedback';
import { useState, type ChangeEventHandler } from 'react';
import { Eye, EyeOff } from 'lucide-react';
export const control =
  'aria-[invalid=true]:!border-rose-500 aria-[invalid=true]:!ring-rose-100 block h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 shadow-sm transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] sm:text-sm';
export const labelStyle = 'grid min-w-0 gap-1.5 text-sm font-medium text-slate-700';
export function Field({
  name,
  label,
  type = 'text',
  placeholder,
  defaultValue,
  value,
  onChange,
  required = true,
}: {
  name: string;
  label: string;
  type?: string;
  placeholder?: string;
  defaultValue?: string;
  value?: string;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  required?: boolean;
}) {
  const [show, setShow] = useState(false);
  const password = type === 'password';
  return (
    <div className={labelStyle}>
      <label htmlFor={name}>{label}</label>
      <div className="relative">
        <Input
          id={name}
          className={control + (password ? ' pr-12' : '')}
          name={name}
          type={show ? 'text' : type}
          placeholder={
            type === 'date' || type === 'time' ? undefined : placeholder ||
            (password ? 'At least 12 characters' : type === 'email' ? 'name@example.com' : type === 'tel' ? '10-digit mobile number' : type === 'number' ? 'Enter a number' : 'Enter ' + label.toLowerCase())
          }
          defaultValue={defaultValue}
          value={value}
          onChange={onChange}
          required={required}
          autoComplete={password ? 'new-password' : 'off'}
          minLength={password ? 12 : undefined}
        />
        {password && (
          <button
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 hover:text-slate-900"
            type="button"
            aria-label={(show ? 'Hide ' : 'Show ') + label}
            onClick={() => setShow((v) => !v)}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      <Hint name={name} />
    </div>
  );
}
