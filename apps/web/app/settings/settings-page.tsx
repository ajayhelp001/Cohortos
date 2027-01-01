'use client';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { RemoveConfiguration } from '../shared/confirm-action';
import { Input, Hint, ValidatedForm, Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Users, BookOpen, Palette, Plug, ShieldCheck } from 'lucide-react';
import { api } from '../shared/request';
import { type Branding, type Integration } from '../shared/types';
import { brandTheme } from '../shared/theme';
import { TuitionGateway } from './tuition-gateway';
import { AcademyMail } from './academy-mail';
import { BrandColors } from './brand-colors';
import { Brand } from '../workspace/brand';
import { control, labelStyle, Field } from '../shared/field';
import { Panel } from '../shared/panel';
import { planFeatureLabels } from '../shared/plan-labels';
import { PricingQuote } from '../shared/pricing-quote';
type MyPlan = { assignmentLapsed: boolean; plan: null | { name: string; code: string; version: number; monthlyRatePaise: number | null; effectiveFrom: string; features: { featureKey: string; state: string }[] } };
export const Sms = dynamic(() => import('./sms'));
export const providerList = [
  'Biometric ADMS',
  'WhatsApp Cloud API',
  'OpenAI',
  'Gemini',
  'Anthropic',
  'Cloudflare R2',
  'AWS S3',
  'OMR / CSV',
];
export function SettingsPage({
  brand,
  integrations,
  onBrand,
  onRefresh,
  initial,
  setTab,
}: {
  initial: string;
  setTab: (v: string) => void;
  brand: Branding;
  integrations: Integration[];
  onBrand: (b: Branding) => void;
  onRefresh: () => Promise<void>;
}) {
  const tab = initial;
  const [draft, setDraft] = useState(brand);
  const [provider, setProvider] = useState(providerList[0]);
  useEffect(
    () => () => {
      toast.dismiss('remove-config');
    },
    [provider, tab],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [myPlan, setMyPlan] = useState<MyPlan | null>(null);
  useEffect(() => { if (tab !== 'Plan') return; let live = true;
    void api<MyPlan>('my-plan').then(value => { if (live) setMyPlan(value); }).catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; }; }, [tab]);
  useEffect(() => {
    if (error) toast.error('Unable to save changes', { description: error });
  }, [error]);
  async function saveBrand(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const b = await api<Branding>('branding', 'PATCH', {
        displayName: draft.displayName,
        tagline: draft.tagline,
        primary: draft.primary,
        secondary: draft.secondary,
        primaryText: draft.primaryText ?? null,
        secondaryText: draft.secondaryText ?? null,
        logoUrl: draft.logoUrl || null,
      });
      onBrand(b);
      setDraft(b);
      toast.success('Branding updated', {
        description: 'The new theme is available across your academy.',
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function saveIntegration(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError('');
    try {
      await api('integrations', 'POST', { ...data, provider });
      form.reset();
      await onRefresh();
      toast.success('Credentials saved', {
        description: 'Encrypted storage only. Provider connection is still pending.',
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 [&_button]:flex [&_button]:items-center [&_button]:gap-2 [&_button]:border-b-2 [&_button]:p-3">
        {['Branding', 'Student IDs', 'Integrations', 'Plan'].map((t) => (
          <button
            className={
              t === tab
                ? 'border-[var(--brand)] text-[var(--brand)]'
                : 'border-transparent text-slate-600'
            }
            key={t}
            onClick={() => {
              setTab(t);
              setError('');
            }}
          >
            {t === 'Branding' ? <Palette size={17} /> : t === 'Student IDs' ? <Users size={17} /> : t === 'Plan' ? <BookOpen size={17} /> : <Plug size={17} />} {t}
          </button>
        ))}
      </div>
      {error && <Notice>{error}</Notice>}
      {tab === 'Plan' ? <div className="space-y-4"><Panel title="Academy plan" subtitle="Your current plan and available features">
        {!myPlan ? <p className="text-sm text-slate-500">Loading plan…</p> : !myPlan.plan ? myPlan.assignmentLapsed ? <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Your plan has ended. New actions in restricted modules are paused. Contact CohortOS to arrange a plan update; existing records remain available.</p> : <p className="text-sm text-slate-600">No commercial plan is assigned yet. Your current academy access continues.</p> : <div className="space-y-4"><div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4"><p className="font-display text-lg font-semibold">{myPlan.plan.name}</p><p className="mt-1 text-sm text-slate-600">{myPlan.plan.code} · Version {myPlan.plan.version} · Effective {new Date(myPlan.plan.effectiveFrom).toLocaleDateString('en-IN')}</p><p className="mt-2 text-sm font-medium text-slate-900">{myPlan.plan.monthlyRatePaise === null ? 'Monthly price pending' : `₹${(myPlan.plan.monthlyRatePaise / 100).toFixed(2)} per student / month`}</p></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{myPlan.plan.features.map(feature => <div key={feature.featureKey} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm"><span>{planFeatureLabels[feature.featureKey] ?? feature.featureKey}</span><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">{feature.state.replaceAll('_', ' ').toLowerCase()}</span></div>)}</div></div>}
      </Panel><PricingQuote /></div> : tab === 'Branding' ? (
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <Panel title="Brand identity" subtitle="Change your academyâ€™s visual identity in one place.">
            <ValidatedForm onSubmit={saveBrand} className="grid gap-4">
              <label className={labelStyle}>
                <span>Software display name</span>
                <Input
                  className={control}
                  name="displayName"
                  value={draft.displayName}
                  onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                  required
                  maxLength={120}
                />
                <Hint name="displayName" />
              </label>
              <label className={labelStyle}>
                <span>Tagline</span>
                <Input
                  className={control}
                  name="tagline"
                  value={draft.tagline}
                  onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                  maxLength={160}
                />
                <Hint name="tagline" />
              </label>
              <label className={labelStyle}>
                <span>Logo URL (HTTPS; optional)</span>
                <Input
                  className={control}
                  name="logoUrl"
                  type="url"
                  value={draft.logoUrl || ''}
                  onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })}
                  placeholder="https://..."
                />
                <Hint name="logoUrl" />
              </label>
              <BrandColors draft={draft} update={setDraft} />
              <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:brightness-95 disabled:opacity-60"
                disabled={busy}
              >
                {busy ? 'Savingâ€¦' : 'Publish branding'}
                <ArrowRight size={17} />
              </button>
            </ValidatedForm>
          </Panel>
          <Panel title="Live preview" subtitle="A preview of the shared workspace theme.">
            <div className="grid gap-4" style={brandTheme(draft)}>
              <Brand brand={draft} />
              <div className="rounded-xl bg-[var(--brand)] p-6 text-[var(--ink)] [&_h2]:text-2xl">
                <small>YOUR ACADEMY</small>
                <h2>{draft.displayName}</h2>
                <p>{draft.tagline}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 [&_span]:flex [&_span]:gap-2">
                <span className="rounded-lg bg-[var(--brand2)] px-3 py-2 text-[var(--ink2)]">
                  <Users size={20} /> Students
                </span>
                <span>
                  <BookOpen size={20} /> Learning
                </span>
              </div>
              <button
                type="button"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:brightness-95 disabled:opacity-100"
                disabled
              >
                Sample primary action
              </button>
            </div>
            <p className="my-3 text-sm text-slate-500">
              Saved branding is loaded from the database when users sign in or refresh.
            </p>
          </Panel>
        </div>
      ) : tab === 'Student IDs' ? (
        <RollPrefixSetup />
      ) : (
        <>
          <TuitionGateway integrations={integrations} refresh={onRefresh} />
          <Sms />
          <AcademyMail />
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-indigo-50 p-4 text-sm text-indigo-950 [&_svg]:shrink-0">
            <ShieldCheck size={18} /> Other integrations below currently support credential storage only.
          </div>
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {providerList.map((p) => {
              const configured = integrations.find((i) => i.provider === p);
              return (
                <button
                  key={p}
                  className={
                    'grid gap-2 rounded-xl border p-4 text-left text-sm [&_span]:text-xs ' +
                    (p === provider
                      ? 'border-[var(--brand)] bg-white text-[var(--brand)]'
                      : 'border-slate-200 bg-slate-50')
                  }
                  onClick={() => {
                    setError('');
                    setProvider(p);
                  }}
                >
                  <Plug size={21} />
                  <strong>{p}</strong>
                  <span>{configured ? 'Configuration saved' : 'Not configured'}</span>
                </button>
              );
            })}
          </div>
          <Panel
            title={`Configure ${provider}`}
            subtitle="Credentials are encrypted server-side and never returned by the API."
          >
            <ValidatedForm key={provider} className="grid gap-4" onSubmit={saveIntegration}>
              <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                <Field name="label" label="Connection name" defaultValue={provider} />
                <SelectField
                  label="Environment"
                  name="environment"
                  options={[
                    { value: 'sandbox', label: 'Sandbox' },
                    { value: 'live', label: 'Live' },
                  ]}
                />
                <label className={labelStyle}>
                  <span>API key / identifier</span>
                  <Input
                    className={control}
                    name="apiKey"
                    type="password"
                    autoComplete="new-password"
                    required
                  />
                  <Hint name="apiKey" />
                </label>
                <label className={labelStyle}>
                  <span>Secret (optional)</span>
                  <Input
                    className={control}
                    name="apiSecret"
                    type="password"
                    autoComplete="new-password"
                  />
                  <Hint name="apiSecret" />
                </label>
              </div>
              <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:brightness-95 disabled:opacity-60"
                disabled={busy}
              >
                {busy ? 'Savingâ€¦' : 'Save encrypted configuration'}
              </button>
            </ValidatedForm>
            {integrations.some((i) => i.provider === provider) && (
              <RemoveConfiguration
                disabled={busy}
                label="Remove saved configuration"
                run={async () => {
                  try {
                    await api('integrations/' + encodeURIComponent(provider), 'DELETE');
                    await onRefresh();
                    toast.success('Configuration removed');
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              />
            )}
          </Panel>
        </>
      )}
    </>
  );
}

function RollPrefixSetup() {
  const [next, setNext] = useState<string>();
  useEffect(() => {
    let live = true;
    api<{ rollNumber: string }>('students/next-roll').then(result => {
      if (live) setNext(result.rollNumber);
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  return <div className="lg:col-span-2">
    <Panel title="Student roll numbers" subtitle="Six-digit numeric rolls are allocated within this academy.">
      <p className="text-sm text-slate-700">Next available roll: <strong>{next ?? 'Loading...'}</strong></p>
      <p className="mt-2 text-xs text-slate-600">The final number is reserved when registration is saved. Imported rolls advance the academy sequence.</p>
    </Panel>
  </div>;
}
