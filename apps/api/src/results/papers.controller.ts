import { Body, ConflictException, Controller, Patch, Delete, Param, Query, NotFoundException, ForbiddenException, Get, Post, Req, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { Request } from 'express';
import { z } from 'zod';
import { auth, db } from '../access';
import { facultyBatches, scope } from '../admissions';
import { audit, parse } from '../controller-utils';
import { logBackgroundError } from '../error-handling';
import { subjectNames } from '../institute-defaults';
import { planFeatureAvailable, requirePlanFeature } from '../plan-entitlements';

const label = z.string().trim().min(1).max(100);
const question = z.strictObject({
  prompt: z.string().trim().min(1).max(1500),
  subject: z.string().trim().min(1).max(80).optional(),
  topic: z.string().trim().min(1).max(80).optional(),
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
type TopicResult = { subject: string; topic: string; score: number; maximum: number; correct: number; incorrect: number; unanswered: number };
function topicResults(questions: Questions, answers: string[][]) {
  const tags = new Map<string, TopicResult>();
  questions.forEach((question, index) => {
    if (!question.subject && !question.topic) return;
    const subject = question.subject ?? '';
    const topic = question.topic ?? '';
    const key = JSON.stringify([subject.toLowerCase(), topic.toLowerCase()]);
    const row = tags.get(key) ?? { subject, topic, score: 0, maximum: 0, correct: 0, incorrect: 0, unanswered: 0 };
    const result = scoreQuestion(question, answers[index]);
    row.score += result.points;
    row.maximum += question.marks;
    if (result.status === 'Correct') row.correct++;
    else if (result.status === 'Incorrect') row.incorrect++;
    else row.unanswered++;
    tags.set(key, row);
  });
  return [...tags.values()];
}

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
const editLeadMs = 5 * 60 * 1000;
function scoreQuestion(q: Questions[number], values: string[] = []) {
  const response = values.map(v => v.trim()).filter(Boolean);
  if (!response.length) return { response, status: 'Unanswered', points: 0 };
  const correct = q.type === 'Text'
    ? response.length === 1 && q.key.some(v => v.toLowerCase() === response[0].toLowerCase())
    : q.type === 'Number'
      ? response.length === 1 && q.key.some(v => Number(v) === Number(response[0]))
      : response.length === q.key.length && q.key.every(v => response.includes(v));
  return { response, status: correct ? 'Correct' : 'Incorrect', points: correct ? q.marks : -q.penalty };
}
function grade(questions: Questions, values: string[][]) {
  return questions.reduce((total, question, index) => total + scoreQuestion(question, values[index]).points, 0);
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
    this.timer=setInterval(()=>this.expire().catch(error=>logBackgroundError('exam_deadline_failed',error)),5000);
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
  private async bankAccess(req: Request) {
    const actor = await auth(req);
    if (actor.role !== 'FACULTY' || !actor.memberId || !actor.tenantId) throw new ForbiddenException();
    const org = await db.tenant.findUniqueOrThrow({ where: { id: actor.tenantId } });
    if (!org.testsEnabled && !org.examsEnabled) throw new ForbiddenException();
    return actor.memberId;
  }

  @Get('defaults')
  async defaults(@Req() req: Request) {
    const actor = await auth(req);
    if (actor.role !== 'FACULTY' || !actor.tenantId) throw new ForbiddenException();
    const org = await db.tenant.findUniqueOrThrow({ where: { id: actor.tenantId },
      select: { instituteType: true, examsEnabled: true, testsEnabled: true } });
    if (!org.examsEnabled && !org.testsEnabled) throw new ForbiddenException();
    if (!org.instituteType) return { instituteType: null, templates: [] };
    const templates = await db.instituteDefault.findMany({
      where: { tenantId: actor.tenantId, kind: 'TEST', subject: { in: subjectNames(org.instituteType) } },
      select: { id: true, name: true, subject: true, marks: true, penalty: true },
      orderBy: [{ subject: 'asc' }, { name: 'asc' }],
      take: 40,
    });
    return { instituteType: org.instituteType, templates };
  }

  @Get('bank')
  async bank(@Req() req: Request, @Query('search') search: unknown) {
    const memberId = await this.bankAccess(req);
    const term = parse(z.string().trim().max(100).optional(), search);
    return db.savedQuestion.findMany({
      where: { memberId, ...(term ? { prompt: { contains: term } } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, question: true },
      take: 50,
    });
  }

  @Post('bank')
  async saveToBank(@Req() req: Request, @Body() body: unknown) {
    const memberId = await this.bankAccess(req);
    const actor = await auth(req);
    const item = parse(question, body);
    return db.$transaction(async tx => {
      await lock(tx, actor.tenantId!);
      await requirePlanFeature(tx, actor.tenantId!, 'ONLINE_TESTS');
      return tx.savedQuestion.create({
        data: { memberId, prompt: item.prompt, question: item },
        select: { id: true },
      });
    });
  }

  @Delete('bank/:id')
  async removeFromBank(@Req() req: Request, @Param('id') id: string) {
    const memberId = await this.bankAccess(req);
    const actor = await auth(req);
    const removed = await db.$transaction(async tx => {
      await lock(tx, actor.tenantId!);
      await requirePlanFeature(tx, actor.tenantId!, 'ONLINE_TESTS');
      return tx.savedQuestion.deleteMany({ where: { id, memberId } });
    });
    if (!removed.count) throw new NotFoundException('Saved question not found.');
    return { removed: true };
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
    return db.tenant.findMany({select:{id:true,name:true,school:true,instituteType:true,examsEnabled:true,testsEnabled:true,examGift:true,examCredits:true}});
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
      await audit(tx,actor,x.id,'EXAM_SETTINGS:'+x.school+':'+x.examsEnabled+':'+x.testsEnabled+':'+(x.gift??''),
        { school: org.school, examsEnabled: org.examsEnabled, testsEnabled: org.testsEnabled, examGift: org.examGift },
        { school: x.school, examsEnabled: x.examsEnabled, testsEnabled: x.testsEnabled, examGift: x.gift ?? org.examGift });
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
      await requirePlanFeature(tx,tenantId,'ONLINE_TESTS');
      if(!(x.series ? org.examsEnabled : org.testsEnabled))throw new ForbiddenException();
      if(x.questions.some(q=>q.subject && ((org.instituteType==='JEE' && /^(botany|zoology|biology)$/i.test(q.subject)) || (org.instituteType==='NEET' && /^mathematics$/i.test(q.subject)))))
        throw new ConflictException('Question subject does not match this institute type.');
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
  @Patch(':id')
  async edit(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    const { tenantId, memberId } = actor;
    if (!tenantId || !memberId || actor.role !== 'FACULTY') throw new ForbiddenException();
    const x = parse(schedule, body);
    return db.$transaction(async tx => {
      const org = await lock(tx, tenantId);
      await requirePlanFeature(tx,tenantId,'ONLINE_TESTS');
      const paper = await tx.paper.findFirst({ where: {
        id, tenantId, author: actor.userId,
      } });
      if (!paper || !(paper.series ? org.examsEnabled : org.testsEnabled) ||
          !await tx.batch.findFirst({ where: { AND: [{ id: paper.batchId }, facultyBatches(tenantId, memberId)] }, select: { id: true } }))
        throw new ForbiddenException();
      if (x.batchId !== paper.batchId || x.series !== paper.series)
        throw new ConflictException('The group and exam series are fixed once scheduled.');
      if (paper.released || await tx.paperSeat.count({ where: { paperId: id, OR: [{ deadline: { not: null } }, { submitted: { not: null } }] } }))
        throw new ConflictException('A paper with an attempt or a released result cannot be edited.');
      const now = Date.now();
      if (Math.min(+paper.starts, Date.parse(x.starts)) - now <= editLeadMs)
        throw new ConflictException('Editing closes 5 minutes before the scheduled start. A new start time must also be more than 5 minutes away.');
      const group = { tenantId, batchId: paper.batchId, series: paper.series };
      if (await tx.paper.findFirst({ where: { ...group, id: { not: id }, OR: [{ title: x.title }, ...(x.series ? [{ released: true }] : [])] } }))
        throw new ConflictException('The paper title is already in use or the series has been released.');
      await tx.paper.update({ where: { id }, data: {
        title: x.title, minutes: x.minutes, questions: x.questions,
        starts: new Date(x.starts), ends: new Date(x.ends),
      } });
      const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
      await audit(tx, actor, tenantId, 'PAPER_EDITED:' + id,
        { title: paper.title, minutes: paper.minutes, starts: paper.starts.toISOString(),
          ends: paper.ends.toISOString(), questionsHash: fingerprint(paper.questions) },
        { title: x.title, minutes: x.minutes, starts: x.starts,
          ends: x.ends, questionsHash: fingerprint(x.questions) });
      return { id };
    });
  }

  private async correctionPaper(tx: Tx, actor: Awaited<ReturnType<typeof auth>>, id: string) {
    const { tenantId, memberId, role } = actor;
    if (!tenantId || !memberId || !['ADMIN', 'FACULTY'].includes(role)) throw new ForbiddenException();
    const paper = await tx.paper.findFirst({ where: { id, tenantId } });
    if (!paper || (role === 'FACULTY' && (paper.author !== actor.userId ||
      !await tx.batch.findFirst({ where: { AND: [{ id: paper.batchId }, facultyBatches(tenantId, memberId)] }, select: { id: true } }))))
      throw new NotFoundException('Paper not found.');
    return paper;
  }

  @Get(':id/key-corrections')
  async correctionHistory(@Req() req: Request, @Param('id') id: string) {
    const actor = await auth(req);
    const paper = await this.correctionPaper(db, actor, id);
    const org = await db.tenant.findUniqueOrThrow({ where: { id: paper.tenantId } });
    if (!(paper.series ? org.examsEnabled : org.testsEnabled)) throw new ForbiddenException();
    return db.paperKeyCorrection.findMany({
      where: { paperId: id }, orderBy: { revision: 'desc' }, take: 50,
      select: { revision: true, questionIndex: true, previousKey: true, newKey: true, reason: true, actorName: true, changedCount: true, createdAt: true },
    });
  }

  @Post(':id/key-corrections')
  async correctKey(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    if (!actor.tenantId || !['ADMIN', 'FACULTY'].includes(actor.role)) throw new ForbiddenException();
    const tenantId = actor.tenantId;
    const input = parse(z.strictObject({
      revision: z.number().int().nonnegative(),
      questionIndex: z.number().int().min(0).max(149),
      key: z.array(z.string().trim().min(1).max(250)).min(1).max(8),
      reason: z.string().trim().min(5).max(500),
    }), body);

    return db.$transaction(async tx => {
      const org = await lock(tx, tenantId);
      await requirePlanFeature(tx, tenantId, 'ONLINE_TESTS');
      const paper = await this.correctionPaper(tx, actor, id);
      if (!(paper.series ? org.examsEnabled : org.testsEnabled)) throw new ForbiddenException();
      if (paper.keyRevision !== input.revision) throw new ConflictException('The answer key changed. Reload the paper and review the latest key.');
      if (+paper.ends > Date.now() || await tx.paperSeat.count({ where: { paperId: id, deadline: { not: null }, submitted: null } }))
        throw new ConflictException('Wait for the paper window to close and all active attempts to finish.');

      const questions = paper.questions as Questions;
      const original = questions[input.questionIndex];
      if (!original) throw new NotFoundException('Question not found.');
      const updated = parse(question, { ...original, key: input.key });
      const normalized = (key: string[]) => key.map(value =>
        original.type === 'Number' ? String(Number(value)) : original.type === 'Text' ? value.toLowerCase() : value
      ).sort();
      const keys = normalized(updated.key);
      if (new Set(keys).size !== keys.length) throw new ConflictException('Enter distinct correct answers.');
      if (JSON.stringify(keys) === JSON.stringify(normalized(original.key))) throw new ConflictException('Choose a different answer key.');

      questions[input.questionIndex] = updated;
      const seats = await tx.paperSeat.findMany({
        where: { paperId: id, submitted: { not: null } }, select: { studentId: true, answers: true, score: true },
      });
      const byScore = new Map<number, string[]>();
      let changedCount = 0;
      for (const seat of seats) {
        const score = grade(questions, (seat.answers ?? []) as string[][]);
        if (score === seat.score) continue;
        const ids = byScore.get(score) ?? [];
        ids.push(seat.studentId);
        byScore.set(score, ids);
        changedCount++;
      }
      for (const [score, ids] of byScore) {
        for (let offset = 0; offset < ids.length; offset += 250) {
          await tx.paperSeat.updateMany({ where: { paperId: id, studentId: { in: ids.slice(offset, offset + 250) } }, data: { score } });
        }
      }
      const revision = paper.keyRevision + 1;
      await tx.paper.update({ where: { id }, data: { questions, keyRevision: revision } });
      await tx.paperKeyCorrection.create({ data: {
        paperId: id, revision, questionIndex: input.questionIndex, previousKey: original.key,
        newKey: updated.key, reason: input.reason, actorId: actor.userId, actorName: actor.name, changedCount,
      } });
      await audit(tx, actor, tenantId, 'PAPER_KEY_CORRECTED:' + id + ':' + revision,
        { questionIndex: input.questionIndex, key: original.key, revision: paper.keyRevision },
        { questionIndex: input.questionIndex, key: updated.key, revision });
      return { changedCount, revision };
    }, { timeout: 30000 });
  }

  @Get(':id/submissions/:studentId')
  async review(@Req() req: Request, @Param('id') id: string, @Param('studentId') studentId: string) {
    const actor = await auth(req);
    if (!actor.tenantId || !['ADMIN', 'FACULTY', 'STUDENT'].includes(actor.role)) throw new ForbiddenException();
    const student = await db.student.findFirst({ where: { AND: [scope(actor), { id: studentId }] },
      select: { member: { select: { user: { select: { name: true } } } } } });
    if (!student) throw new NotFoundException('Submitted attempt not found.');
    const org = await db.tenant.findUniqueOrThrow({ where: { id: actor.tenantId } });
    const seat = await db.paperSeat.findFirst({
      where: { paperId: id, studentId, submitted: { not: null }, paper: { tenantId: actor.tenantId, ...(actor.role === 'FACULTY' ? { author: actor.userId } : {}) } },
      select: {
        submitted: true, score: true, answers: true,
        paper: { select: { title: true, questions: true, series: true, ends: true, released: true } },
      },
    });
    if (!seat || !(seat.paper.series ? org.examsEnabled : org.testsEnabled))
      throw new NotFoundException('Submitted attempt not found.');
    if (actor.role === 'STUDENT' && (Date.now() < +seat.paper.ends || (seat.paper.series && !seat.paper.released)))
      throw new ForbiddenException('Answer sheet is available after the paper closes and its results are released.');
    const values = (seat.answers ?? []) as string[][];
    return {
      title: seat.paper.title, name: student.member.user.name, submitted: seat.submitted, score: seat.score,
      questions: (seat.paper.questions as Questions).map((question, index) => ({ ...question, ...scoreQuestion(question, values[index]) })),
    };
  }

  private async performanceRows(actor: Awaited<ReturnType<typeof auth>>, detailed = false) {
    const tenantId = actor.tenantId!;
    const org = await db.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const students = await db.student.findMany({
      where: scope(actor),
      select: { id: true, enrollment: true, batch: { select: { id: true, name: true, program: true } },
        member: { select: { user: { select: { name: true } } } } },
    });
    const ids = students.map(student => student.id);
    const submitted = { submitted: { not: null }, score: { not: null } };
    const closed = { ends: { lte: new Date() } };
    const seatScope = { studentId: { in: ids } };
    const submittedSeats = { ...seatScope, ...submitted };
    const papers = ids.length ? await db.paper.findMany({
      where: { tenantId, ...closed, OR: [
        ...(org.testsEnabled ? [{ series: '', seats: { some: submittedSeats } }] : []),
        ...(org.examsEnabled ? [{ series: { not: '' }, released: true,
          seats: { some: detailed ? seatScope : submittedSeats } }] : []),
      ] },
      select: { id: true, batchId: true, title: true, series: true, ends: true, questions: true,
        seats: { where: detailed ? seatScope : submittedSeats, select: { studentId: true, score: true, submitted: true, ...(detailed ? { answers: true } : {}) } } },
      orderBy: [{ ends: 'asc' }, { id: 'asc' }],
    }) : [];

    type Point = { id: string; title: string; series: string; date: Date; score: number; maximum: number; topics?: TopicResult[] };
    type ExamSeries = Point & { subjects: (Point & { absent: boolean })[] };
    const byStudent = new Map(students.map(student => [student.id, { submitted: [] as Point[],
      tests: [] as Point[], exams: new Map<string, ExamSeries>() }]));
    for (const paper of papers) {
      const maximum = (paper.questions as Questions).reduce((sum, question) => sum + question.marks, 0);
      for (const seat of paper.seats) {
        const records = byStudent.get(seat.studentId);
        if (!records) continue;
        const absent = seat.submitted === null || seat.score === null;
        const point = { id: paper.id, title: paper.title, series: paper.series, date: paper.ends,
          score: seat.score ?? 0, maximum };
        if (!absent) records.submitted.push(point);
        if (!detailed) continue;
        const withTopics = { ...point, topics: absent ? [] : topicResults(paper.questions as Questions, (seat.answers ?? []) as string[][]) };
        if (!paper.series) {
          if (!absent) records.tests.push(withTopics);
          continue;
        }
        const key = JSON.stringify([paper.batchId, paper.series]);
        const series = records.exams.get(key) ?? {
          id: paper.id, title: paper.series, series: paper.series, date: paper.ends, score: 0, maximum: 0, subjects: [],
        };
        series.score += point.score;
        series.maximum += point.maximum;
        series.date = paper.ends;
        series.subjects.push({ ...withTopics, absent });
        records.exams.set(key, series);
      }
    }
    return students.map(student => {
      const records = byStudent.get(student.id)!;
      const points = records.submitted;
      return {
        id: student.id, name: student.member.user.name, enrollment: student.enrollment, batch: student.batch,
        attempted: points.length, score: points.reduce((sum, point) => sum + point.score, 0),
        maximum: points.reduce((sum, point) => sum + point.maximum, 0), recent: points.slice(-12),
        ...(detailed ? {
          tests: records.tests,
          exams: [...records.exams.values()].sort((a,b) => +a.date - +b.date || a.id.localeCompare(b.id)),
        } : {}),
      };
    });
  }

  @Get('progress')
  async progress(@Req() req: Request) {
    const actor = await auth(req);
    if (!actor.tenantId || !['STUDENT', 'PARENT'].includes(actor.role)) throw new ForbiddenException();
    return this.performanceRows(actor, true);
  }

  @Get('rankings')
  async rankings(@Req() req: Request) {
    const actor = await auth(req);
    if (!actor.tenantId || actor.role !== 'ADMIN') throw new ForbiddenException();
    const rows = await this.performanceRows(actor);
    const compare = (left: {score: number; maximum: number}, right: {score: number; maximum: number}) => {
      if (!left.maximum || !right.maximum) return Number(!left.maximum) - Number(!right.maximum);
      const diff = BigInt(right.score) * BigInt(left.maximum) - BigInt(left.score) * BigInt(right.maximum);
      return diff > BigInt(0) ? 1 : diff < BigInt(0) ? -1 : 0;
    };
    rows.sort((a, b) => compare(a, b) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    let rank = 0;
    return rows.map(({ recent, ...row }, index) => {
      if (row.maximum && (!index || compare(row, rows[index - 1]) !== 0)) rank = index + 1;
      return { ...row, rank: row.maximum ? rank : null };
    });
  }

  @Get('results')
  async results(@Req() req: Request) {
    return this.readPapers(await auth(req), true);
  }

  @Get()
  async list(@Req() req: Request) {
    return this.readPapers(await auth(req), false);
  }

  private async readPapers(actor: Awaited<ReturnType<typeof auth>>, results: boolean) {
    const tenantId=actor.tenantId;
    const now = new Date();
    if(!tenantId || !['ADMIN','FACULTY','STUDENT','PARENT'].includes(actor.role))throw new ForbiddenException();
    const org=await db.tenant.findUniqueOrThrow({where:{id:tenantId}});
    const staff=['FACULTY','ADMIN'].includes(actor.role);
    const students=await db.student.findMany({where:scope(actor),select:{id:true,batchId:true,member:{select:{user:{select:{name:true}}}}}});
    const names=new Map(students.map(s=>[s.id,s.member.user.name]));
    const ids=students.map(s=>s.id);
    const publishedOnly = results && !staff;
    const papers = await db.paper.findMany({
      where: {
        tenantId,
        ...(actor.role === 'FACULTY' ? { author: actor.userId } : {}),
        ...(results ? { ends: { lte: now } } : {}),
        OR: [
          ...(org.examsEnabled ? [{ series: { not: '' }, ...(publishedOnly ? { released: true } : {}) }] : []),
          ...(org.testsEnabled ? [{ series: '' }] : []),
        ],
        ...(actor.role === 'ADMIN' ? {} : { seats: { some: { studentId: { in: ids } } } }),
      },
      orderBy: [{ starts: 'desc' }, { id: 'asc' }],
      include: { seats: { where: { studentId: { in: ids } }, select: { studentId: true, submitted: true, deadline: true, score: true } } },
    });
    const batches = actor.role === 'FACULTY' && !results && actor.memberId
      ? await db.batch.findMany({
          where: facultyBatches(tenantId, actor.memberId),
          select: { id: true, name: true, program: true },
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
        })
      : undefined;
    return {
      batches,
      enabled: org.examsEnabled || org.testsEnabled, examsEnabled: org.examsEnabled, testsEnabled: org.testsEnabled, school: org.school,
      gift: staff && !results ? org.examGift : undefined, balance: staff && !results ? org.examCredits : undefined,
      available: staff && !results ? org.examCredits - await reserved(db, tenantId) : undefined,
      onlineTestsAvailable: await planFeatureAvailable(db, tenantId, 'ONLINE_TESTS'),
      papers: papers.map(({questions, seats, ...paper}) => ({
        ...paper,
        canCorrectKey: !results && staff,
        editUntil: !results && actor.role === 'FACULTY' && !paper.released ? new Date(+paper.starts - editLeadMs) : undefined,
        questions: staff && !results ? questions : undefined,
        maximum: (questions as Questions).reduce((sum, question) => sum + question.marks, 0),
        seats: seats.map(seat => ({
          ...seat, name: names.get(seat.studentId),
          score: staff || (+paper.ends <= +now && (!paper.series || paper.released)) ? seat.score : null,
        })),
      })),
    };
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
      // A downgrade blocks new attempts immediately. Learners who already started
      // can still save and submit, so their work is not lost mid-paper.
      if (x.action === 'start' && !seat.deadline) await requirePlanFeature(tx, tenantId, 'ONLINE_TESTS');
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
      return {deadline,answers:values,questions:(paper.questions as Questions).map(({key,subject,topic,...q})=>q)};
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
      if(changed.count)await audit(tx,actor,tenantId,'SERIES_RELEASED:'+id,
        { released: false, series: paper.series, batchId: paper.batchId },
        { released: true, series: paper.series, batchId: paper.batchId });
      return changed;
    });
  }
}

