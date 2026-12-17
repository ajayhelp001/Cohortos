import { useState } from 'react';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../students/modal';
import { Field } from '../shared/field';
import { Notice } from '../shared/feedback';
import { api } from '../shared/request';
import { subtle } from '../students/admission-fields';

type Row = {row:number;code:string;score:number|null;maximum:number|null;error:string};
export function ResultImport({refresh}:{refresh:()=>Promise<void>}){
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [preview,setPreview]=useState<{exam:string;csv:string;rows:Row[]}>();
  function close(){setOpen(false);setPreview(undefined);setError('');}
  return <>
    <button type="button" className={subtle} onClick={()=>setOpen(true)}><Upload size={16} className="mr-2 inline"/>Import results</button>
    {open&&<Modal title={preview?'Review results':'Import results'} busy={busy} close={close}
      button={preview?'Publish results':'Preview file'} submit={async event=>{
        event.preventDefault();
        if(busy)return;
        if(preview?.rows.some(row=>row.error)){setError('Fix the marked rows and upload the file again.');return;}
        const form=new FormData(event.currentTarget);
        setBusy(true);setError('');
        try{
          if(preview){
            const result=await api<{count:number}>('results/import','POST',{exam:preview.exam,csv:preview.csv,confirmed:true});
            toast.success(result.count+' results published');
            close();
            await refresh();
          }else{
            const file=form.get('resultsFile');
            if(!(file instanceof File)||!file.size||file.size>65000)throw Error('Choose a CSV file up to 65 KB.');
            const exam=String(form.get('exam')),csv=await file.text();
            const result=await api<{rows:Row[]}>('results/import','POST',{exam,csv,confirmed:false});
            setPreview({exam,csv,rows:result.rows});
          }
        }catch(e){setError((e as Error).message);}finally{setBusy(false);}
      }}>
      {preview?<div className="space-y-3">
        <p className="break-words text-sm font-semibold">{preview.exam} · {preview.rows.length} rows</p>
        <ul className="max-h-56 space-y-2 overflow-y-auto text-sm">
          {preview.rows.map(row=><li key={row.row} className="break-words rounded-lg border p-2">
            Row {row.row} · {row.code} · {row.error?<span className="text-rose-700">{row.error}</span>:<span>{row.score}/{row.maximum}</span>}
          </li>)}
        </ul>
        <button type="button" className={subtle} disabled={busy} onClick={()=>{setPreview(undefined);setError('');}}>Choose another file</button>
      </div>:<>
        <Field name="exam" label="Exam name" required />
        <label className="grid gap-2 text-sm font-medium">Marks file
          <input required name="resultsFile" type="file" accept=".csv,text/csv" className="w-full rounded-xl border p-2 text-sm file:mr-2 file:rounded-md file:border-0 file:bg-slate-100 file:p-2" />
        </label>
        <p className="break-words text-sm text-slate-600">Use the columns studentId,score,maximum. Use the student public ID and whole marks. Maximum 500 rows.</p>
      </>}
      {error&&<Notice>{error}</Notice>}
    </Modal>}
  </>;
}
