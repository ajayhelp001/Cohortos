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
  @Get('register')
  async list(@Req() req: Request, @Query() query: unknown) {
    const actor = await auth(req);
    return register(await requireRight(actor, 'fees.view'), query, actor.role === 'ADMIN');
  }

  @Post('revise')
  async revise(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const x = parse(revision, body);
    try {
      return await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM Installment WHERE tenantId=${tenantId} AND id=${x.installmentId} FOR UPDATE`;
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
        if (paise < paid) throw new BadRequestException('Amount cannot be less than payments received.');
        if (x.action === 'edit' && row.due === x.due && row.paise === paise)
          throw new BadRequestException('Change the due date or amount first.');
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
        await audit(tx, actor, tenantId, 'INSTALLMENT_' + x.action.toUpperCase() + ':' + log.id);
        return { version };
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
