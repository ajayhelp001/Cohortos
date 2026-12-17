import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '../students/modal';
import { Field } from '../shared/field';
import { Notice } from '../shared/feedback';
import { api } from '../shared/request';
import { date } from '../shared/date';

type Result = {id:string;exam:string;score:number;maximum:number};
type Revision = {id:string;createdAt:string;previousScore:number;previousMaximum:number;score:number;maximum:number;reason:string};

export function ResultCorrection({result,close,onSaved}:{result:Result;close:()=>void;onSaved:()=>void}){
  const [history,setHistory]=useState<Revision[]>();
  const [historyError,setHistoryError]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    api<Revision[]>('results/'+result.id+'/history')
      .then(rows=>{if(active)setHistory(rows);})
      .catch(e=>{if(active)setHistoryError(e.message);});
    return ()=>{active=false;};
  },[result.id]);
  return <Modal title="Correct published marks" button="Save correction" busy={busy} close={close} submit={async event=>{
    event.preventDefault();
    if(busy)return;
    const fields=new FormData(event.currentTarget);
    const score=Number(fields.get('score')),maximum=Number(fields.get('maximum'));
    const reason=String(fields.get('reason')).trim();
    if(!Number.isInteger(score)||!Number.isInteger(maximum)||score<0||score>maximum||maximum<1||maximum>9999999||reason.length<5||reason.length>60){
      setError('Enter valid whole marks and a reason of 5 to 60 characters.');
      return;
    }
    setBusy(true);setError('');
    try{
      await api('results/correct','POST',{resultId:result.id,previousScore:result.score,previousMaximum:result.maximum,score,maximum,reason});
      toast.success('Result corrected');
      close();onSaved();
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }}>
    <p className="break-words text-sm font-semibold">{result.exam} · Current marks {result.score}/{result.maximum}</p>
    <Field name="score" label="Corrected marks" type="number" defaultValue={String(result.score)} />
    <Field name="maximum" label="Maximum marks" type="number" defaultValue={String(result.maximum)} />
    <Field name="reason" label="Reason" placeholder="5 to 60 characters" />
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">Correction history</h3>
      {historyError?<Notice>{historyError}</Notice>:history===undefined?<p role="status">Loading history…</p>:history.length===0?<p className="text-sm text-slate-500">No corrections yet.</p>:
        <ul className="max-h-40 space-y-2 overflow-y-auto text-sm">
          {history.map(row=><li key={row.id} className="break-words rounded-lg border p-2">
            <p>{row.previousScore}/{row.previousMaximum} → {row.score}/{row.maximum} · {date(row.createdAt)}</p>
            <p>{row.reason}</p>
          </li>)}
        </ul>}
    </div>
    {error&&<Notice>{error}</Notice>}
  </Modal>;
}
