'use client';
import { useEffect, useState } from 'react';
import { api } from '../shared/request';
import { toast } from 'sonner';
import { ArrowLeft, Check, FileCheck2, FileUp } from 'lucide-react';
import { ConfirmAction } from '../shared/confirm-action';
import { Modal } from '../students/modal';
import { createPortal } from 'react-dom';
import { Hint, Input, Notice, ValidatedForm } from '../shared/feedback';

type Summary={id:string;name:string;kycStatus:string;kycReason:string|null;profile:{legalName:string;ownerName:string;aadhaarLast4:string;registeredPan?:string;address?:string;city?:string;state?:string;pincode?:string;phone?:string;email?:string;registeredGstin?:string;updatedAt?:string}|null;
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
        {item.kycStatus==='REJECTED'&&<p className="mt-3 text-sm font-medium text-amber-800">Replace the document mentioned above to send your KYC for review again.</p>}
        <button type="button" disabled={!!busy||item.kycDocuments.length<2||item.kycStatus==='REJECTED'} onClick={()=>void submit()}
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

type EditProfile={academyName:string;legalName:string;ownerName:string;address:string;city:string;state:string;pincode:string;phone:string;email:string;pan:string;gstin:string;aadhaarLast4:string};
const editField='h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-indigo-100';
export function CompanyAcademyEditPage({tenantId,onBack,onSaved}:{tenantId:string;onBack:()=>void;onSaved:()=>Promise<void>}) {
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[loaded,setLoaded]=useState(false),[error,setError]=useState('');
  const [form,setForm]=useState<EditProfile>({academyName:'',legalName:'',ownerName:'',address:'',city:'',state:'',pincode:'',phone:'',email:'',pan:'',gstin:'',aadhaarLast4:''});
  useEffect(()=>{let current=true;void api<Summary>('kyc/'+tenantId).then(item=>{if(current){setForm({academyName:item.name,legalName:item.profile?.legalName||item.name,ownerName:item.profile?.ownerName||'',address:item.profile?.address||'',city:item.profile?.city||'',state:item.profile?.state||'',pincode:item.profile?.pincode||'',phone:item.profile?.phone||'',email:item.profile?.email||'',pan:item.profile?.registeredPan||'',gstin:item.profile?.registeredGstin||'',aadhaarLast4:item.profile?.aadhaarLast4||''});setLoaded(true);}}).catch(e=>{if(current)setError((e as Error).message);}).finally(()=>{if(current)setLoading(false);});return()=>{current=false;};},[tenantId]);
  async function save(){if(busy)return;setBusy(true);setError('');try{const result=await api<{saved:boolean;kycStatus:string}>('kyc/'+tenantId+'/profile','PATCH',form);
    toast.success(result.saved?'Academy details saved. Owner KYC must be submitted again.':'No academy details changed.');await onSaved();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  return <main className="min-w-0">
    <button type="button" onClick={onBack} className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium hover:bg-slate-50"><ArrowLeft size={16}/>Back to Academies</button>
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-100 px-5 py-4 sm:px-7"><h1 className="text-xl font-semibold">Edit academy details</h1><p className="mt-1 text-sm text-slate-600">Update the academy profile and registered owner information.</p></header>
      {loading?<div role="status" className="p-6 text-sm text-slate-500">Loading academy details…</div>:!loaded?<div className="p-5 sm:p-7"><Notice>{error||'Academy details could not be loaded.'}</Notice><button type="button" onClick={onBack} className="min-h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium">Back to Academies</button></div>:<ValidatedForm onSubmit={save} className="grid gap-5 p-5 sm:p-7">
        <Notice warning>Changing registered details resets KYC to pending. The academy admin must upload fresh PAN and Aadhaar files before Company can approve it again.</Notice>
        {error&&<Notice>{error}</Notice>}
        <div><h2 className="font-semibold">Academy and owner</h2><p className="mt-1 text-sm text-slate-500">These details are used for account records and KYC review.</p></div>
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
          {([['academyName','Academy display name'],['legalName','Registered legal name'],['ownerName','Owner full name'],['email','Registered email'],['phone','Registered mobile'],['pan','PAN number'],['gstin','GSTIN (optional)'],['aadhaarLast4','Aadhaar last 4 digits'],['city','City'],['state','State'],['pincode','PIN code']] as const).map(([key,label])=><label key={key} className="grid min-w-0 gap-1 text-sm font-medium">{label}<Input name={key} required={key!=='gstin'} type={key==='email'?'email':'text'} inputMode={key==='phone'||key==='pincode'||key==='aadhaarLast4'?'numeric':undefined} maxLength={key==='aadhaarLast4'?4:key==='pincode'?6:key==='phone'?10:key==='pan'?10:key==='gstin'?15:160} value={form[key]} onChange={event=>setForm(current=>({...current,[key]:key==='pan'||key==='gstin'?event.target.value.toUpperCase():event.target.value}))} className={editField}/><Hint name={key}/></label>)}
          <label className="grid gap-1 text-sm font-medium sm:col-span-2 xl:col-span-3">Registered address<textarea name="address" required minLength={5} maxLength={500} rows={3} value={form.address} onChange={event=>setForm(current=>({...current,address:event.target.value}))} className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-indigo-100"/><Hint name="address"/></label>
        </div>
        <footer className="sticky bottom-0 -mx-5 flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-white/95 px-5 py-3 backdrop-blur sm:-mx-7 sm:px-7"><button type="button" onClick={onBack} disabled={busy} className="min-h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium">Cancel</button><button type="submit" disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-semibold text-white disabled:opacity-60"><Check size={16}/>{busy?'Saving…':'Save changes'}</button></footer>
      </ValidatedForm>}
    </section>
  </main>;
}
