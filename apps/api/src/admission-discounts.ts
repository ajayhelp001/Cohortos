import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { auth, db, mobile } from './access';
import { authDigest } from './security';
import { validate } from './validation';
import { openDraft, sealDraft } from './admission-draft-crypto';
import { admin } from './controller-utils';
import { can, requireRight, requireBatchRight, allowedBatches } from './staff-permissions';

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
function boundDraft(value: string, tenantId: string, batchId: string, mobileHash: string) {
  const draft = checkedDraft(value) as Record<string, unknown>;
  if (draft.batchId !== batchId || typeof draft.mobile !== 'string' || discountMobileHash(tenantId, draft.mobile) !== mobileHash)
    throw new BadRequestException('Saved admission must match the request batch and student mobile.');
  return draft;
}

@Controller('admission-discounts')
export class AdmissionDiscounts {
  @Get('report')
  async report(@Req() req: Request, @Query() query: unknown) {
    const tenantId = await requireRight(await auth(req), 'fees.report');
    const { month } = validate(z.strictObject({ month: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/) }), query);
    const [year, number] = month.split('-').map(Number);
    const from = new Date(Date.UTC(year, number - 1, 1) - 330 * 60000);
    const to = new Date(Date.UTC(year, number, 1) - 330 * 60000);
    const rows = await db.$queryRaw<{ program: string; actor: string; source: string; admissions: bigint; discountPaise: Prisma.Decimal }[]>`
      SELECT source, program, actor, COUNT(*) AS admissions, SUM(discountPaise) AS discountPaise FROM (
        SELECT 'Staff approval' AS source, COALESCE(r.programName, 'Legacy program not captured') AS program,
          u.name AS actor, r.discountPaise AS discountPaise
        FROM AdmissionDiscountRequest r JOIN User u ON u.id=r.requesterId
        WHERE r.tenantId=${tenantId} AND r.status='CONSUMED' AND r.consumedAt>=${from} AND r.consumedAt<${to}
        UNION ALL
        SELECT 'Admin direct' AS source, s.directDiscountProgram AS program,
          u.name AS actor, s.discountPaise AS discountPaise
        FROM Student s JOIN User u ON u.id=s.directDiscountActorId
        WHERE s.tenantId=${tenantId} AND s.directDiscountAt>=${from} AND s.directDiscountAt<${to}
          AND s.discountPaise>0
      ) discounts GROUP BY source, program, actor ORDER BY discountPaise DESC, program, actor`;
    return { month, rows: rows.map(row => ({ source: row.source, program: row.program, actor: row.actor,
      admissions: Number(row.admissions), discountPaise: Number(row.discountPaise) })) };
  }
  @Get()
  async list(@Req() req: Request) {
    const actor = await auth(req);
    if (!actor.tenantId || !actor.memberId || !['ADMIN', 'STAFF'].includes(actor.role)) throw new ForbiddenException();
    await requireRight(actor, 'admissions.create');
    const allowed = await allowedBatches(actor, 'admissions.create');
    const rows = await db.admissionDiscountRequest.findMany({
      where: { tenantId: actor.tenantId, status: { notIn: ['CONSUMED','CANCELLED'] }, ...(allowed === undefined ? {} : { batchId: { in: allowed } }), ...(actor.role === 'STAFF' ? { requesterId: actor.userId } : {}) },
      orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, requesterId: true, batchId: true, draftPayload: true, listFeePaise: true, discountPaise: true, reason: true, status: true, createdAt: true, expiresAt: true, studentId: true },
    });
    const names = await db.user.findMany({ where: { id: { in: [...new Set(rows.map(row => row.requesterId))] }, memberships: { some: { tenantId: actor.tenantId, role: 'STAFF' } } }, select: { id: true, name: true } });
    const batches = await db.batch.findMany({ where: { tenantId: actor.tenantId, id: { in: [...new Set(rows.map(row => row.batchId))] } }, select: { id: true, name: true } });
    const byId = new Map(names.map(user => [user.id, user.name]));
    const batchNames = new Map(batches.map(batch => [batch.id, batch.name]));
    return rows.map(({ requesterId, draftPayload, ...row }) => {
      let studentName = 'Student';
      if (draftPayload) try { const name = openDraft(actor.tenantId!, row.id, draftPayload).name; if (typeof name === 'string') studentName = name.slice(0, 80); } catch { /* Keep the request visible if an old draft cannot be opened. */ }
      return { ...row, studentName, requestedBy: byId.get(requesterId) ?? 'Staff member', batchName: batchNames.get(row.batchId) ?? 'Batch' };
    });
  }
  @Post()
  async request(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'STAFF' || !actor.tenantId || !actor.memberId || !await can(actor, 'admissions.create') || !await can(actor, 'fees.discount')) throw new ForbiddenException();
    const x = validate(z.strictObject({ batchId: z.string().min(1).max(191), studentMobile: mobile,
      amount: z.string(), reason: z.string().trim().min(5).max(200), draft: z.string().max(160000).optional(), workDraftId: z.string().uuid().optional() }), body);
    await requireBatchRight(actor, 'admissions.create', x.batchId);
    const discountPaise = toPaise(x.amount);
    const batch = await db.batch.findFirst({ where: { id: x.batchId, tenantId: actor.tenantId }, select: { program: true } });
    if (!batch) throw new BadRequestException('Choose a batch in your academy.');
    const program = await db.program.findUnique({ where: { tenantId_name: { tenantId: actor.tenantId, name: batch.program } }, select: { standardFeePaise: true } });
    const listFeePaise = program?.standardFeePaise;
    if (!listFeePaise) throw new ConflictException('Set the program standard fee first.');
    if (discountPaise <= 0 || discountPaise >= listFeePaise) throw new BadRequestException('Discount must be greater than zero and below the program fee.');
    return db.$transaction(async tx => {
      if (x.workDraftId) {
        const work = await tx.admissionWorkDraft.findFirst({ where: { id: x.workDraftId, tenantId: actor.tenantId!, ownerId: actor.userId, status: 'ACTIVE' }, select: { id: true, discountRequestId: true } });
        if (!work) throw new ConflictException('Admission draft unavailable.');
        if (work.discountRequestId) await tx.admissionDiscountRequest.updateMany({ where: { id: work.discountRequestId, tenantId: actor.tenantId!, status: { in: ['PENDING','APPROVED'] } }, data: { status: 'CANCELLED' } });
      }
      const id = randomUUID();
      const result = await tx.admissionDiscountRequest.create({ data: { id, tenantId: actor.tenantId!, requesterId: actor.userId, programName: batch.program,
        batchId: x.batchId, studentMobileHash: discountMobileHash(actor.tenantId!, x.studentMobile),
        listFeePaise, discountPaise, reason: x.reason, draftPayload: x.draft ? sealDraft(actor.tenantId!, id, boundDraft(x.draft, actor.tenantId!, x.batchId, discountMobileHash(actor.tenantId!, x.studentMobile))) : undefined,
        expiresAt: new Date(Date.now() + 7 * 86400000) }, select: { id: true, status: true, batchId: true, listFeePaise: true, discountPaise: true } });
      if (x.workDraftId) {
        const linked = await tx.admissionWorkDraft.updateMany({ where: { id: x.workDraftId, tenantId: actor.tenantId!, ownerId: actor.userId, status: 'ACTIVE' }, data: { discountRequestId: result.id } });
        if (!linked.count) throw new ConflictException('Admission draft changed. Please retry.');
      }
      await tx.auditEvent.create({ data: { tenantId: actor.tenantId!, actorId: actor.userId,
        action: 'ADMISSION_DISCOUNT_REQUESTED:' + result.id,
        newValue: JSON.stringify({ status: result.status, batchId: result.batchId,
          listFeePaise: result.listFeePaise, requestedDiscountPaise: result.discountPaise }) } });
      return result;
    });
  }
  @Get(':id/draft') async getDraft(@Req() req: Request, @Param('id') id: string) {
    const actor = await auth(req);
    if (actor.role !== 'STAFF' || !actor.tenantId || !actor.memberId || !await can(actor, 'admissions.create')) throw new ForbiddenException();
    const row = await db.admissionDiscountRequest.findFirst({ where: { id, tenantId: actor.tenantId, requesterId: actor.userId, status: { not: 'CONSUMED' } },
      select: { batchId: true, draftPayload: true, discountPaise: true, status: true, expiresAt: true } });
    if (!row) throw new ConflictException('Admission draft unavailable.');
    await requireBatchRight(actor, 'admissions.create', row.batchId);
    return { draft: row.draftPayload ? openDraft(actor.tenantId, id, row.draftPayload) : {}, discountPaise: row.discountPaise, status: row.status, expiresAt: row.expiresAt };
  }
  @Patch(':id/draft') async saveDraft(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'STAFF' || !actor.tenantId || !actor.memberId || !await can(actor, 'admissions.create')) throw new ForbiddenException();
    const { draft } = validate(draftBody, body);
    const current = await db.admissionDiscountRequest.findFirst({ where: { id, tenantId: actor.tenantId, requesterId: actor.userId, status: { in: ['PENDING','APPROVED'] } }, select: { batchId: true, studentMobileHash: true } });
    if (!current) throw new ConflictException('Admission draft unavailable.');
    await requireBatchRight(actor, 'admissions.create', current.batchId);
    const payload = sealDraft(actor.tenantId, id, boundDraft(draft, actor.tenantId, current.batchId, current.studentMobileHash));
    const changed = await db.admissionDiscountRequest.updateMany({ where: { id, tenantId: actor.tenantId, requesterId: actor.userId, status: { in: ['PENDING','APPROVED'] } },
      data: { draftPayload: payload } });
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
      await tx.auditEvent.create({ data: { tenantId, actorId: actor.userId,
        action: `ADMISSION_DISCOUNT_${status}:${id}:${current.discountPaise}->${discountPaise}`,
        oldValue: JSON.stringify({ status: 'PENDING', discountPaise: current.discountPaise }),
        newValue: JSON.stringify({ status, discountPaise }) } });
      return { id, status, discountPaise };
    });
  }
}
