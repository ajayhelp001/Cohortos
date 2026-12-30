'use client';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Link2, UserRoundPlus } from 'lucide-react';
import { Notice, ValidatedForm } from '../shared/feedback';
import { Field } from '../shared/field';
import { ParentFields, primary, subtle } from './admission-fields';

export function LinkParent({ student, canAdd, busy, error, back, submit }: {
  student: string;
  canAdd: boolean;
  busy: boolean;
  error: string;
  back: () => void;
  submit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [method, setMethod] = useState('Mobile');
  const create = method === 'New guardian';
  return (
    <section className="min-w-0 space-y-5 rounded-2xl border bg-white p-4 sm:p-6">
      <button className={subtle} onClick={back} disabled={busy}>
        <ArrowLeft className="mr-2 inline" size={16} /> Student profile
      </button>
      <div>
        <h2 className="text-lg font-semibold">Link parent</h2>
        <p className="break-words text-sm text-slate-600">{student}</p>
      </div>
      <ValidatedForm onSubmit={submit}>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <legend className="mb-2 text-sm font-medium">How would you like to link this parent?</legend>
          <div className="flex flex-wrap gap-2">
            {['Mobile', 'Email', ...(canAdd ? ['New guardian'] : [])].map(option => (
              <button type="button" key={option} aria-pressed={method === option}
                className={(method === option ? primary : subtle) + ' focus-visible:ring-2 focus-visible:ring-[var(--brand)]'}
                onClick={() => setMethod(option)}>
                {option === 'New guardian' ? option : 'Existing ID + ' + option.toLowerCase()}
              </button>
            ))}
          </div>
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            {create ? 'A second parent ID will be issued. The guardian must verify their mobile using Create password before signing in.'
              : 'For siblings, use the verified parent ID from the first admission. The same account will show both children.'}
          </p>
          <div key={method} className="grid min-w-0 gap-4 sm:grid-cols-2">
            {method === 'Email' ? <ParentFields /> : <>
              {create ? <Field name="guardianName" label="Guardian name" />
                : <Field name="guardianId" label="Verified parent ID" placeholder="e.g. P-000001" />}
              <Field name="guardianMobile" type="tel" label={create ? 'Guardian mobile' : 'Registered parent mobile'} placeholder="10-digit mobile number" />
            </>}
          </div>
          {error && <Notice>{error}</Notice>}
          <div className="flex justify-end border-t pt-4">
            <button className={primary} type="submit">
              {create ? <UserRoundPlus size={16} /> : <Link2 size={16} />}
              {busy ? 'Saving…' : create ? 'Create guardian ID' : 'Link parent'}
            </button>
          </div>
        </fieldset>
      </ValidatedForm>
    </section>
  );
}
