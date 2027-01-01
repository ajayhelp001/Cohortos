import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  NotFoundException,
  Get,
  Query,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { register } from './register';
import { z } from 'zod';
import { auth, db, type Auth } from '../access';
import { admin, audit, parse } from '../controller-utils';
import { requireRight } from '../staff-permissions';
import { requireLockedPlanFeature, requirePlanFeature } from '../plan-entitlements';
import { can } from '../staff-permissions';
import { todayIST } from '../calendar';

const target = {
  version: z.number().int().nonnegative(),

  studentId: z.string().min(1).max(191),
  installmentId: z.string().min(1).max(191),
};
const amount = z.string().regex(/^\d{1,7}(\.\d{1,2})?$/),
  receipt = z.strictObject({
    ...target,
    amount,
    channel: z.enum(['CASH', 'UPI', 'BANK']),
    reference: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9_/-]{2,79}$/)
      .transform((s) => s.toUpperCase()),
    confirmed: z.literal(true),
  });
const correction = {
  ...target,
  reason: z.string().trim().min(1).max(200),
  confirmed: z.literal(true),
  expectedPaid: z.number().int().nonnegative(),
  offset: z.strictObject({ installmentId: z.string().min(1).max(191), version: z.number().int().nonnegative(), expectedPaid: z.number().int().nonnegative() }).optional(),
};
const revision = z.discriminatedUnion('action', [
  z.strictObject({ ...correction, action: z.literal('edit'), due: z.string().date(), amount }),
  z.strictObject({ ...correction, action: z.literal('delete') }),
]);
function toPaise(value: string) {
  const [whole, fraction = ''] = value.split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!paise) throw new BadRequestException('Enter a positive amount.');
  return paise;
}
async function financeTenant(actor: Auth) {
  return requireRight(actor, 'fees.collect');
}

@Controller('tuition')
export class TuitionController {
  @Get('program-report')
  async programReport(@Req() req: Request, @Query() query: unknown) {
    const actor = await auth(req);
    const tenantId = await requireRight(actor, 'fees.report');
    await requirePlanFeature(db, tenantId, 'FEES');
    const { period } = parse(z.object({ period: z.enum(['week', 'month']).default('week') }), query);
    const today = todayIST();
    const current = new Date(today + 'T00:00:00Z');
    const end = new Date(current);
    if (period === 'week') end.setUTCDate(end.getUTCDate() + (6 - ((end.getUTCDay() + 6) % 7)));
    else { end.setUTCMonth(end.getUTCMonth() + 1, 0); }
    const through = end.toISOString().slice(0, 10);
    const rows = await db.$queryRaw<Array<{ program: string; admissions: bigint; knownFeeAdmissions: bigint; programFee: bigint | null; discounts: bigint | null; netFee: bigint | null; scheduled: bigint | null; collected: bigint | null; overdue: bigint | null; duePeriod: bigint | null }>>`
      SELECT COALESCE(s.admissionProgram,'Unspecified') program, COUNT(*) admissions,
        SUM(IF(s.netFeePaise IS NULL,0,1)) knownFeeAdmissions,
        SUM(COALESCE(s.listFeePaise,0)) programFee, SUM(COALESCE(s.discountPaise,0)) discounts,
        SUM(COALESCE(s.netFeePaise,0)) netFee, SUM(COALESCE(f.scheduled,0)) scheduled,
        SUM(COALESCE(f.collected,0)) collected, SUM(COALESCE(f.overdue,0)) overdue,
        SUM(COALESCE(f.duePeriod,0)) duePeriod
      FROM Student s LEFT JOIN (
        SELECT i.studentId, SUM(i.paise) scheduled, SUM(COALESCE(p.collected,0)) collected,
          SUM(IF(i.due < ${today}, GREATEST(0,i.paise-COALESCE(p.collected,0)),0)) overdue,
          SUM(IF(i.due >= ${today} AND i.due <= ${through}, GREATEST(0,i.paise-COALESCE(p.collected,0)),0)) duePeriod
        FROM Installment i LEFT JOIN (
          SELECT installmentId,SUM(paise-refundedPaise) collected FROM TuitionPayment
          WHERE tenantId=${tenantId} GROUP BY installmentId
        ) p ON p.installmentId=i.id
        WHERE i.tenantId=${tenantId} AND i.archiveKey='' GROUP BY i.studentId
      ) f ON f.studentId=s.id WHERE s.tenantId=${tenantId}
      GROUP BY s.admissionProgram ORDER BY admissions DESC,program`;
    return { period, today, through, rows: rows.map(row => ({ program: row.program, admissions: Number(row.admissions), knownFeeAdmissions: Number(row.knownFeeAdmissions),
      programFee: Number(row.programFee), discounts: Number(row.discounts), netFee: Number(row.netFee),
      scheduled: Number(row.scheduled), collected: Number(row.collected), remaining: Number(row.scheduled) - Number(row.collected),
      overdue: Number(row.overdue), duePeriod: Number(row.duePeriod) })) };
  }
  @Get('register')
  async list(@Req() req: Request, @Query() query: unknown) {
    const actor = await auth(req);
    const tenantId = await requireRight(actor, 'fees.view');
    const exportRequested = new URL(req.url, 'http://localhost').searchParams.get('view') === 'export';
    if (exportRequested) await requirePlanFeature(db, tenantId, 'FEES');
    const allowExport = actor.role === 'ADMIN' || await can(actor, 'exports.request');
    const result = await register(tenantId, query, allowExport);
    if (exportRequested) await db.auditEvent.create({ data: { tenantId, actorId: actor.userId, action: 'FEE_REGISTER_EXPORTED' } });
    return result;
  }

  @Post('revise')
  async revise(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    const x = parse(revision, body);
    const tenantId = x.action === 'delete' ? admin(actor) : await requireRight(actor, 'fees.edit_plan');
    try {
      return await db.$transaction(async (tx) => {
        if (x.action !== 'delete') await requireLockedPlanFeature(tx, tenantId, 'FEES');
        await tx.$queryRaw`SELECT id FROM Student WHERE tenantId=${tenantId} AND id=${x.studentId} FOR UPDATE`;
        if (x.offset?.installmentId === x.installmentId) throw new BadRequestException('Choose another installment to balance this correction.');
        const lockedIds = [x.installmentId, ...(x.offset ? [x.offset.installmentId] : [])].sort();
        await tx.$queryRaw`SELECT id FROM Installment WHERE tenantId=${tenantId} AND id IN (${Prisma.join(lockedIds)}) ORDER BY id FOR UPDATE`;
        const row = await tx.installment.findFirst({
          where: {
            tenantId,
            id: x.installmentId,
            studentId: x.studentId,
            archiveKey: '',
            student: { deactivatedAt: null },
          },
          select: {
            id: true,
            version: true,
            due: true,
            paise: true,
            student: { select: { netFeePaise: true } },
            payments: { select: { paise: true, refundedPaise: true } },
          },
        });
        if (!row) throw new NotFoundException('Installment unavailable.');
        const paid = row.payments.reduce((sum, p) => sum + p.paise - p.refundedPaise, 0);
        if (row.version !== x.version || paid !== x.expectedPaid)
          throw new ConflictException('The installment changed. Refresh the profile before continuing.');
        if (x.action === 'delete' && row.payments.length)
          throw new ConflictException('An installment with payments cannot be deleted.');
        const paise = x.action === 'edit' ? toPaise(x.amount) : row.paise;
        if (x.action === 'edit' && actor.role === 'STAFF' && paise !== row.paise)
          throw new BadRequestException('Staff can reschedule an installment, but changing its amount requires Academy Admin.');
        if (paise < paid) throw new BadRequestException('Amount cannot be less than payments received.');
        if (x.action === 'edit' && row.due === x.due && row.paise === paise)
          throw new BadRequestException('Change the due date or amount first.');
        const delta = x.action === 'delete' ? -row.paise : paise - row.paise;
        if (delta && row.student.netFeePaise != null && !x.offset) throw new BadRequestException('Choose another installment to keep the student fee total balanced.');
        let offsetVersion: number | undefined;
        let offsetChange: { id: string; fromPaise: number; toPaise: number } | undefined;
        if (x.offset && delta) {
          const other = await tx.installment.findFirst({ where: { tenantId, id: x.offset.installmentId,
            studentId: x.studentId, archiveKey: '' }, select: { id: true, version: true, due: true, paise: true,
            payments: { select: { paise: true, refundedPaise: true } } } });
          if (!other) throw new NotFoundException('Balancing installment unavailable.');
          const otherPaid = other.payments.reduce((sum, p) => sum + p.paise - p.refundedPaise, 0);
          if (other.version !== x.offset.version || otherPaid !== x.offset.expectedPaid)
            throw new ConflictException('Balancing installment changed. Refresh before continuing.');
          const otherAmount = other.paise - delta;
          if (otherAmount <= 0 || otherAmount < otherPaid)
            throw new BadRequestException('Balancing installment would be below its received amount.');
          if (row.student.netFeePaise != null) {
            const all = await tx.installment.findMany({ where: { tenantId, studentId: x.studentId, archiveKey: '' }, select: { paise: true } });
            if (all.reduce((sum, item) => sum + item.paise, 0) !== row.student.netFeePaise)
              throw new ConflictException('The student fee schedule needs an administrator review before changing amounts.');
          }
          offsetVersion = other.version + 1;
          offsetChange = { id: other.id, fromPaise: other.paise, toPaise: otherAmount };
          await tx.installmentRevision.create({ data: { tenantId, installmentId: other.id, version: offsetVersion,
            previousDue: other.due, previousPaise: other.paise, actorId: actor.userId,
            reason: x.reason, action: 'edit' } });
          await tx.installment.update({ where: { tenantId_id: { tenantId, id: other.id } }, data: { paise: otherAmount, version: offsetVersion } });
        }
        const version = row.version + 1;
        const log = await tx.installmentRevision.create({
          data: {
            tenantId,
            installmentId: row.id,
            version,
            previousDue: row.due,
            previousPaise: row.paise,
            actorId: actor.userId,
            reason: x.reason,
            action: x.action,
          },
          select: { id: true },
        });
        await tx.installment.update({
          where: { tenantId_id: { tenantId, id: row.id } },
          data: { version, ...(x.action === 'edit' ? { due: x.due, paise } : { archiveKey: log.id }) },
        });
        await audit(tx, actor, tenantId, 'INSTALLMENT_' + x.action.toUpperCase() + ':' + log.id,
          { studentId: x.studentId, due: row.due, paise: row.paise,
            version: row.version, offset: offsetChange ? { id: offsetChange.id, paise: offsetChange.fromPaise } : null },
          { studentId: x.studentId, due: x.action === 'edit' ? x.due : null,
            paise: x.action === 'edit' ? paise : null, version,
            offset: offsetChange ? { id: offsetChange.id, paise: offsetChange.toPaise } : null,
            deleted: x.action === 'delete' });
        return { version, offsetVersion };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('Another installment already uses this due date.');
      throw e;
    }
  }
  @Post('manual')
  async manual(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    const tenantId = await financeTenant(actor);
    const x = parse(receipt, body);
    const paise = toPaise(x.amount);
    try {
      return await db.$transaction(async (tx) => {
        await requireLockedPlanFeature(tx, tenantId, 'FEES');
        // Serialize collections on this installment before reading its outstanding amount.
        await tx.$queryRaw`SELECT id FROM Installment WHERE tenantId=${tenantId} AND id=${x.installmentId} FOR UPDATE`;
        const row = await tx.installment.findFirst({
          where: {
            tenantId,
            id: x.installmentId,
            archiveKey: '',
            version: x.version,
            studentId: x.studentId,
            student: { deactivatedAt: null },
          },
          select: {
            due: true,
            paise: true,
            payments: { select: { paise: true, refundedPaise: true } },
            student: {
              select: {
                enrollment: true,
                admissionProgram: true,
                listFeePaise: true,
                discountPaise: true,
                netFeePaise: true,
                member: {
                  select: {
                    user: { select: { name: true } },
                    identities: { where: { kind: 'EID' }, select: { code: true } },
                  },
                },
              },
            },
          },
        });
        if (!row) throw new NotFoundException('Installment unavailable.');
        const balance = row.paise - row.payments.reduce((n, p) => n + p.paise - p.refundedPaise, 0);
        if (paise > balance)
          throw new ConflictException(
            'Payment exceeds the current balance. Refresh the student profile.',
          );
        // Counter and receipt snapshot commit together. A duplicate rolls both back.
        const issuer = await tx.tenant.update({
          where: { id: tenantId },
          data: { receiptCounter: { increment: 1 } },
          select: { receiptCounter: true, name: true },
        });
        const payment = await tx.tuitionPayment.create({
          data: {
            tenantId,
            installmentId: x.installmentId,
            paise,
            channel: x.channel,
            reference: x.reference,
            confirmedBy: actor.userId,
            receiptNumber: issuer.receiptCounter,
            issuer: issuer.name,
            studentName: row.student.member.user.name,
            studentCode: row.student.member.identities[0]?.code ?? row.student.enrollment,
            programName: row.student.admissionProgram,
            programFeePaise: row.student.listFeePaise,
            discountPaise: row.student.discountPaise,
            netFeePaise: row.student.netFeePaise,
            dueAtPayment: row.due,
            scheduledPaise: row.paise,
            remainingPaise: balance - paise,
          },
          select: { id: true },
        });
        await audit(tx, actor, tenantId, 'TUITION_MANUAL_CONFIRMED:' + payment.id);
        return { id: payment.id, receiptNumber: issuer.receiptCounter, remaining: balance - paise };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('This reference is already recorded. Check payment history.');
      throw e;
    }
  }
}
