'use client';
import { useState, useRef } from 'react';
import { api } from '../shared/request';
import { SelectField } from '../shared/select-field';
import { Input, Hint, Notice, ValidatedForm } from '../shared/feedback';

type Rate = { id:string; name:string; monthlyRatePaise:number|null };
type Estimate = { first:number; renewal:number; saving:number; months:number; ends:string|null; version:number };
const money = (value:number) => (value/100).toLocaleString('en-IN',{style:'currency',currency:'INR'});
const field='mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 outline-none focus:ring-2 focus:ring-[var(--brand)]';

export function SampleEstimate({plans}:{plans:Rate[]}) {
  const [id,setId]=useState(plans[0]?.id);
  const [students,setStudents]=useState('100');
  const [code,setCode]=useState('');
  const [error,setError]=useState('');
  const [result,setResult]=useState<Estimate|null>(null);
  const [busy,setBusy]=useState(false);
  const sequence=useRef(0);
  const rate=plans.find(p=>p.id===id)?.monthlyRatePaise;
  const valid=/^[1-9]\d{0,5}$/.test(students);
  function reset(){ sequence.current++; setResult(null); setError(''); setBusy(false); }
  async function calculate(){
    const key=++sequence.current;
    setBusy(true); setError(''); setResult(null);
    const params=new URLSearchParams({plan:id,students});
    if(code.trim()) params.set('code',code.trim());
    try {
      const data=await api<Estimate>('public/estimate?'+params);
      if(key===sequence.current) setResult(data);
    } catch(e){ if(key===sequence.current) setError((e as Error).message); }
    finally { if(key===sequence.current) setBusy(false); }
  }
  if(!plans.length) return <p className="p-4 text-sm">Publish a plan to preview pricing.</p>;
  return <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm sm:p-5">
    <h2 className="font-display text-lg font-semibold">Sample monthly estimate</h2>
    <ValidatedForm onSubmit={event=>{event.preventDefault(); void calculate();}} className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SelectField name="plan" label="Plan" options={plans.map(p=>({label:p.name,value:p.id}))} onValueChange={v=>{reset();setId(v);}}/>
      <label>Students<Input name="students" required inputMode="numeric" placeholder="e.g. 100" maxLength={6} className={field} value={students} onChange={e=>{reset();setStudents(e.target.value);}}/><Hint name="students"/></label>
      <label>Offer code (optional)<Input name="offer" placeholder="Enter offer code" maxLength={32} className={field} value={code} onChange={e=>{reset();setCode(e.target.value.toUpperCase());}}/><Hint name="offer"/></label>
      <button disabled={busy||!valid||!rate} className="min-h-11 rounded-xl bg-[var(--brand,#635BDF)] px-4 font-semibold text-[var(--ink,white)] disabled:opacity-50">{busy?'Calculating…':'Preview price'}</button>
    </ValidatedForm>
    {error && <Notice>{error}</Notice>}
    <div role="status" className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
      {!valid?'Enter 1 to 999,999 students.':!rate?'Rate pending':result?<div className="grid gap-3 sm:grid-cols-3">
        {[[result.months?'Monthly for '+result.months+' month(s)':'First month',result.first],['Monthly savings',result.saving],['Normal renewal',result.renewal]].map(([label,value])=><div key={label}><span className="text-xs text-slate-600">{label}</span><strong className="block text-base">{money(Number(value))}</strong></div>)}
        <p className="text-xs text-slate-600 sm:col-span-3">Plan v{result.version}{result.ends?' · Claim by '+result.ends+' (IST)':''}</p>
      </div>:'Regular monthly charge · '+money(rate*Number(students))}
    </div>
    <p className="mt-3 text-xs text-slate-600">Full months only, before taxes. One offer at a time. Previewing does not reserve an offer.</p>
  </section>;
}
