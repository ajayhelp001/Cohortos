'use client';
import { useEffect, useState } from 'react';
import { api } from '../shared/request';
import { toast } from 'sonner';
import { FileCheck2, FileUp } from 'lucide-react';
import { ConfirmAction } from '../shared/confirm-action';
import { Modal } from '../students/modal';
import { createPortal } from 'react-dom';

type Summary={id:string;name:string;kycStatus:string;kycReason:string|null;profile:{legalName:string;ownerName:string;aadhaarLast4:string;registeredPan?:string}|null;
  kycDocuments:{kind:string;mime:string;uploadedAt:string}[]};
const kinds=['PAN','AADHAAR'] as const;
function readFile(file:File):Promise<string>{return new Promise((resolve,reject)=>{const reader=new FileReader();
  reader.onerror=()=>reject(Error('Could not read this file.'));
  reader.onload=()=>resolve(String(reader.result).split(',')[1]||''); reader.readAsDataURL(file);});}
export function AcademyKyc({tenantId,onApproved,onSignOut}:{tenantId:string;onApproved?:()=>void;onSignOut?:()=>void}) {
  const [item,setItem]=useState<Summary|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState('');
  async function refresh(){setItem(await api<Summary>('kyc/'+tenantId));}
  useEffect(()=>{void refresh().catch(e=>setError((e as Error).message));},[tenantId]);
  async function upload(kind:'PAN'|'AADHAAR',file:File|undefined){if(!file)return;
    if(file.size>5*1024*1024){setError('Maximum file size is 5 MB.');return;}
    if(!['application/pdf','image/png','image/jpeg'].includes(file.type)){setError('Choose PDF, PNG or JPG.');return;}
    setBusy(kind);setError('');try{await api('kyc/'+tenantId+'/documents','POST',{kind,mime:file.type,data:await readFile(file)});
      await refresh();toast.success(kind+' document uploaded');}catch(e){setError((e as Error).message);}finally{setBusy('');}}
  async function submit(){setBusy('submit');setError('');try{await api('kyc/'+tenantId+'/submit','POST');await refresh();toast.success('Documents sent for Company review');}
    catch(e){setError((e as Error).message);}finally{setBusy('');}}
  return <main className="mx-auto w-full max-w-4xl p-4 sm:p-8">
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-start gap-3"><FileCheck2 className="text-[var(--brand)]"/><div><h1 className="text-2xl font-semibold">Owner KYC</h1>
        <p className="mt-1 text-sm text-slate-600">Upload the registering owner&apos;s PAN card and Aadhaar card for Company review.</p></div></div>
      {item && <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm"><strong>{item.profile?.legalName||item.name}</strong>
        <p>Owner: {item.profile?.ownerName||'—'} · Owner ID ends in {item.profile?.aadhaarLast4||'—'}</p>
        <p className="mt-2 font-medium">Status: {item.kycStatus.replaceAll('_',' ')}</p>
        {item.kycReason && <p className="mt-1 text-rose-700">Reason: {item.kycReason}</p>}</div>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {item && ['DOCS_PENDING','REJECTED'].includes(item.kycStatus) && <>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">{kinds.map(kind=><label key={kind} className="grid min-w-0 gap-3 rounded-xl border border-slate-200 p-4 text-sm">
          <span className="font-semibold">{kind==='PAN'?'Owner PAN card':'Owner Aadhaar card'}</span>
          <span className="text-slate-600">{item.kycDocuments.some(doc=>doc.kind===kind)?'Uploaded · replace if needed':'PDF, PNG or JPG · up to 5 MB'}</span>
          <span className="inline-flex w-fit items-center gap-2 rounded-lg border px-3 py-2"><FileUp size={16}/>Choose file</span>
          <input className="sr-only" type="file" accept=".pdf,.png,.jpg,.jpeg" disabled={!!busy} onChange={event=>void upload(kind,event.target.files?.[0])}/>
        </label>)}</div>
        <button type="button" disabled={!!busy||item.kycDocuments.length<2} onClick={()=>void submit()}
          className="mt-5 rounded-xl bg-[var(--brand)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">Send for review</button>
      </>}
      {item?.kycStatus==='UNDER_REVIEW' && <p className="mt-5 text-sm text-slate-600">Company review is in progress. You can use the academy workspace after approval.</p>}
      <div className="mt-5 flex gap-4"><button type="button" onClick={()=>void refresh().then(()=>onApproved?.()).catch(e=>setError((e as Error).message))}
        className="text-sm text-[var(--brand)] underline">Check approval status</button>
      {onSignOut && <button type="button" onClick={onSignOut} className="text-sm text-slate-600 underline">Sign out</button>}</div>
    </div></main>;
}

export function CompanyKyc({tenantId,onChanged}:{tenantId:string;onChanged?:()=>Promise<void>}) {
  const [item,setItem]=useState<Summary|null>(null),[open,setOpen]=useState(false),[reason,setReason]=useState(''),[busy,setBusy]=useState(false);
  async function load(){setItem(await api<Summary>('kyc/'+tenantId));}
  async function show(){setOpen(true);setItem(null);setReason('');try{await load();}catch(e){toast.error((e as Error).message);setOpen(false);}}
  async function review(decision:'APPROVE'|'REJECT'){
    if(decision==='REJECT'&&!reason.trim())throw Error('Enter a rejection reason.');
    setBusy(true);try{await api('kyc/'+tenantId+'/review','POST',{decision,reason});await load();await onChanged?.();
      toast.success(decision==='APPROVE'?'KYC approved':'KYC rejected');}finally{setBusy(false);}}
  return <>
    <button type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={()=>void show()}>Review KYC</button>
    {open&&createPortal(<Modal title={'Owner KYC · '+(item?.name||'Loading')} busy={busy} close={()=>setOpen(false)} button="Done"
      submit={event=>{event.preventDefault();setOpen(false);}}>
      {!item?<p role="status" className="text-sm text-slate-600">Loading owner details…</p>:<>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm">
          <span className="font-semibold text-slate-900">{item.profile?.legalName||item.name}</span>
          <span className={'rounded-full px-2.5 py-1 text-xs font-semibold '+(item.kycStatus==='ACTIVE'?'bg-emerald-100 text-emerald-800':item.kycStatus==='REJECTED'?'bg-rose-100 text-rose-800':'bg-amber-100 text-amber-800')}>{item.kycStatus.replaceAll('_',' ')}</span>
        </div>
        <dl className="grid gap-3 rounded-xl border border-slate-200 p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Registered owner</dt><dd className="mt-1 break-words font-medium">{item.profile?.ownerName||'Not recorded'}</dd></div>
          <div><dt className="text-slate-500">Registered PAN</dt><dd className="mt-1 font-medium">{item.profile?.registeredPan||'Not recorded'}</dd></div>
          <div><dt className="text-slate-500">Aadhaar last four</dt><dd className="mt-1 font-medium">{item.profile?.aadhaarLast4||'Not recorded'}</dd></div>
          <div><dt className="text-slate-500">Documents</dt><dd className="mt-1 font-medium">{item.kycDocuments.length} of 2 uploaded</dd></div>
        </dl>
        <div className="grid gap-2"><h3 className="text-sm font-semibold">Owner documents</h3>
          {(['PAN','AADHAAR'] as const).map(kind=>{const doc=item.kycDocuments.find(row=>row.kind===kind);return <div key={kind} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm">
            <span>{kind==='PAN'?'PAN card':'Aadhaar card'}</span>{doc?<a className="font-medium text-[var(--brand)] underline" href={'/backend/kyc/'+tenantId+'/documents/'+kind}>Download securely</a>:<span className="text-slate-500">Not uploaded</span>}
          </div>;})}
        </div>
        {item.kycReason&&<p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">Rejection reason: {item.kycReason}</p>}
        {item.kycStatus==='UNDER_REVIEW'&&<div className="grid gap-3 border-t border-slate-200 pt-4">
          <label className="grid gap-1.5 text-sm font-medium">Reason if rejecting
            <textarea className="min-h-20 w-full resize-y rounded-xl border border-slate-300 bg-white p-3 font-normal focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]" value={reason} onChange={e=>setReason(e.target.value)} placeholder="Explain what must be corrected" maxLength={500}/>
          </label>
          <div className="flex flex-wrap gap-2"><ConfirmAction label="Approve KYC" title="Approve owner KYC?" danger={false} disabled={busy||item.kycDocuments.length<2}
            icon={<FileCheck2 size={15}/>} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white" run={()=>review('APPROVE')}>Confirm that both owner documents match the registration details.</ConfirmAction>
            <ConfirmAction label="Reject KYC" title="Reject owner KYC?" disabled={busy||!reason.trim()} icon={<FileCheck2 size={15}/>}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700" run={()=>review('REJECT')}>Reason: {reason}</ConfirmAction></div>
        </div>}
      </>}
    </Modal>,document.body)}
  </>;
}

export function CompanyKycQueue({onChanged}:{onChanged:()=>Promise<void>}) {
  const [items,setItems]=useState<{id:string;name:string}[]>([]),[cursor,setCursor]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  async function load(next?:string){setLoading(true);try{
    const page=await api<{items:{id:string;name:string}[];nextCursor:string|null}>('kyc/queue/pending'+(next?'?cursor='+encodeURIComponent(next):''));
    setItems(old=>next?[...old,...page.items]:page.items);setCursor(page.nextCursor);
  }catch(e){toast.error((e as Error).message);}finally{setLoading(false);}}
  useEffect(()=>{void load();},[]);
  if (!items.length && !loading) return null;
  return <section className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
    <h3 className="font-semibold text-slate-900">KYC review queue</h3>
    <p className="mt-1 text-sm text-slate-600">Check both owner documents and registration details before approval.</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">{items.map(item=><div key={item.id} className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="mb-2 font-medium">{item.name}</p><CompanyKyc tenantId={item.id} onChanged={async()=>{await onChanged();await load();}}/>
    </div>)}</div>
    {cursor&&<button type="button" disabled={loading} className="mt-3 rounded-lg border bg-white px-3 py-2 text-sm" onClick={()=>void load(cursor)}>Load more</button>}
  </section>;
}
