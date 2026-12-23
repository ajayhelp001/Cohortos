import { Body, Controller, ForbiddenException, Get, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { auth, db } from '../access';
import { scope } from '../admissions';
import { parse } from '../controller-utils';

type Notice = {id:string;paperId:string;title:string;child:string;kind:'schedule'|'result';date:Date;series:boolean;imported?:boolean};
async function feed(req:Request) {
  const actor=await auth(req);
  const {tenantId,memberId,role}=actor;
  if(!tenantId||!memberId||!['STUDENT','PARENT'].includes(role))throw new ForbiddenException();
  const org=await db.tenant.findUniqueOrThrow({where:{id:tenantId},select:{testsEnabled:true,examsEnabled:true}});
  const students=await db.student.findMany({where:scope(actor),select:{id:true,batchId:true,member:{select:{user:{select:{name:true}}}}}});
  const roster=new Map(students.map(s=>[s.id,s]));
  const seats=await db.paperSeat.findMany({
    where:{studentId:{in:[...roster.keys()]},paper:{tenantId,OR:[
      ...(org.testsEnabled?[{series:''}]:[]),...(org.examsEnabled?[{series:{not:''}}]:[])
    ]}},
    select:{studentId:true,submitted:true,paper:{select:{id:true,batchId:true,title:true,series:true,starts:true,ends:true,released:true}}},
    orderBy:[{paper:{ends:'desc'}},{paperId:'asc'}]
  });
  const notices=new Map<string,Notice>();
  const now=Date.now();
  for(const {studentId,submitted,paper} of seats){
    const student=roster.get(studentId)!;
    const child=role==='PARENT'?student.member.user.name:'';
    const series=Boolean(paper.series);
    const result=series?paper.released:Boolean(submitted && +paper.ends<=now);
    if(!result&&(submitted||paper.ends.getTime()<=now||student.batchId!==paper.batchId))continue;
    const kind=result?'result':'schedule';
    const key=result&&series?[paper.batchId,paper.series]:[paper.id];
    const id=createHash('sha256').update(JSON.stringify([role,studentId,kind,...key])).digest('hex');
    if(!notices.has(id))notices.set(id,{id,paperId:paper.id,child,kind,series,
      title:result&&series?paper.series:paper.title,date:result?paper.ends:paper.starts});
  }
  const importedResults=await db.examResult.findMany({where:{tenantId,studentId:{in:[...roster.keys()]}},select:{id:true,studentId:true,exam:true,publishedAt:true},orderBy:{publishedAt:'desc'},take:100});
  for(const result of importedResults){
    const student=roster.get(result.studentId);
    if(!student)continue;
    const id=createHash('sha256').update(JSON.stringify([role,result.studentId,'imported-result',result.id])).digest('hex');
    notices.set(id,{id,paperId:result.id,title:result.exam,child:role==='PARENT'?student.member.user.name:'',kind:'result',date:result.publishedAt,series:false,imported:true});
  }
  return {tenantId,memberId,notices};
}

@Controller('exam-notices')
export class ExamNoticesController {
  @Get()
  async list(@Req() req:Request){
    const {tenantId,memberId,notices}=await feed(req);
    const reads=await db.examNoticeRead.findMany({where:{tenantId,memberId,notice:{in:[...notices.keys()]}},select:{notice:true}});
    const seen=new Set(reads.map(row=>row.notice));
    return [...notices.values()].map(n=>({...n,read:seen.has(n.id)})).sort((a,b)=>
      Number(a.read)-Number(b.read)||b.date.getTime()-a.date.getTime());
  }
  @Post('read')
  async mark(@Req() req:Request,@Body() body:unknown){
    const {ids}=parse(z.strictObject({ids:z.array(z.string().length(64)).min(1).max(500)}),body);
    const {tenantId,memberId,notices}=await feed(req);
    const data=ids.filter(id=>notices.has(id)).map(notice=>({tenantId,memberId,notice}));
    if(data.length)await db.examNoticeRead.createMany({data,skipDuplicates:true});
    return {ok:true};
  }
}
