import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db } from './access';
import { audit } from './controller-utils';
import { validate } from './validation';

const idInput = z.string().min(1).max(191);
const dateInput = z.string().regex(/^(?:19[7-9]\d|20\d\d|21\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
  .refine(value => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value,
    'Enter a real calendar date.');
const expectedTime = z.string().datetime({ offset: true }).nullable();
const common = { startedOn: dateInput, evidenceReference: z.string().trim().min(8).max(120),
  reason: z.string().trim().min(20).max(500) };
const correction = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('period'), recordId: idInput, expectedStartedAt: expectedTime,
    expectedEndedAt: expectedTime, endedOn: dateInput.nullable(), ...common }),
  z.strictObject({ kind: z.literal('missing-period'), recordId: idInput, ...common }),
]);
type Client = Prisma.TransactionClient;
const midnightIst = (date: string) => new Date(`${date}T00:00:00+05:30`);
const sameTime = (a: Date | null, b: Date | null) => a === null ? b === null : b !== null && +a === +b;

async function lockStudent(tx: Client, tenantId: string, studentId: string) {
  const locked = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM Student WHERE tenantId = ${tenantId} AND id = ${studentId} FOR UPDATE`;
  if (!locked.length) throw new NotFoundException('Student unavailable in this academy.');
}

@Controller('company/pricing')
export class PricingCorrectionController {
  @Post('enrollment-corrections/:tenantId')
  async correct(@Req() req: Request, @Param('tenantId') rawTenantId: string, @Body() rawBody: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM' || actor.tenantId !== null) throw new ForbiddenException();
    const tenantId = validate(idInput, rawTenantId);
    const input = validate(correction, rawBody);
    const started = midnightIst(input.startedOn);
    const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    if (input.startedOn > todayIst || input.kind === 'period' && input.endedOn && input.endedOn > todayIst)
      throw new BadRequestException('Correction dates cannot be in the future.');
    const ended = input.kind === 'period' && input.endedOn ? midnightIst(input.endedOn) : null;
    if (ended && ended < started) throw new BadRequestException('Withdrawal date must be on or after admission date.');
    return db.$transaction(async tx => {
      if (input.kind === 'period') {
        const initial = await tx.enrollmentPeriod.findFirst({ where: { id: input.recordId, tenantId }, select: { studentId: true } });
        if (!initial) throw new NotFoundException('Enrollment period unavailable in this academy.');
        await lockStudent(tx, tenantId, initial.studentId);
        const row = await tx.enrollmentPeriod.findFirst({ where: { id: input.recordId, tenantId },
          select: { id: true, studentId: true, started: true, ended: true, student: { select: { deactivatedAt: true } } } });
        if (!row || row.studentId !== initial.studentId) throw new ConflictException('Enrollment changed. Refresh the quote.');
        const expectedStart = input.expectedStartedAt ? new Date(input.expectedStartedAt) : null;
        const expectedEnd = input.expectedEndedAt ? new Date(input.expectedEndedAt) : null;
        if (!sameTime(row.started, expectedStart) || !sameTime(row.ended, expectedEnd))
          throw new ConflictException('Enrollment changed. Refresh the quote.');
        if (row.started !== null && (row.ended !== null || row.student.deactivatedAt === null))
          throw new ConflictException('This period is no longer a quote history issue.');
        if (row.ended !== null && ended === null) throw new BadRequestException('Keep the recorded withdrawal date.');
        if (row.student.deactivatedAt === null && row.ended === null && ended !== null)
          throw new BadRequestException('An active student needs an open enrollment period.');
        if (row.student.deactivatedAt !== null && (ended === null || ended > row.student.deactivatedAt))
          throw new BadRequestException('An inactive student needs a withdrawal date no later than deactivation.');
        const others = await tx.enrollmentPeriod.findMany({ where: { tenantId, studentId: row.studentId, id: { not: row.id } },
          select: { started: true, ended: true } });
        if (others.some(other => other.started === null ||
          (ended === null || other.started < ended) && (other.ended === null || other.ended > started) && (ended === null || ended > started)))
          throw new ConflictException('Another enrollment period overlaps or needs review.');
        await tx.enrollmentPeriod.update({ where: { id: row.id }, data: { started, ended } });
        await audit(tx, actor, tenantId, 'ENROLLMENT_HISTORY_CORRECTED:' + row.id,
          { studentId: row.studentId, started: row.started, ended: row.ended },
          { studentId: row.studentId, started, ended, evidenceReference: input.evidenceReference, reason: input.reason });
        return { ok: true };
      }
      await lockStudent(tx, tenantId, input.recordId);
      const student = await tx.student.findFirst({ where: { id: input.recordId, tenantId },
        select: { id: true, batchId: true, deactivatedAt: true, history: { select: { started: true, ended: true } } } });
      if (!student || student.deactivatedAt !== null || student.history.some(row => row.ended === null))
        throw new ConflictException('Student status changed. Refresh the quote.');
      if (student.history.some(row => row.started === null || row.ended! > started))
        throw new ConflictException('Earlier enrollment history overlaps or needs review.');
      await tx.enrollmentPeriod.create({ data: { tenantId, studentId: student.id, batchId: student.batchId, started } });
      await audit(tx, actor, tenantId, 'ENROLLMENT_PERIOD_RESTORED:' + student.id,
        { openPeriod: false }, { openPeriod: true, started, evidenceReference: input.evidenceReference, reason: input.reason });
      return { ok: true };
    }, { isolationLevel: 'Serializable', timeout: 15_000 });
  }
}
