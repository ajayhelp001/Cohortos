import { BadRequestException, Body, ConflictException, Controller, Get, Param, Post, Req, NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db } from '../access';
import { admin, audit, parse } from '../controller-utils';
import { requirePlanFeature } from '../plan-entitlements';
const importInput = z.strictObject({
 exam: z.string().trim().min(3).max(120),
 csv: z.string().max(65000),
 confirmed: z.boolean(),
});
const correction = z.strictObject({
 resultId: z.string().max(191),
 previousScore: z.number().int(),
 previousMaximum: z.number().int(),
 score: z.number().int().min(0).max(9999999),
 maximum: z.number().int().min(1).max(9999999),
 reason: z.string().trim().min(5).max(60),
}).refine(x => x.score <= x.maximum, { message: 'Score exceeds maximum.' });
const correctionPrefix = (id: string) => 'RESULT_CORRECTED:' + id + ':';

@Controller('results')
export class ResultsController {
 @Post('import')
 async importResults(@Req() req: Request, @Body() body: unknown) {
  const actor = await auth(req), tenantId = admin(actor), input = parse(importInput, body);
  await requirePlanFeature(db, tenantId, 'RESULTS');
  const [header, ...lines] = input.csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (header.toLowerCase().replace(/ /g, '') !== 'studentid,score,maximum' || !lines.length || lines.length > 500)
   throw new BadRequestException('Use studentId,score,maximum and include 1 to 500 rows.');
  return db.$transaction(async tx => {
   if (input.confirmed) await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
   const seen = new Set<string>();
   const rows = [];
   const candidates = lines.map((line, index) => {
    const [rawCode, rawScore, rawMaximum, ...extra] = line.split(',').map(value => value.trim());
    return { row: index + 2, code: rawCode.toUpperCase(), rawScore, rawMaximum, extra };
   });
   const identities = await tx.publicIdentity.findMany({
    where: { tenantId, kind: 'EID', code: { in: candidates.map(r => r.code) } },
    select: { code: true, memberId: true },
   });
   const students = await tx.student.findMany({
    where: { tenantId, deactivatedAt: null, memberId: { in: identities.flatMap(i => i.memberId ? [i.memberId] : []) } },
    select: { id: true, memberId: true },
   });
   const byMember = new Map(students.map(student => [student.memberId, student.id]));
   const byCode = new Map(identities.map(identity => [identity.code.toUpperCase(), byMember.get(identity.memberId ?? '')]));
   const existing = await tx.examResult.findMany({
    where: { tenantId, exam: input.exam, studentId: { in: students.map(student => student.id) } },
    select: { studentId: true },
   });
   const published = new Set(existing.map(result => result.studentId));
   for (const {row, code, rawScore, rawMaximum, extra} of candidates) {
    const studentId = byCode.get(code), score = Number(rawScore), maximum = Number(rawMaximum);
    let error = '';
    if (!studentId) error = 'Active student ID not found.';
    else if (seen.has(code)) error = 'Duplicate student in file.';
    else if (published.has(studentId)) error = 'Result already published for this exam.';
    else if (extra.length || !/^\d{1,7}$/.test(rawScore ?? '') || !/^\d{1,7}$/.test(rawMaximum ?? '') || maximum < 1 || score > maximum)
      error = 'Enter whole marks between zero and the maximum.';
    seen.add(code);
    rows.push({ row, code, studentId, score, maximum, error });
   }
   if (!input.confirmed) return { rows: rows.map(({studentId, ...row}) => row) };
   if (rows.some(row => row.error)) throw new ConflictException('Resolve all row errors before publishing.');
   const publishedAt = new Date();
   const result = await tx.examResult.createMany({data:rows.map(row => ({
     tenantId, studentId: row.studentId!, exam: input.exam, score: row.score, maximum: row.maximum, publishedAt,
   }))});
   await audit(tx, actor, tenantId, 'RESULT_IMPORT_PUBLISHED:'+result.count);
   return { count: result.count };
  });
 }
 @Get('students/:studentId')
 async student(@Req() req:Request,@Param('studentId') studentId:string){
  const a=await auth(req),tenantId=admin(a);
  await requirePlanFeature(db, tenantId, 'RESULTS');
  const student=await db.student.findFirst({where:{tenantId,id:studentId,deactivatedAt:null},select:{id:true}});
  if(!student)throw new NotFoundException();
  return db.examResult.findMany({where:{tenantId,studentId},orderBy:{publishedAt:'desc'},select:{id:true,exam:true,score:true,maximum:true,publishedAt:true}});
 }
 @Post('correct')
 async correct(@Req() req: Request, @Body() body: unknown) {
  const actor = await auth(req), tenantId = admin(actor), input = parse(correction, body);
  await requirePlanFeature(db, tenantId, 'RESULTS');
  return db.$transaction(async tx => {
   await tx.$queryRaw`SELECT id FROM ExamResult WHERE tenantId=${tenantId} AND id=${input.resultId} FOR UPDATE`;
   const current = await tx.examResult.findFirst({
    where: { tenantId, id: input.resultId, student: { deactivatedAt: null } },
   });
   if (!current) throw new NotFoundException('Result unavailable.');
   if (input.score === current.score && input.maximum === current.maximum)
    throw new ConflictException('Change the marks before saving.');
   const updated = await tx.examResult.updateMany({
    where: { tenantId, id: current.id, score: input.previousScore, maximum: input.previousMaximum },
    data: { score: input.score, maximum: input.maximum },
   });
   if (!updated.count) throw new ConflictException('This result changed. Reload before correcting it.');
   const marks = [current.score, current.maximum, input.score, input.maximum].join('/');
   await audit(tx, actor, tenantId, correctionPrefix(current.id) + marks + ':' + input.reason,
    { score: current.score, maximum: current.maximum }, { score: input.score, maximum: input.maximum });
   return { id: current.id };
  });
 }
 @Get(':id/history')
 async history(@Req() req: Request, @Param('id') id: string) {
  const tenantId = admin(await auth(req));
  await requirePlanFeature(db, tenantId, 'RESULTS');
  const result = await db.examResult.findFirst({ where: { tenantId, id }, select: { id: true } });
  if (!result) throw new NotFoundException('Result unavailable.');
  const prefix = correctionPrefix(result.id);
  const events = await db.auditEvent.findMany({
   where: { tenantId, action: { startsWith: prefix } },
   orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
   select: { id: true, action: true, createdAt: true },
  });
  return events.map(({ id, action, createdAt }) => {
   const value = action.slice(prefix.length), separator = value.indexOf(':');
   const [previousScore, previousMaximum, score, maximum] = value.slice(0, separator).split('/').map(Number);
   return { id, createdAt, previousScore, previousMaximum, score, maximum, reason: value.slice(separator + 1) };
  });
 }
}
