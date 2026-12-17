import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, CheckCheck, GraduationCap } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';

type Notice = {
  id:string; paperId:string; title:string; child:string; date:string;
  kind:'schedule'|'result'; series:boolean; read:boolean;
};

export function ExamBell({go}:{go:(target:string)=>void}){
  const [items,setItems]=useState<Notice[]>([]);
  const [open,setOpen]=useState(false);
  const [failed,setFailed]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const known=useRef<Set<string>|null>(null);
  const generation=useRef(0);
  const unread=items.filter(n=>!n.read);

  useEffect(()=>{
    let active=true;
    async function load(){
      if(document.hidden)return;
      const version=++generation.current;
      try{
        const rows=await api<Notice[]>('exam-notices');
        if(!active||version!==generation.current)return;
        const fresh=rows.filter(row=>!row.read&&known.current&&!known.current.has(row.id));
        if(fresh.length)toast.info(fresh.length===1?fresh[0].title+' · '+(fresh[0].kind==='result'?'Result released':'Paper scheduled'):fresh.length+' new exam updates');
        known.current=new Set(rows.map(n=>n.id));
        setItems(rows);
        setFailed(false);
      }catch{
        if(active&&version===generation.current)setFailed(true);
      }
    }
    void load();
    const timer=setInterval(load,30000);
    document.addEventListener('visibilitychange',load);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',load);};
  },[open]);

  useEffect(()=>{
    if(!open)return;
    function outside(event:PointerEvent){
      if(!root.current?.contains(event.target as Node))setOpen(false);
    }
    function escape(event:KeyboardEvent){
      if(event.key==='Escape'){setOpen(false);trigger.current?.focus();}
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[open]);

  async function read(rows:Notice[]){
    const ids=rows.filter(row=>!row.read).map(row=>row.id);
    if(!ids.length)return;
    try{
      for(let i=0;i<ids.length;i+=500)await api('exam-notices/read','POST',{ids:ids.slice(i,i+500)});
      generation.current++;
      const marked=new Set(ids);
      setItems(old=>old.map(row=>marked.has(row.id)?{...row,read:true}:row));
    }catch{toast.error('Unable to save read status');}
  }
  return <div ref={root} className="relative shrink-0">
    <button ref={trigger} type="button" aria-label={'Notifications, '+unread.length+' unread'} aria-expanded={open}
      onClick={()=>setOpen(!open)} className="relative grid size-9 place-items-center rounded-xl text-zinc-700 transition hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-[var(--brand)]">
      <Bell size={18}/>
      {unread.length>0&&<span className="absolute right-0 top-0 min-w-4 rounded-full bg-[var(--brand)] px-1 text-[10px] font-semibold leading-4 text-[var(--ink)] ring-2 ring-white">{unread.length>99?'99+':unread.length}</span>}
    </button>
    {open&&<section aria-label="Exam notifications" className="fixed inset-x-3 top-20 z-50 max-h-[70dvh] overflow-auto overscroll-contain rounded-2xl border bg-white shadow-xl motion-safe:animate-reveal sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80">
      <div className="sticky top-0 flex items-center justify-between border-b bg-white p-3">
        <h2 className="text-sm font-semibold">Notifications</h2>
        {!!unread.length&&<button onClick={()=>read(unread)} className="rounded-lg px-2 py-2 text-xs font-medium hover:bg-slate-100"><CheckCheck size={15} className="mr-1 inline"/>Mark all read</button>}
      </div>
      {failed?<p role="alert" className="p-4 text-sm text-rose-700">Unable to refresh notifications.</p>:!items.length&&<p className="p-5 text-sm text-slate-500">No exam updates yet.</p>}
      {items.map(n=>{
        const result=n.kind==='result';
        const Icon=result?GraduationCap:CalendarDays;
        return <button key={n.id} onClick={()=>{
          void read([n]);setOpen(false);
          go((result&&n.series?'series-':'paper-')+n.paperId);
        }} className={'flex w-full gap-3 border-b p-4 text-left text-sm transition hover:bg-slate-100 '+(n.read?'':'bg-[color-mix(in_srgb,var(--brand)_6%,white)]')}>
          <Icon size={19} className="mt-1 shrink-0"/>
          <span className="min-w-0 flex-1 break-words">
            <span className="block font-semibold">{n.title}</span>
            <span className="text-xs text-slate-600">{n.child&&n.child+' · '}{result?'Result released':new Date(n.date).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST'}</span>
          </span>
          {!n.read&&<span aria-label="Unread" className="mt-2 size-2 rounded-full bg-[var(--brand)]"/>}
        </button>;
      })}
    </section>}
  </div>;
}
