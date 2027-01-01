'use client';
import { useState,useEffect } from 'react';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Tag } from 'lucide-react';
import { api } from '../shared/request';
import { Input,Hint,ValidatedForm,Notice } from '../shared/feedback';
import { SampleEstimate } from '../plans/sample-estimate';

type Offer={code:string;plans:string;percent:number;months:number;starts:string;ends:string;capacity:number;used:number;disabled:boolean};
type Page={rows:Offer[];more:boolean;today:string};
type Plan={id:string;name:string;monthlyRatePaise:number|null};
const action='inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50';
const primary='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--ink)] disabled:opacity-50';
const fields=[
 ['code','Offer code','WELCOME20',0],['percent','Discount (%)','20',100],['months','Discounted months','3',120],
 ['capacity','Redemption limit','100',1000000],['starts','Valid from (IST)','',0],['ends','Claim by (IST)','',0]
] as const;
export default function OffersPage(){
 const [stop,setStop]=useState('');
 const {dialog,motion,dismiss}=useDialogMotion();
 useEffect(()=>{
   if(!stop) return;
   const modal=dialog.current!;
   const old=document.body.style.overflow;
   document.body.style.overflow="hidden";
   modal.showModal();
   return ()=>{modal.close();document.body.style.overflow=old;};
 },[stop,dialog]);
 const [page,setPage]=useState<Page|null>(null);
 const [plans,setPlans]=useState<Plan[]>([]);
 const [creating,setCreating]=useState(false);

 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 async function load(after=''){
   setBusy(true); setError('');
   try{
     const [data,rates]=await Promise.all([api<Page>('company/offers'+(after?'?after='+encodeURIComponent(after):'')),api<Plan[]>('public/plans')]);
     setPage(prev=>after&&prev?{...data,rows:[...prev.rows,...data.rows]}:data);
     setPlans(rates);
   }catch(e){setError((e as Error).message);}
   finally{setBusy(false);}
 }
 useEffect(()=>{void load();},[]);
 async function save(form?:HTMLFormElement){
   setError('');setBusy(true);
   try{
     if(form){
       const data=new FormData(form);
       const eligible=data.getAll('plans');
       if(!eligible.length){setError('Select at least one eligible plan.');form.querySelector<HTMLInputElement>('[name=plans]')?.focus();return;}
       await api('company/offers','POST',{code:data.get('code'),plans:eligible,starts:data.get('starts'),ends:data.get('ends'),
         percent:Number(data.get('percent')),months:Number(data.get('months')),capacity:Number(data.get('capacity'))});
       toast.success('Offer saved');setCreating(false);
     }else{
       await api('company/offers/'+encodeURIComponent(stop)+'/disable','POST',{});
       toast.success('Offer stopped');setStop('');
     }
     await load();
   }catch(e){setError((e as Error).message);}
   finally{setBusy(false);}
 }
 return <section className="rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:p-6">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div><h2 className="flex items-center gap-2 font-display text-xl font-semibold"><Tag size={19}/>{creating?'New offer':'Plan offers'}</h2>
    <p className="mt-1 text-slate-600">One offer per subscription. The published rate resumes after the discount ends.</p></div>
    <button disabled={busy} className={creating?action:primary} onClick={()=>{setCreating(!creating);setError('');setStop('');}}>{creating?<><ArrowLeft size={16}/>All offers</>:<><Plus size={16}/>New offer</>}</button>
   </div>
   {error&&<Notice>{error}</Notice>}
   {creating?<ValidatedForm data-plan-offer="true" className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" onSubmit={e=>{e.preventDefault();void save(e.currentTarget);}}>
    {fields.map(([name,label,hint,max])=><label key={name} className="font-medium">{label}
      <Input name={name} required type={max?'number':hint?'text':'date'} placeholder={hint||undefined} min={max?1:undefined} max={max||undefined} maxLength={32} pattern={hint&&!max?'[a-zA-Z0-9_\\-]{3,32}':undefined} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 outline-none focus:ring-2 focus:ring-[var(--brand)]"/><Hint name={name}/></label>)}
    <fieldset className="col-span-full"><legend className="font-medium">Eligible plans</legend><div className="mt-2 flex flex-wrap gap-2">{['BASIC','STANDARD','PREMIUM'].map(p=><label key={p} className="flex min-h-11 items-center gap-2 rounded-xl border px-4 has-[:checked]:border-[var(--brand)]"><input type="checkbox" name="plans" value={p} className="size-5 accent-[var(--brand)]"/>{p}</label>)}</div></fieldset>
    <div className="col-span-full border-t pt-4"><p className="mb-3 text-slate-600">Codes are permanent. To change terms, stop the offer and create a new code.</p><button className={primary} disabled={busy}>{busy?'Saving…':'Save offer'}</button></div>
   </ValidatedForm>:<>
    <div className="mt-5 divide-y rounded-xl border">{page?.rows.map(o=>{
      const status=o.disabled?'Stopped':o.ends<page.today?'Expired':o.used>=o.capacity?'Full':o.starts>page.today?'Scheduled':'Active';
      return <div key={o.code} className="grid items-center gap-3 p-4 md:grid-cols-[2fr_2fr_1fr_auto]">
       <div className="break-all"><strong>{o.code}</strong><p className="text-xs text-slate-600">{o.plans.split(',').join(' · ')}</p></div>
       <div>{o.percent}% off for {o.months} month(s)<p className="text-xs text-slate-600">{o.starts} – {o.ends} IST</p></div>
       <div><span className={'rounded-full px-2 py-1 text-xs font-semibold '+(status==='Active'?'bg-emerald-50 text-emerald-800':status==='Scheduled'?'bg-indigo-50 text-indigo-800':'bg-slate-100 text-slate-600')}>{status}</span><p className="mt-2 text-xs">{o.used} / {o.capacity} used</p></div>
       {['Active','Scheduled'].includes(status)&&<button disabled={busy} className={action} onClick={()=>setStop(o.code)}>Stop offer</button>}
      </div>;
    })}
    {busy&&<p role="status" className="p-4">Loading offers…</p>}
    {!busy&&!error&&!page?.rows.length&&<p className="p-4 text-slate-600">No offers yet. Create a code to preview discounted pricing.</p>}</div>
    {(page?.more||error)&&<button className={action} disabled={busy} onClick={()=>void load(error?'':page?.rows.at(-1)?.code)}>{error?'Refresh':'Load more'}</button>}
    {stop&&<dialog ref={dialog} aria-label="Stop offer" onCancel={e=>{e.preventDefault();if(!busy)dismiss(()=>setStop(''));}} className={motion+"m-auto w-96 max-w-[92vw] rounded-2xl p-5 backdrop:bg-slate-900/40"}><h3 className="font-semibold">Stop {stop}?</h3><p className="my-3">The code will permanently close for new claims.</p>{error&&<Notice>{error}</Notice>}<div className="flex justify-between"><button className={action} disabled={busy} onClick={()=>dismiss(()=>setStop(''))}>Cancel</button><button className={primary} disabled={busy} onClick={()=>void save()}>Stop offer</button></div></dialog>}
    {page&&<SampleEstimate plans={plans}/>}
   </>}
 </section>;
}
