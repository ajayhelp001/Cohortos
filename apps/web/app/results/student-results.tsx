'use client';
import { useEffect, useState } from 'react';
import { ResultCorrection } from './result-correction';
import { Pencil } from 'lucide-react';
import { api } from '../shared/request';
import { Panel, Table } from '../shared/panel';
import { Notice } from '../shared/feedback';
import { subtle } from '../students/admission-fields';
import { date } from '../shared/date';
type Result={id:string;exam:string;score:number;maximum:number;publishedAt:string};
export function StudentResults({studentId,name}:{studentId:string;name:string}){
 const [rows,setRows]=useState<Result[]>([]),[error,setError]=useState('');
 const [correction,setCorrection]=useState<Result>();
 const reload=()=>api<Result[]>('results/students/'+studentId).then(setRows).catch(e=>setError((e as Error).message));
 useEffect(()=>{reload();},[studentId]);
 return <Panel title="Results" subtitle={'Published results for '+name}>
  {error&&<Notice>{error}</Notice>}
  <Table headers={['Exam','Marks','Published','Actions']} rows={rows.map(r=>[r.exam,r.score+' / '+r.maximum,date(r.publishedAt),<button key={r.id} type="button" className={subtle} onClick={()=>setCorrection(r)}><Pencil size={14} className="mr-2 inline"/>Correct marks</button>])}/>
  {correction&&<ResultCorrection result={correction} close={()=>setCorrection(undefined)} onSaved={reload} />}
 </Panel>;
}
