import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db } from './access';
import { openDraft, sealDraft } from './admission-draft-crypto';
import { discountMobileHash } from './admission-discounts';
import { validate } from './validation';
import { requireRight, requireBatchRight, allowedBatches } from './staff-permissions';

const field = z.string().max(300).optional();
const draftSchema = z.strictObject({
  name: z.string().max(100).optional(), mobile: field, batchId: field, birthDate: field, address: field,
  guardianName: field, guardianMobile: field, guardianId: field,
  photo: z.string().max(100000).optional(), totalFee: field, discountAmount: field,
  discountReason: field, enquiryCode: field,
  fees: z.array(z.strictObject({ amount: z.string().max(30), due: z.string().max(30) })).max(24).optional(),
});
function parseDraft(body: unknown) {
  const { draft } = validate(z.strictObject({ draft: z.string().max(160000) }), body);
  let value: unknown;
  try { value = JSON.parse(draft); } catch { throw new BadRequestException('Invalid admission draft.'); }
  return validate(draftSchema, value);
}
async function actorFor(req: Request) {
  const actor = await auth(req);
  if (!actor.tenantId || !actor.memberId || !['ADMIN','STAFF'].includes(actor.role)) throw new ForbiddenException();
  await requireRight(actor, 'admissions.create');
  return actor;
}
async function batchFor(tenantId: string, batchId?: string) {
  if (!batchId) return null;
  const batch = await db.batch.findFirst({ where: { tenantId, id: batchId }, select: { id: true } });
  if (!batch) throw new BadRequestException('Choose a batch in this academy.');
  return batch.id;
}

@Controller('admission-work-drafts')
export class AdmissionWorkDrafts {
  @Post('adopt/:requestId') async adopt(@Req() req: Request, @Param('requestId') requestId: string) {
    const actor = await actorFor(req), tenantId = actor.tenantId!;
    return db.$transaction(async tx => {
      const request = await tx.admissionDiscountRequest.findFirst({ where: { id: requestId, tenantId, status: { in: ['PENDING','APPROVED','REJECTED'] }, ...(actor.role === 'STAFF' ? { requesterId: actor.userId } : {}) },
        select: { requesterId: true, batchId: true, draftPayload: true } });
      if (!request) throw new ConflictException('Earlier request unavailable.');
      await requireBatchRight(actor, 'admissions.create', request.batchId);
      const existing = await tx.admissionWorkDraft.findUnique({ where: { discountRequestId: requestId }, select: { id: true } });
      if (existing) return existing;
      let draft: Record<string, unknown> = { batchId: request.batchId };
      if (request.draftPayload) try { draft = openDraft(tenantId, requestId, request.draftPayload); } catch { /* Let staff complete missing earlier details. */ }
      const id = randomUUID();
      const created = await tx.admissionWorkDraft.create({ data: { id, tenantId, ownerId: request.requesterId,
        name: typeof draft.name === 'string' && draft.name.trim() ? draft.name.slice(0, 100) : 'Details needed',
        batchId: request.batchId, payload: sealDraft(tenantId, id, draft), discountRequestId: requestId }, select: { id: true } });
      await tx.auditEvent.create({ data: { tenantId, actorId: actor.userId, action: 'ADMISSION_DRAFT_ADOPTED:' + id } });
      return created;
    });
  }
  @Get() async list(@Req() req: Request) {
    const actor = await actorFor(req), tenantId = actor.tenantId!;
    const allowed = await allowedBatches(actor, 'admissions.create');
    const rows = await db.admissionWorkDraft.findMany({ where: { tenantId, status: 'ACTIVE', ...(allowed === undefined ? {} : { batchId: { in: allowed } }), ...(actor.role === 'STAFF' ? { ownerId: actor.userId } : {}) },
      orderBy: { updatedAt: 'desc' }, take: 100,
      select: { id: true, ownerId: true, name: true, batchId: true, discountRequestId: true, createdAt: true, updatedAt: true } });
    const [owners, batches, discounts] = await Promise.all([
      db.user.findMany({ where: { id: { in: [...new Set(rows.map(row => row.ownerId))] }, memberships: { some: { tenantId } } }, select: { id: true, name: true } }),
      db.batch.findMany({ where: { tenantId, id: { in: rows.map(row => row.batchId).filter((id): id is string => !!id) } }, select: { id: true, name: true } }),
      db.admissionDiscountRequest.findMany({ where: { tenantId, id: { in: rows.map(row => row.discountRequestId).filter((id): id is string => !!id) } }, select: { id: true, status: true, discountPaise: true, expiresAt: true } }),
    ]);
    const ownerNames = new Map(owners.map(row => [row.id, row.name]));
    const batchNames = new Map(batches.map(row => [row.id, row.name]));
    const byDiscount = new Map(discounts.map(row => [row.id, row]));
    return rows.map(row => ({ id: row.id, name: row.name || 'Unnamed admission', batchName: row.batchId ? batchNames.get(row.batchId) ?? 'Batch' : 'Batch not selected',
      ownerName: ownerNames.get(row.ownerId) ?? 'Staff member', own: row.ownerId === actor.userId,
      discount: row.discountRequestId ? byDiscount.get(row.discountRequestId) ?? null : null,
      createdAt: row.createdAt, updatedAt: row.updatedAt }));
  }
  @Post() async create(@Req() req: Request, @Body() body: unknown) {
    const actor = await actorFor(req), tenantId = actor.tenantId!, x = parseDraft(body);
    const batchId = await batchFor(tenantId, x.batchId);
    if (batchId) await requireBatchRight(actor, 'admissions.create', batchId);
    const id = randomUUID();
    return db.$transaction(async tx => {
      const result = await tx.admissionWorkDraft.create({ data: { id, tenantId, ownerId: actor.userId,
        name: x.name?.trim() || 'Unnamed admission', batchId, payload: sealDraft(tenantId, id, x) }, select: { id: true } });
      await tx.auditEvent.create({ data: { tenantId, actorId: actor.userId, action: 'ADMISSION_DRAFT_CREATED:' + id } });
      return result;
    });
  }
  @Get(':id') async one(@Req() req: Request, @Param('id') id: string) {
    const actor = await actorFor(req), tenantId = actor.tenantId!;
    const row = await db.admissionWorkDraft.findFirst({ where: { id, tenantId, status: 'ACTIVE', ...(actor.role === 'STAFF' ? { ownerId: actor.userId } : {}) },
      select: { payload: true, batchId: true, discountRequestId: true } });
    if (!row) throw new ConflictException('Admission draft unavailable.');
    if (row.batchId) await requireBatchRight(actor, 'admissions.create', row.batchId);
    const discount = row.discountRequestId ? await db.admissionDiscountRequest.findFirst({ where: { id: row.discountRequestId, tenantId }, select: { id: true, status: true, discountPaise: true, expiresAt: true } }) : null;
    return { draft: openDraft(tenantId, id, row.payload), discount };
  }
  @Patch(':id') async save(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await actorFor(req), tenantId = actor.tenantId!, x = parseDraft(body);
    const batchId = await batchFor(tenantId, x.batchId);
    if (batchId) await requireBatchRight(actor, 'admissions.create', batchId);
    return db.$transaction(async tx => {
      const row = await tx.admissionWorkDraft.findFirst({ where: { id, tenantId, status: 'ACTIVE', ...(actor.role === 'STAFF' ? { ownerId: actor.userId } : {}) }, select: { discountRequestId: true, ownerId: true, batchId: true } });
      if (!row) throw new ConflictException('Admission draft unavailable.');
      if (row.batchId) await requireBatchRight(actor, 'admissions.create', row.batchId);
      let discountRequestId = row.discountRequestId;
      if (discountRequestId) {
        const approval = await tx.admissionDiscountRequest.findFirst({ where: { id: discountRequestId, tenantId }, select: { batchId: true, studentMobileHash: true } });
        const changedMobile = typeof x.mobile === 'string' && /^(?:\+91)?[6-9]\d{9}$/.test(x.mobile) && approval?.studentMobileHash !== discountMobileHash(tenantId, x.mobile);
        if (approval && ((batchId && approval.batchId !== batchId) || changedMobile)) {
          await tx.admissionDiscountRequest.updateMany({ where: { id: discountRequestId, tenantId, status: { in: ['PENDING','APPROVED'] } }, data: { status: 'CANCELLED' } });
          discountRequestId = null;
        }
      }
      const changed = await tx.admissionWorkDraft.updateMany({ where: { id, tenantId, status: 'ACTIVE', ...(actor.role === 'STAFF' ? { ownerId: actor.userId } : {}) },
        data: { name: x.name?.trim() || 'Unnamed admission', batchId, payload: sealDraft(tenantId, id, x), discountRequestId } });
      if (!changed.count) throw new ConflictException('Admission draft unavailable.');
      if (discountRequestId) await tx.admissionDiscountRequest.updateMany({ where: { id: discountRequestId, tenantId, status: { in: ['PENDING','APPROVED'] } }, data: { draftPayload: sealDraft(tenantId, discountRequestId, x) } });
      if (actor.role === 'ADMIN' && row.ownerId !== actor.userId) await tx.auditEvent.create({ data: { tenantId, actorId: actor.userId, action: 'ADMISSION_DRAFT_ADMIN_EDITED:' + id } });
      return { saved: true, discountRequestId };
    });
  }
  @Post(':id/cancel') async cancel(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await actorFor(req), tenantId = actor.tenantId!;
    validate(z.strictObject({ confirmed: z.literal(true), reason: z.string().trim().min(3).max(200) }), body);
    return db.$transaction(async tx => {
      const row = await tx.admissionWorkDraft.findFirst({ where: { id, tenantId, status: 'ACTIVE', ...(actor.role === 'STAFF' ? { ownerId: actor.userId } : {}) }, select: { discountRequestId: true, batchId: true } });
      if (!row) throw new ConflictException('Admission draft unavailable.');
      if (row.batchId) await requireBatchRight(actor, 'admissions.create', row.batchId);
      await tx.admissionWorkDraft.update({ where: { id }, data: { status: 'CANCELLED', name: 'Cancelled admission', payload: '', discountRequestId: null } });
      if (row.discountRequestId) await tx.admissionDiscountRequest.updateMany({ where: { id: row.discountRequestId, tenantId, status: { in: ['PENDING','APPROVED'] } }, data: { status: 'CANCELLED', draftPayload: null } });
      await tx.auditEvent.create({ data: { tenantId, actorId: actor.userId, action: 'ADMISSION_DRAFT_CANCELLED:' + id } });
      return { cancelled: true };
    });
  }
}
