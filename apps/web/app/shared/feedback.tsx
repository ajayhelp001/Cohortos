'use client';

import { PickerInput } from './picker';
import { createContext, useContext, useState, type ComponentProps, type Ref, type SubmitEvent } from 'react';
import { AlertCircle, TriangleAlert } from 'lucide-react';
import { Toaster } from 'sonner';

export function Notifications() {
  return (
    <Toaster
      position="top-right"
      closeButton
      richColors
      duration={4500}
      toastOptions={{
        classNames: {
          toast: '!rounded-2xl !p-4 !shadow-xl !shadow-slate-900/10',
          title: '!text-sm !font-semibold',
          description: '!text-sm',
          success: '!border-emerald-200 !bg-emerald-50 !text-emerald-900',
          warning: '!border-amber-200 !bg-amber-50 !text-amber-950',
          error: '!border-rose-200 !bg-rose-50 !text-rose-900',
        },
      }}
    />
  );
}

export function Notice({ children, warning = false }: { children: React.ReactNode; warning?: boolean }) {
  const Icon = warning ? TriangleAlert : AlertCircle;
  return (
    <div
      role="alert"
      className={
        'motion-safe:animate-reveal my-3 flex items-start gap-3 rounded-xl border p-3 text-sm leading-5 ' +
        (warning
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-rose-200 bg-rose-50 text-rose-900')
      }
    >
      <Icon size={18} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

const prompts: Record<string, string> = {
  identifier: 'Enter your user ID, verified mobile or email.',
  academy: 'Enter your academy code.',
  email: 'Enter an email address.',
  password: 'Enter your password.',
  slug: 'Enter an academy slug.',
  enrollment: 'Enter the enrollment ID.',
  program: 'Enter the program name.',
  adminName: 'Enter the administrator’s name.',
  adminEmail: 'Enter the administrator’s email.',
  adminPassword: 'Create an administrator password.',
  guardianName: 'Enter the guardian’s name.',
  guardianEmail: 'Enter the guardian’s email.',
  guardianPassword: 'Create a guardian password.',
  displayName: 'Enter the software display name.',
  label: 'Enter a connection name.',
  apiKey: 'Enter the API key or identifier.',
  batchId: 'Select a batch to continue.',
};

function issue(input: HTMLInputElement | HTMLTextAreaElement) {
  const { name, value, form } = input;
  if (form?.dataset.planOffer) {
    if (name === 'code' && !/^[a-z0-9_-]{3,32}$/i.test(value.trim()))
      return 'Use 3–32 letters, numbers, underscores or hyphens.';
    if (input instanceof HTMLInputElement && input.type === 'number' && !input.validity.valid)
      return 'Enter a whole number from 1 to ' + input.max + '.';
    if (name === 'ends' && value && value < (form.elements.namedItem('starts') as HTMLInputElement).value)
      return 'Choose a date on or after the start date.';
  }
  if (
    name === 'gift' &&
    form?.elements.namedItem('slug') &&
    (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 1000000)
  )
    return 'Enter 1 to 1,000,000 whole credits.';
  if (!value.trim() && input.required) {
    if (name === 'name' && form?.elements.namedItem('mobile') && !form.elements.namedItem('batchId'))
      return 'Enter the full name.';
    if (name === 'name')
      return (
        'Enter the ' +
        (form?.elements.namedItem('program')
          ? 'batch name.'
          : form?.elements.namedItem('slug')
            ? 'academy name.'
            : 'student’s name.')
      );
    return prompts[name] || 'Complete this field.';
  }
  if (name === 'academy' && !/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(value.trim().toLowerCase()))
    return 'Use your academy code: 3–50 letters, numbers or hyphens.';
  if (name === 'identifier' && /^\+?\d+$/.test(value.trim()) && !/^(?:\d{6}|(?:\+91)?[6-9]\d{9})$/.test(value.trim()))
    return 'Enter your six-digit user ID or a valid 10-digit Indian mobile number.';
  if (input.type === 'tel' && !/^(?:\+91)?[6-9]\d{9}$/.test(value))
    return 'Enter a 10-digit Indian mobile number.';
  if (name === 'otp' && !/^\d{6}$/.test(value)) return 'Enter the six-digit verification code.';
  if (name === 'studentCode' || name === 'parentCode')
    return !/^\d{6}$/.test(value) ? 'Enter the six-digit OTP sent to this mobile.' : '';
  if (name === 'repeat' && value !== (form?.elements.namedItem('password') as HTMLInputElement)?.value)
    return 'Passwords must match.';
  if (!value) return '';
  if (name === 'totalFee') {
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(value) || Number(value) <= 0)
      return 'Enter a positive fee with up to two decimal places.';
    const sum = Array.from(form?.querySelectorAll<HTMLInputElement>('input[name^=amount]') ?? []).reduce(
      (n, f) => n + Math.round(Number(f.value) * 100),
      0,
    );
    if (sum !== Math.round(Number(value) * 100)) return 'Installments must add up to the total fee.';
  }
  if (name === 'reference' && !/^[A-Za-z0-9][A-Za-z0-9_/-]{2,79}$/.test(value.trim()))
    return 'Use 3–80 letters, digits, hyphens, underscores or slashes.';
  if (name === 'keyId' && !/^rzp_test_[a-zA-Z0-9]+$/.test(value.trim()))
    return 'Enter a Razorpay test Key ID starting with rzp_test_.';
  if (/^amount\d*$/.test(name) && (!/^\d{1,7}(\.\d{1,2})?$/.test(value) || Number(value) <= 0))
    return 'Enter a positive amount with up to two decimal places.';
  if (
    /^due\d+$/.test(name) &&
    Array.from(form?.querySelectorAll<HTMLInputElement>('input[name^=due]') ?? []).some(
      (el) => el !== input && el.value === value,
    )
  )
    return 'Choose a separate due date.';
  if (
    name === 'endsOn' &&
    value <= ((form?.elements.namedItem('startsOn') as HTMLInputElement | null)?.value ?? '')
  )
    return 'End date must be after the start date.';
  if (
    name === 'endTime' &&
    value <= ((form?.elements.namedItem('startTime') as HTMLInputElement | null)?.value ?? '')
  )
    return 'End time must be after the start time.';
  if (
    name === 'lastDate' &&
    value < ((form?.elements.namedItem('firstDate') as HTMLInputElement | null)?.value ?? '')
  )
    return 'Choose a date on or after the first class.';
  if (name === 'birthDate' && value > new Date().toISOString().slice(0, 10))
    return 'Birth date cannot be in the future.';
  if (input.type === 'email' || (name === 'identifier' && value.includes('@'))) {
    if (input.validity.typeMismatch || !/^\S+@[^@\s]+\.[^@\s]+$/.test(value) || value.length > (name === 'senderEmail' ? 254 : 180))
      return 'Enter a valid email, such as name@example.com.';
    if (
      name === 'guardianEmail' &&
      value.toLowerCase() ===
        (form?.elements.namedItem('email') as HTMLInputElement)?.value.toLowerCase()
    )
      return 'Use a different email for the guardian.';
  }
  if (input.minLength > 0 && value.length < input.minLength)
    return 'Use at least ' + input.minLength + ' characters.';
  if (name === 'slug' && (value === 'platform' || !/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(value)))
    return 'Use 3–50 lowercase letters, numbers or internal hyphens. “platform” is reserved.';
  if (name === 'logoUrl' && (input.validity.typeMismatch || !value.startsWith('https://')))
    return 'Use a secure logo URL starting with https://.';
  if (/^(subjectTag|topicTag)\d+$/.test(name) && value.trim().length > 80) return 'Use up to 80 characters for a tag.';
  if (/^prompt\d+$/.test(name)) return value.length > 1500 ? 'Use up to 1,500 characters.' : '';
  if (/^correct\d+$/.test(name) && form) {
    const group = form.elements.namedItem(name) as RadioNodeList;
    if (!Array.from(group).some((node) => (node as HTMLInputElement).checked))
      return 'Select the correct answer before scheduling.';
    return '';
  }
  if (/^(option|answer)\d+$/.test(name) && form) {
    if (input.dataset.numeric === 'yes' && !Number.isFinite(Number(value)))
      return 'Enter a valid number.';
    const entries = form.elements.namedItem(name);
    if (entries instanceof RadioNodeList) {
      const values = Array.from(entries)
        .map((item) => (item as HTMLInputElement).value.trim())
        .filter(Boolean);
      if (new Set(values).size !== values.length) return 'Each entry must be different.';
    }
    return '';
  }
  if (/^(marks|penalty)\d+$/.test(name)) {
    const min = name.startsWith('marks') ? 1 : 0;
    if (!Number.isInteger(Number(value)) || Number(value) < min || Number(value) > 100)
      return 'Enter a whole number from ' + min + ' to 100.';
  }
  const limit =
    (
      {
        note: 500,
        address: 300,
        identifier: 180,
        logoUrl: 600,
        apiKey: 4000,
        apiSecret: 4000,
        smtpLogin: 254,
        smtpKey: 512,
        senderEmail: 254,
        senderName: 120,
        reason: 200,
        tagline: 160,
        academy: 50,
      } as Record<string, number>
    )[name] ??
    (input.type === 'email' ? 180 : /password/i.test(name) ? 128 : name === 'batchId' ? Infinity : 120);
  return value.length > limit ? 'Use up to ' + limit + ' characters.' : '';
}

type Errors = Record<string, string>;
const Validation = createContext<{ errors: Errors; clear: (key: string) => void }>({
  errors: {},
  clear: () => {},
});
export function useValidation() {
  return useContext(Validation);
}

export function ValidatedForm({ children, onSubmit, onInput, formRef, ...props }: ComponentProps<'form'> & { formRef?: Ref<HTMLFormElement> }) {
  const [errors, setErrors] = useState<Errors>({});
  function validate(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: Errors = {};
    let first: HTMLElement | undefined;
    for (const field of e.currentTarget.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input[name],textarea[name]',
    )) {
      if (!field.getClientRects().length || field.matches(':disabled')) continue;
      const message = issue(field);
      if (message) {
        next[field.name] = message;
        first ??= field.parentElement?.querySelector<HTMLElement>('[role=combobox]') ?? field;
      }
    }
    setErrors(next);
    if (first) {
      first.focus();
      first.scrollIntoView({ block: 'center' });
      return;
    }
    onSubmit?.(e);
  }
  return (
    <Validation.Provider
      value={{ errors, clear: (key) => setErrors((prev) => ({ ...prev, [key]: '' })) }}
    >
      <form
        ref={formRef}
        {...props}
        noValidate
        onSubmit={validate}
        onInput={(e) => {
          onInput?.(e);
          const input = e.target;
          if (input instanceof HTMLInputElement && errors.totalFee && input.name.startsWith('amount')) {
            const total = input.form?.elements.namedItem('totalFee');
            if (total instanceof HTMLInputElement) {
              const msg = issue(total);
              setErrors((prev) => ({ ...prev, totalFee: msg }));
            }
          }
          if (
            (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) &&
            errors[input.name]
          ) {
            const message = issue(input);
            setErrors((prev) => ({ ...prev, [input.name]: message }));
          }
        }}
      >
        {children}
      </form>
    </Validation.Provider>
  );
}

export function Input(props: ComponentProps<'input'>) {
  const error = useValidation().errors[props.name || ''];
  if (props.type === 'date' || props.type === 'time')
    return (
      <PickerInput
        {...props}
        aria-invalid={!!error}
        aria-describedby={error ? props.name + '-issue' : undefined}
      />
    );
  return (
    <input
      {...props}
      aria-invalid={!!error}
      aria-describedby={error ? props.name + '-issue' : undefined}
    />
  );
}

export function Hint({ name }: { name: string }) {
  const message = useValidation().errors[name];
  return message ? (
    <span
      id={name + '-issue'}
      role="alert"
      className="motion-safe:animate-fade mt-1 flex items-start gap-1.5 text-xs font-medium leading-5 text-rose-700"
    >
      <AlertCircle size={14} className="mt-0.5 shrink-0" />
      {message}
    </span>
  ) : null;
}
