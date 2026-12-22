import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { auth, db, mobile } from './access';
import { authDigest } from './security';
import { validate } from './validation';
import { openDraft, sealDraft } from './admission-draft-crypto';

export const toPaise = (amount: string) => {
  if (!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(amount)) throw new BadRequestException('Enter a valid amount in rupees.');
  const [rupees, fraction = ''] = amount.split('.');
  return Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
};
export const discountMobileHash = (tenantId: string, phone: string) => authDigest('admission-discount', tenantId, phone);
const draftBody = z.strictObject({ draft: z.string().max(160000) });
function checkedDraft(value: string) {
  let result: unknown;
  try { result = JSON.parse(value); } catch { throw new BadRequestException('Invalid admission draft.'); }
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw new BadRequestException('Invalid admission draft.');
  return result;
}

@Controller('admission-discounts')
export class AdmissionDiscounts {
  @Get()
  async list(@Req() req: Request) {
    const actor = await auth(req);
    if (!actor.tenantId || !actor.memberId || !['ADMIN', 'STAFF'].includes(actor.role)) throw new ForbiddenException();
    if (actor.role === 'STAFF' && !await db.membership.findFirst({ where: { id: actor.memberId, tenantId: actor.tenantId, canAdmit: true }, select: { id: true } })) throw new ForbiddenException();
    const rows = await db.admissionDiscountRequest.findMany({
      where: { tenantId: actor.tenantId, ...(actor.role === 'STAFF' ? { requesterId: actor.userId } : { status: 'PENDING' }) },
      orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, requesterId: true, batchId: true, listFeePaise: true, discountPaise: true, reason: true, status: true, createdAt: true, expiresAt: true, studentId: true },
    });
    const names = await db.user.findMany({ where: { id: { in: [...new Set(rows.map(row => row.requesterId))] }, memberships: { some: { tenantId: actor.tenantId, role: 'STAFF' } } }, select: { id: true, name: true } });
    const batches = await db.batch.findMany({ where: { tenantId: actor.tenantId, id: { in: [...new Set(rows.map(row => row.batchId))] } }, select: { id: true, name: true } });
    const byId = new Map(names.map(user => [user.id, user.name]));
    const batchNames = new Map(batches.map(batch => [batch.id, batch.name]));
    return rows.map(({ requesterId, ...row }) => ({ ...row, requestedBy: byId.get(requesterId) ?? 'Staff member', batchName: batchNames.get(row.batchId) ?? 'Batch' }));
  }
  @Post()
  async request(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'STAFF' || !actor.tenantId || !actor.memberId || !await db.membership.findFirst({ where: { id: actor.memberId, tenantId: actor.tenantId, canAdmit: true }, select: { id: true } })) throw new ForbiddenException();
    const x = validate(z.strictObject({ batchId: z.string().min(1).max(191), studentMobile: mobile,
      amount: z.string(), reason: z.string().trim().min(5).max(200), draft: z.string().max(160000).optional() }), body);
    const discountPaise = toPaise(x.amount);
    const batch = await db.batch.findFirst({ where: { id: x.batchId, tenantId: actor.tenantId }, select: { program: true } });
    if (!batch) throw new BadRequestException('Choose a batch in your academy.');
    const program = await db.program.findUnique({ where: { tenantId_name: { tenantId: actor.tenantId, name: batch.program } }, select: { standardFeePaise: true } });
    const listFeePaise = program?.standardFeePaise;
    if (!listFeePaise) throw new ConflictException('Set the program standard fee first.');
    if (discountPaise <= 0 || discountPaise >= listFeePaise) throw new BadRequestException('Discount must be greater than zero and below the program fee.');
    return db.$transaction(async tx => {
      const id = randomUUID();
      const result = await tx.admissionDiscountRequest.create({ data: { id, tenantId: actor.tenantId!, requesterId: actor.userId,
        batchId: x.batchId, studentMobileHash: discountMobileHash(actor.tenantId!, x.studentMobile),
        listFeePaise, discountPaise, reason: x.reason, draftPayload: x.draft ? sealDraft(actor.tenantId!, id, checkedDraft(x.draft)) : undefined,
        expiresAt: new Date(Date.now() + 7 * 86400000) }, select: { id: true, status: true } });
      await tx.auditEvent.create({ data: { tenantId: actor.tenantId!, actorId: actor.userId, action: 'ADMISSION_DISCOUNT_REQUESTED:' + result.id } });
      return result;
    });
  }
  @Get(':id/draft') async getDraft(@Req() req: Request, @Param('id') id: string) {
    const actor = await auth(req);
    if (actor.role !== 'STAFF' || !actor.tenantId || !actor.memberId || !await db.membership.findFirst({ where: { id: actor.memberId, tenantId: actor.tenantId, canAdmit: true }, select: { id: true } })) throw new ForbiddenException();
    const row = await db.admissionDiscountRequest.findFirst({ where: { id, tenantId: actor.tenantId, requesterId: actor.userId, status: { not: 'CONSUMED' } },
      select: { draftPayload: true, discountPaise: true, status: true, expiresAt: true } });
    if (!row) throw new ConflictException('Admission draft unavailable.');
    return { draft: row.draftPayload ? openDraft(actor.tenantId, id, row.draftPayload) : {}, discountPaise: row.discountPaise, status: row.status, expiresAt: row.expiresAt };
  }
  @Patch(':id/draft') async saveDraft(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'STAFF' || !actor.tenantId || !actor.memberId || !await db.membership.findFirst({ where: { id: actor.memberId, tenantId: actor.tenantId, canAdmit: true }, select: { id: true } })) throw new ForbiddenException();
    const { draft } = validate(draftBody, body);
    const changed = await db.admissionDiscountRequest.updateMany({ where: { id, tenantId: actor.tenantId, requesterId: actor.userId, status: { in: ['PENDING','APPROVED'] } },
      data: { draftPayload: sealDraft(actor.tenantId, id, checkedDraft(draft)) } });
    if (!changed.count) throw new ConflictException('Admission draft unavailable.');
    return { saved: true };
  }
  @Post(':id/decision')
  async decide(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'ADMIN' || !actor.tenantId) throw new ForbiddenException();
    const tenantId = actor.tenantId;
    const { approve, amount } = validate(z.strictObject({ approve: z.boolean(), amount: z.string().optional() }), body);
    const status = approve ? 'APPROVED' : 'REJECTED';
    return db.$transaction(async tx => {
      const current = await tx.admissionDiscountRequest.findFirst({ where: { id, tenantId, status: 'PENDING', expiresAt: { gt: new Date() } }, select: { listFeePaise: true, discountPaise: true } });
      if (!current) throw new ConflictException('Request unavailable or already decided.');
      const discountPaise = amount ? toPaise(amount) : current.discountPaise;
      if (approve && (discountPaise <= 0 || discountPaise >= current.listFeePaise)) throw new BadRequestException('Discount must be greater than zero and below the program fee.');
      const changed = await tx.admissionDiscountRequest.updateMany({ where: { id, tenantId, status: 'PENDING', expiresAt: { gt: new Date() } },
        data: { status, discountPaise, approverId: actor.userId, decidedAt: new Date() } });
      if (!changed.count) throw new ConflictException('Request unavailable or already decided.');
      await tx.auditEvent.create({ data: { tenantId, actorId: actor.userId, action: `ADMISSION_DISCOUNT_${status}:${id}:${current.discountPaise}->${discountPaise}` } });
      return { id, status, discountPaise };
    });
  }
}
