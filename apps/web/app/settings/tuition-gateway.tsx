import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Panel } from '../shared/panel';
import { SelectField } from '../shared/select-field';
import { RemoveConfiguration } from '../shared/confirm-action';
import { Input, Hint, Notice, ValidatedForm } from '../shared/feedback';
import { control, labelStyle } from '../shared/field';
import type { Integration } from '../shared/types';
import { primary } from '../students/admission-fields';

const fields: Record<string, string[][]> = {
  Cashfree: [
    ['appId', 'App ID'],
    ['secretKey', 'Secret Key'],
  ],
  Razorpay: [
    ['keyId', 'Key ID'],
    ['keySecret', 'Key Secret'],
    ['webhookSecret', 'Webhook Secret'],
  ],
};
export function TuitionGateway({
  integrations,
  refresh,
}: {
  integrations: Integration[];
  refresh: () => Promise<void>;
}) {
  const current = integrations.find((i) => i.provider === 'Tuition sandbox');
  const [gateway, setGateway] = useState(current?.label === 'Razorpay' ? 'Razorpay' : 'Cashfree');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(data?: FormData) {
    setBusy(true);
    setError('');
    try {
      if (data) await api('tuition/gateway', 'POST', Object.fromEntries(data));
      else await api('integrations/Tuition%20sandbox', 'DELETE');
      toast.success(data ? 'Sandbox credentials saved' : 'Sandbox credentials removed');
      try {
        await refresh();
      } catch {
        toast.warning('Refresh to see the updated settings.');
      }
      return true;
    } catch (e) {
      setError((e as Error).message);
      toast.error('Unable to update gateway');
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Tuition payment gateway" subtitle="Institute Super Admin · Sandbox only">
      <div className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        {current ? current.label + ' test credentials saved.' : 'No test credentials saved.'} Offline ·
        No payments can be collected here. Use test keys only.
      </div>
      <ValidatedForm
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (!busy && (await save(new FormData(form))))
            form
              .querySelectorAll<HTMLInputElement>('input[type=password]')
              .forEach((i) => (i.value = ''));
        }}
      >
        <fieldset disabled={busy} className="grid min-w-0 gap-4 md:grid-cols-2">
          <SelectField
            name="gateway"
            label="Choose one gateway"
            options={[gateway, ...Object.keys(fields).filter((x) => x !== gateway)].map((value) => ({
              label: value,
              value,
            }))}
            onValueChange={(x) => {
              setGateway(x);
              setError('');
            }}
          />
          {fields[gateway].map(([name, label]) => (
            <label className={labelStyle} key={name}>
              {label}
              <Input
                name={name}
                type="password"
                className={control}
                required
                autoComplete="new-password"
                maxLength={120}
                placeholder={name === 'appId' ? 'Enter Cashfree App ID' : name === 'keyId' ? 'Enter Razorpay Key ID' : name === 'secretKey' ? 'Enter Cashfree secret key' : name === 'keySecret' ? 'Enter Razorpay key secret' : 'Enter Razorpay webhook secret'}
              />
              <Hint name={name} />
            </label>
          ))}
        </fieldset>
        {current && (
          <p className="text-xs text-slate-600">
            Saving replaces the existing {current.label} sandbox configuration for this institute.
          </p>
        )}
        {error && <Notice>{error}</Notice>}
        <div className="flex flex-wrap gap-3">
          <button className={primary} disabled={busy}>
            {busy ? 'Updating…' : current ? 'Replace test credentials' : 'Save test credentials'}
          </button>
          {current && (
            <RemoveConfiguration
              disabled={busy}
              label="Remove credentials"
              run={async () => {
                await save();
              }}
            />
          )}
        </div>
      </ValidatedForm>
    </Panel>
  );
}
