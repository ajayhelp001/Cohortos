'use client';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { api } from './request';
import { Hint, Input, Notice, ValidatedForm } from './feedback';

type Fields = { legalName: string; address: string; stateCode: string; gstin: string; sac: string; invoicePrefix: string };
type Profile = Partial<Fields> & { configured: boolean; gstRateBps?: number | null };
const initial: Fields = { legalName: '', address: '', stateCode: '', gstin: '', sac: '', invoicePrefix: 'COS' };
export function CompanyBillingProfile() {
  const [fields, setFields] = useState(initial);
  const [gstRate, setGstRate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; api<Profile>('company/billing/profile').then(row => {
    if (active && row.configured) { setFields({ legalName: row.legalName ?? '', address: row.address ?? '', stateCode: row.stateCode ?? '',
      gstin: row.gstin ?? '', sac: row.sac ?? '', invoicePrefix: row.invoicePrefix ?? 'COS' });
      setGstRate(row.gstRateBps == null ? '' : (row.gstRateBps / 100).toFixed(2)); }
  }).catch(cause => { if (active) setError((cause as Error).message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const change = (field: keyof Fields, value: string) => setFields(current => ({ ...current, [field]: value }));
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try { const rate = gstRate.trim(); if (rate && (!/^\d{1,3}(?:\.\d{1,2})?$/.test(rate) || Number(rate) < 0.01 || Number(rate) > 100)) { setError('Enter a rate from 0.01 to 100, with up to two decimal places. Do not type %.'); return; }
      await api('company/billing/profile', 'PUT', { ...fields, gstin: fields.gstin.trim() || null, sac: fields.sac.trim() || null, gstRateBps: rate ? Math.round(Number(rate) * 100) : null }); toast.success('Company billing details saved'); }
    catch (cause) { setError((cause as Error).message); } finally { setSaving(false); }
  }
  const items: { key: keyof Fields; label: string; placeholder: string; required?: boolean; minLength?: number; maxLength: number; pattern?: string }[] = [
    { key: 'legalName', label: 'Legal business name', placeholder: 'Registered business name', required: true, minLength: 2, maxLength: 191 },
    { key: 'invoicePrefix', label: 'Invoice prefix', placeholder: 'e.g. COS', required: true, maxLength: 4, pattern: '[A-Z][A-Z0-9-]{0,3}' },
    { key: 'address', label: 'Billing address', placeholder: 'Street, city and postal code', required: true, minLength: 10, maxLength: 500 },
    { key: 'stateCode', label: 'State code', placeholder: 'Two-digit GST state code', required: true, maxLength: 2, pattern: '[0-9]{2}' },
    { key: 'gstin', label: 'GSTIN (if registered)', placeholder: '15-character GSTIN', maxLength: 15 },
    { key: 'sac', label: 'SAC (if registered)', placeholder: '4 to 8 digit service code', maxLength: 8 },
  ];
  const inputClass = 'mt-2 block h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] aria-[invalid=true]:!border-rose-500 aria-[invalid=true]:!ring-rose-100 sm:text-sm';
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="border-b border-slate-200 px-4 py-5 sm:px-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-lg font-semibold text-slate-950">Company billing details</h2><p className="mt-1 text-sm text-slate-600">These details appear in the subscription invoice review.</p></div><span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">Owner only</span></div></div>
    {loading ? <p role="status" className="px-4 py-6 text-sm text-slate-600 sm:px-6">Loading billing details…</p> : <ValidatedForm onSubmit={save} className="px-4 py-5 sm:px-6">
      <div className="grid gap-x-5 gap-y-5 md:grid-cols-2 xl:grid-cols-3">{items.map(item => <label key={item.key} className={`block min-w-0 text-sm font-medium text-slate-800 ${item.key === 'legalName' ? 'xl:col-span-2' : ''} ${item.key === 'address' ? 'md:col-span-2 xl:col-span-3' : ''}`}>{item.label}<Input name={item.key} value={fields[item.key]} required={item.required} minLength={item.minLength} maxLength={item.maxLength} pattern={item.pattern} placeholder={item.placeholder} onChange={event => change(item.key, item.key === 'stateCode' || item.key === 'sac' ? event.target.value.replace(/\D/g, '') : item.key === 'gstin' || item.key === 'invoicePrefix' ? event.target.value.toUpperCase() : event.target.value)} className={inputClass} /><Hint name={item.key} /></label>)}<label className="block text-sm font-medium text-slate-800">GST rate for preview (%)<Input name="gstRate" value={gstRate} onChange={event => setGstRate(event.target.value)} inputMode="decimal" placeholder="e.g. 18" className={inputClass} /><Hint name="gstRate" /></label></div>
      <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">GSTIN state must match the billing state. An accountant must confirm classification and tax rate before an invoice is issued.</p>
      {error && <div className="mt-4"><Notice>{error}</Notice></div>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5"><p className="max-w-xl text-xs text-slate-500">Saving updates billing details only; it does not issue an invoice or collect payment.</p><button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-[var(--brand)] px-5 text-sm font-semibold text-[var(--ink)] transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--brand)]/25 disabled:opacity-50">{saving ? 'Saving…' : 'Save billing details'}</button></div>
    </ValidatedForm>}
  </section>;
}
