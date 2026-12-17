import { Body, ConflictException, Controller, ForbiddenException, Get, Post, Req, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { z } from 'zod';
import { auth, db } from '../access';
import { scope } from '../admissions';
import { audit, parse } from '../controller-utils';

const label = z.string().trim().min(1).max(100);
const question = z.strictObject({
  prompt: z.string().trim().min(1).max(1500),
  type: z.enum(['Single','Multiple','Text','Number']),
  options: z.array(z.string().trim().min(1).max(250)).max(8),
  key: z.array(z.string().trim().min(1).max(250)).min(1).max(8),
  marks: z.number().int().min(1).max(100),
  penalty: z.number().int().min(0).max(100),
}).refine(q => {
  if(q.type==='Text') return true;
  if(q.type==='Number') return q.key.every(v=>Number.isFinite(Number(v)));
  return q.options.length>=2 && new Set(q.options).size===q.options.length &&
    (q.type==='Multiple'||q.key.length===1) && new Set(q.key).size===q.key.length &&
    q.key.every(v=>q.options.includes(v));
}, 'Check choices and answer key.');
const schedule = z.strictObject({
  title:label, series:z.string().trim().max(100), batchId:label,
  starts:z.string().datetime(),ends:z.string().datetime(),
  minutes:z.number().int().min(1).max(480),questions:z.array(question).min(1).max(150)
}).refine(x=>Date.parse(x.ends)>Math.max(Date.now(),Date.parse(x.starts)), 'Check exam dates.');
const answers = z.array(z.array(z.string().max(250)).max(8)).max(150);
const attempt = z.strictObject({id:label,action:z.enum(['start','save','submit']),answers:answers.optional()});
const setting = z.strictObject({id:label,school:z.boolean(),examsEnabled:z.boolean(),testsEnabled:z.boolean(),gift:z.number().int().min(0).max(1000000).optional()});
type Tx = Prisma.TransactionClient;
type Questions = z.infer<typeof question>[];
type Paper = Prisma.PaperGetPayload<{}>;
async function lock(tx:Tx,id:string){
  await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${id} FOR UPDATE`;
  return tx.tenant.findUniqueOrThrow({where:{id}});
}
async function reserved(tx:Tx,tenantId:string){
  return tx.paperSeat.count({where:{submitted:null,paper:{tenantId},OR:[{deadline:{not:null}},{paper:{ends:{gt:new Date()}}}]}});
}
function grade(questions:Questions,values:string[][]){
  return questions.reduce((total,q,index)=>{
    const response=(values[index]??[]).map(v=>v.trim()).filter(Boolean);
    if(!response.length)return total;
    const correct=q.type==='Text'?response.length===1&&q.key.some(v=>v.toLowerCase()===response[0].toLowerCase()):
      q.type==='Number'?response.length===1&&q.key.some(v=>Number(v)===Number(response[0])):
      response.length===q.key.length&&q.key.every(v=>response.includes(v));
    return total+(correct?q.marks:-q.penalty);
  },0);
}
async function finish(tx:Tx,paper:Paper,studentId:string,values:string[][]){
  const score=grade(paper.questions as Questions,values);
  const changed=await tx.paperSeat.updateMany({where:{paperId:paper.id,studentId,submitted:null,deadline:{not:null}},
    data:{submitted:new Date(),score,answers:values}});
  if(changed.count)await tx.tenant.update({where:{id:paper.tenantId},data:{examCredits:{decrement:1}}});
}

@Controller('papers')
export class PapersController implements OnModuleInit,OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running=false;
  onModuleInit(){
    this.timer=setInterval(()=>this.expire().catch(()=>console.error('Exam deadline processing failed')),5000);
  }
  onModuleDestroy(){clearInterval(this.timer);}
  async expire(){
    if(this.running)return;
    this.running=true;
    try{
      const due=await db.paperSeat.findMany({where:{submitted:null,deadline:{lte:new Date()}},include:{paper:true},take:100});
      for(const seat of due)await db.$transaction(async tx=>{
        await lock(tx,seat.paper.tenantId);
        const latest=await tx.paperSeat.findUniqueOrThrow({where:{paperId_studentId:{paperId:seat.paperId,studentId:seat.studentId}}});
        if(!latest.submitted)await finish(tx,seat.paper,seat.studentId,(latest.answers??[]) as string[][]);
      });
    }finally{this.running=false;}
  }
  @Get('credits')
  async credits(@Req() req:Request){
    const {tenantId,role}=await auth(req);
    if(!tenantId||!['ADMIN','FACULTY'].includes(role))throw new ForbiddenException();
    return db.$transaction(async tx=>{
      const org=await tx.tenant.findUniqueOrThrow({where:{id:tenantId}});
      return {gift:org.examGift,available:org.examCredits-await reserved(tx,tenantId),balance:org.examCredits,enabled:org.examsEnabled||org.testsEnabled};
    });
  }
  @Get('settings')
  async settings(@Req() req:Request){
    if((await auth(req)).role!=='PLATFORM')throw new ForbiddenException();
    return db.tenant.findMany({select:{id:true,name:true,school:true,examsEnabled:true,testsEnabled:true,examGift:true,examCredits:true}});
  }
  @Post('settings')
  async configure(@Req() req:Request,@Body() body:unknown){
    const actor=await auth(req);
    if(actor.role!=='PLATFORM')throw new ForbiddenException();
    const x=parse(setting,body);
    return db.$transaction(async tx=>{
      const org=await lock(tx,x.id);
      if(x.gift!==undefined&&org.examGift!==null)throw new ConflictException('Welcome gift already issued.');
      await tx.tenant.update({where:{id:x.id},data:{school:x.school,examsEnabled:x.examsEnabled,testsEnabled:x.testsEnabled,
        ...(x.gift===undefined?{}:{examGift:x.gift,examCredits:{increment:x.gift}})}});
      await audit(tx,actor,x.id,'EXAM_SETTINGS:'+x.school+':'+x.examsEnabled+':'+x.testsEnabled+':'+(x.gift??''));
      return {saved:true};
    });
  }
  @Post('schedule')
  async create(@Req() req:Request,@Body() body:unknown){
    const actor=await auth(req),tenantId=actor.tenantId;
    if(!tenantId||actor.role!=='FACULTY')throw new ForbiddenException();
    const x=parse(schedule,body);
    return db.$transaction(async tx=>{
      const org=await lock(tx,tenantId);
      if(!(x.series ? org.examsEnabled : org.testsEnabled))throw new ForbiddenException();
      const roster=await tx.student.findMany({where:{...scope(actor),batchId:x.batchId},select:{id:true}});
      if(!roster.length)throw new ConflictException('Choose an assigned group with active students.');
      const available=org.examCredits-await reserved(tx,tenantId);
      if(roster.length>available)throw new ConflictException(roster.length+' required, '+available+' available. Ask your administrator for '+(roster.length-available)+' more credits.');
      const group={tenantId,batchId:x.batchId,series:x.series};
      if(await tx.paper.findFirst({where:{...group,OR:[{title:x.title},...(x.series?[{released:true}]:[])]}}))
        throw new ConflictException('Paper already exists or series has been released.');
      const paper=await tx.paper.create({data:{...x,tenantId,author:actor.userId,starts:new Date(x.starts),ends:new Date(x.ends),
        seats:{createMany:{data:roster.map(student=>({studentId:student.id}))}}}});
      await audit(tx,actor,tenantId,'PAPER_SCHEDULED:'+paper.id);
      return {id:paper.id,count:roster.length};
    });
  }
  @Get()
  async list(@Req() req:Request){
    const actor=await auth(req),tenantId=actor.tenantId;
    if(!tenantId)throw new ForbiddenException();
    const org=await db.tenant.findUniqueOrThrow({where:{id:tenantId}});
    const staff=['FACULTY','ADMIN'].includes(actor.role);
    const students=await db.student.findMany({where:scope(actor),select:{id:true,batchId:true,member:{select:{user:{select:{name:true}}}}}});
    const names=new Map(students.map(s=>[s.id,s.member.user.name]));
    const ids=students.map(s=>s.id);
    const papers=await db.paper.findMany({where:{tenantId,OR:[...(org.examsEnabled?[{series:{not:''}}]:[]),...(org.testsEnabled?[{series:''}]:[])],...(actor.role==='ADMIN'?{}:{seats:{some:{studentId:{in:ids}}}})},
      orderBy:{starts:'desc'},include:{seats:{where:{studentId:{in:ids}},select:{studentId:true,submitted:true,deadline:true,score:true}}}});
    return {enabled:org.examsEnabled||org.testsEnabled,examsEnabled:org.examsEnabled,testsEnabled:org.testsEnabled,school:org.school,gift:staff?org.examGift:undefined,balance:staff?org.examCredits:undefined,available:staff?org.examCredits-await reserved(db,tenantId):undefined,
      papers:papers.map(({questions,seats,...p})=>({
        ...p,questions:staff?questions:undefined,maximum:(questions as Questions).reduce((n,q)=>n+q.marks,0),
        seats:seats.map(s=>({...s,name:names.get(s.studentId),score:staff||!p.series||p.released?s.score:null}))
      }))};
  }
  @Post('attempt')
  async answer(@Req() req:Request,@Body() body:unknown){
    const actor=await auth(req),tenantId=actor.tenantId;
    if(!tenantId||actor.role!=='STUDENT')throw new ForbiddenException();
    const x=parse(attempt,body);
    return db.$transaction(async tx=>{
      const org=await lock(tx,tenantId);
      const student=await tx.student.findFirst({where:scope(actor)});
      const paper=await tx.paper.findFirst({where:{id:x.id,tenantId}});
      if(!student||!paper)throw new ForbiddenException();
      const where={paperId_studentId:{paperId:x.id,studentId:student.id}};
      const seat=await tx.paperSeat.findUnique({where});
      if(!seat)throw new ForbiddenException();
      if(seat.submitted)return {done:true};
      const now=Date.now();
      if(now<paper.starts.getTime())throw new ConflictException('Paper opens later.');
      if(!(paper.series ? org.examsEnabled : org.testsEnabled))throw new ForbiddenException();
      if(!seat.deadline&&(now>=paper.ends.getTime()||x.action!=='start'||student.batchId!==paper.batchId))
        throw new ConflictException('Attempt unavailable.');
      const deadline=seat.deadline??new Date(Math.min(paper.ends.getTime(),now+paper.minutes*60000));
      const expired=now>=deadline.getTime();
      const values=(!expired&&x.action!=='start'?x.answers:undefined)??(seat.answers as string[][]|null)??[];
      if(expired||x.action==='submit'){
        await finish(tx,paper,student.id,values);
        return {done:true};
      }
      await tx.paperSeat.update({where,data:{deadline,answers:values}});
      if(x.action==='save')return {saved:true};
      return {deadline,answers:values,questions:(paper.questions as Questions).map(({key,...q})=>q)};
    });
  }
  @Post('release')
  async release(@Req() req:Request,@Body() body:unknown){
    const actor=await auth(req),tenantId=actor.tenantId;
    if(!tenantId||actor.role!=='ADMIN')throw new ForbiddenException();
    const {id}=parse(z.strictObject({id:label}),body);
    return db.$transaction(async tx=>{
      const org=await lock(tx,tenantId);
      if(!org.examsEnabled)throw new ForbiddenException();
      const paper=await tx.paper.findFirst({where:{id,tenantId}});
      if(!paper?.series)throw new ForbiddenException();
      const where={tenantId,batchId:paper.batchId,series:paper.series};
      if(await tx.paper.count({where:{...where,OR:[{ends:{gt:new Date()}},{seats:{some:{deadline:{not:null},submitted:null}}}]}}))
        throw new ConflictException('Wait for every paper to close and submissions to finish.');
      const changed=await tx.paper.updateMany({where:{...where,released:false},data:{released:true}});
      if(changed.count)await audit(tx,actor,tenantId,'SERIES_RELEASED:'+id);
      return changed;
    });
  }
}
