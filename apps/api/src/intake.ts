import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { auth, db, mobile } from './access';
import { issueId } from './identities';
import { validate as read } from './validation';
import { can, requireRight } from './staff-permissions';

const label = z.string().trim().min(1).max(120);
const optionalText = (max: number) => z.string().trim().max(max).transform(value => value || undefined).optional();
const birthDate = z.string().regex(/^\d{4}-\d\d-\d\d$/).refine(value => {
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value && value <= new Date().toISOString().slice(0, 10);
}, 'Choose a valid past date.').optional();
const targetYear = z.coerce.number().int().min(2020).max(2100).optional();
const followUp = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((s) => {
    const date = new Date(s);
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === s;
  }, 'Choose a valid follow-up date.')
  .optional();
const listing = z.object({
  q: z.string().trim().max(120).default(''),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
async function authorize(req: Request, adminOnly = false, readOnly = false) {
  const a = await auth(req);
  if (!a.tenantId || !a.memberId || (a.role !== 'ADMIN' && (adminOnly || a.role !== 'STAFF')))
    throw new ForbiddenException();
  if (!adminOnly && !(readOnly && (await can(a, 'enquiries.view_own') || await can(a, 'enquiries.view_all'))))
    await requireRight(a, 'enquiries.manage');
  return {
    tenantId: a.tenantId,
    memberId: a.memberId,
    actorId: a.userId,
    canManage: await can(a, 'enquiries.manage'),
    isAdmin: a.role === 'ADMIN',
    own: a.role === 'STAFF' && (!readOnly || !await can(a, 'enquiries.view_all')) ? a.memberId : undefined,
  };
}
@Controller()
export class Intake {
  @Get('staff') async staff(@Req() req: Request, @Query() query: unknown) {
    const { tenantId } = await authorize(req, true);
    const { q, page } = read(listing, query);
    const term = { contains: q };
    return db.publicIdentity.findMany({
      where: {
        tenantId,
        kind: 'SID',
        member: { role: 'STAFF' },
        OR: [
          { code: term },
          { member: { user: { name: term } } },
          { member: { user: { mobile: term } } },
        ],
      },
      orderBy: { number: 'desc' },
      skip: (page - 1) * 20,
      take: 21,
      select: {
        code: true,
        member: {
          select: { canAdmit: true, canEnquire: true, canCollectFees: true, staffRoleId: true,
            staffBatches: { select: { batchId: true } },
            staffRole: { select: { name: true, permissions: { select: { key: true } } } },
            disabledAt: true, user: { select: { name: true, email: true, mobile: true, pending: true } } },
        },
      },
    });
  }
  @Get('staff-batches') async staffBatches(@Req() req: Request) {
    const { tenantId } = await authorize(req, true);
    return db.batch.findMany({ where: { tenantId }, orderBy: { name: 'asc' }, select: { id: true, name: true, program: true } });
  }
  @Patch('staff/:code/batches') async assignStaffBatches(@Req() req: Request, @Param('code') code: string, @Body() body: unknown) {
    const { tenantId, actorId } = await authorize(req, true);
    const { batchIds } = read(z.strictObject({ batchIds: z.array(z.string().min(1).max(191)).max(200) }), body);
    if (new Set(batchIds).size !== batchIds.length) throw new BadRequestException('Choose each batch once.');
    return db.$transaction(async tx => {
      const staff = await tx.publicIdentity.findFirst({ where: { tenantId, code, kind: 'SID', member: { role: 'STAFF' } }, select: { memberId: true } });
      if (!staff?.memberId) throw new BadRequestException('Staff ID unavailable.');
      const count = await tx.batch.count({ where: { tenantId, id: { in: batchIds } } });
      if (count !== batchIds.length) throw new BadRequestException('Choose batches from this academy.');
      const before = await tx.staffBatchGrant.findMany({ where: { tenantId, memberId: staff.memberId }, select: { batchId: true } });
      await tx.staffBatchGrant.deleteMany({ where: { tenantId, memberId: staff.memberId } });
      if (batchIds.length) await tx.staffBatchGrant.createMany({ data: batchIds.map(batchId => ({ tenantId, memberId: staff.memberId!, batchId })) });
      await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_BATCH_SCOPE_UPDATED:${code}:${batchIds.length}`,
        oldValue: JSON.stringify({ batchIds: before.map(row => row.batchId).sort() }),
        newValue: JSON.stringify({ batchIds: [...batchIds].sort() }) } });
      return { code, batchIds };
    });
  }
  @Post('staff') async createStaff(@Req() req: Request, @Body() body: unknown) {
    const { tenantId, actorId } = await authorize(req, true);
    const x = read(
      z.strictObject({ name: label, email: z.string().trim().email().max(180).toLowerCase(), mobile,
        canAdmit: z.boolean().default(false), canEnquire: z.boolean().default(false), canCollectFees: z.boolean().default(false),
        staffRoleId: z.string().uuid().optional(), batchIds: z.array(z.string().min(1).max(191)).max(200).default([]) }),
      body,
    );
    try {
      return await db.$transaction(async (tx) => {
        if (x.staffRoleId && !await tx.staffRole.findFirst({ where: { id: x.staffRoleId, tenantId }, select: { id: true } }))
          throw new BadRequestException('Choose a role from this academy.');
        if (new Set(x.batchIds).size !== x.batchIds.length || await tx.batch.count({ where: { tenantId, id: { in: x.batchIds } } }) !== x.batchIds.length)
          throw new BadRequestException('Choose each assigned academy batch once.');
        const user = await tx.user.create({
          data: { name: x.name, email: x.email, mobile: x.mobile, id: randomUUID(), pending: true, passwordHash: 'pending' },
        });
        const member = await tx.membership.create({
          data: { id: randomUUID(), tenantId, userId: user.id, role: 'STAFF', canAdmit: x.canAdmit, canEnquire: x.canEnquire, canCollectFees: x.canCollectFees, staffRoleId: x.staffRoleId },
        });
        const code = await issueId(tx, tenantId, 'SID', member.id);
        if (x.batchIds.length) await tx.staffBatchGrant.createMany({ data: x.batchIds.map(batchId => ({ tenantId, memberId: member.id, batchId })) });
        await tx.auditEvent.create({ data: { tenantId, actorId, action: 'STAFF_CREATED_' + code } });
        return { code };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('This email is already registered.');
      throw e;
    }
  }
  @Patch('staff/:code/permissions')
  async staffPermissions(@Req() req: Request, @Param('code') code: string, @Body() body: unknown) {
    const { tenantId, actorId } = await authorize(req, true);
    const { canAdmit, canEnquire, canCollectFees } = read(z.strictObject({ canAdmit: z.boolean(), canEnquire: z.boolean(), canCollectFees: z.boolean().optional() }), body);
    return db.$transaction(async tx => {
      const staff = await tx.publicIdentity.findFirst({
        where: { tenantId, code, kind: 'SID', member: { role: 'STAFF' } },
        select: { memberId: true, member: { select: { canAdmit: true, canEnquire: true, canCollectFees: true, staffRoleId: true } } },
      });
      if (!staff?.memberId || !staff.member) throw new BadRequestException('Staff ID unavailable.');
      if (staff.member.canAdmit !== canAdmit || staff.member.canEnquire !== canEnquire || staff.member.staffRoleId || (canCollectFees !== undefined && staff.member.canCollectFees !== canCollectFees)) {
        await tx.membership.update({ where: { id: staff.memberId }, data: { canAdmit, canEnquire, staffRoleId: null, ...(canCollectFees !== undefined ? { canCollectFees } : {}) } });
        if (staff.member.canAdmit !== canAdmit)
          await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_ADMISSION_${canAdmit ? 'GRANTED' : 'REVOKED'}_${code}`,
            oldValue: JSON.stringify({ canAdmit: staff.member.canAdmit }), newValue: JSON.stringify({ canAdmit }) } });
        if (staff.member.canEnquire !== canEnquire)
          await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_ENQUIRY_${canEnquire ? 'GRANTED' : 'REVOKED'}_${code}`,
            oldValue: JSON.stringify({ canEnquire: staff.member.canEnquire }), newValue: JSON.stringify({ canEnquire }) } });
        if (canCollectFees !== undefined && staff.member.canCollectFees !== canCollectFees)
          await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_FEE_COLLECTION_${canCollectFees ? 'GRANTED' : 'REVOKED'}_${code}`,
            oldValue: JSON.stringify({ canCollectFees: staff.member.canCollectFees }), newValue: JSON.stringify({ canCollectFees }) } });
      }
      return { code, canAdmit, canEnquire, canCollectFees: canCollectFees ?? staff.member.canCollectFees };
    });
  }
  @Patch('staff/:code/role')
  async assignRole(@Req() req: Request, @Param('code') code: string, @Body() body: unknown) {
    const { tenantId, actorId } = await authorize(req, true);
    const { roleId } = read(z.strictObject({ roleId: z.string().uuid() }), body);
    return db.$transaction(async tx => {
      const role = await tx.staffRole.findFirst({ where: { tenantId, id: roleId }, select: { id: true, name: true } });
      const staff = await tx.publicIdentity.findFirst({ where: { tenantId, code, kind: 'SID', member: { role: 'STAFF' } },
        select: { memberId: true, member: { select: { staffRoleId: true } } } });
      if (!role || !staff?.memberId || !staff.member) throw new BadRequestException('Staff or role unavailable in this academy.');
      if (staff.member.staffRoleId !== roleId) {
        await tx.membership.update({ where: { id: staff.memberId }, data: { staffRoleId: roleId } });
        await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_ROLE_ASSIGNED:${code}:${roleId}`,
          oldValue: JSON.stringify({ roleId: staff.member.staffRoleId }), newValue: JSON.stringify({ roleId }) } });
      }
      return { code, roleId, roleName: role.name };
    });
  }
  @Patch('staff/:code/status')
  async staffStatus(@Req() req: Request, @Param('code') code: string, @Body() body: unknown) {
    const { tenantId, actorId } = await authorize(req, true);
    const { active } = read(z.strictObject({ active: z.boolean() }), body);
    return db.$transaction(async tx => {
      const staff = await tx.publicIdentity.findFirst({
        where: { tenantId, code, kind: 'SID', member: { role: 'STAFF' } },
        select: { memberId: true, member: { select: { disabledAt: true, userId: true } } },
      });
      if (!staff?.memberId || !staff.member) throw new BadRequestException('Staff ID unavailable.');
      if (Boolean(staff.member.disabledAt) !== !active) {
        await tx.membership.update({ where: { id: staff.memberId }, data: { disabledAt: active ? null : new Date() } });
        if (!active) await tx.loginSession.deleteMany({ where: { tenantId, userId: staff.member.userId } });
        await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_${active ? 'REACTIVATED' : 'DEACTIVATED'}_${code}`,
          oldValue: JSON.stringify({ active: !staff.member.disabledAt }), newValue: JSON.stringify({ active }) } });
      }
      return { code, active };
    });
  }
  @Get('enquiries') async enquiries(@Req() req: Request, @Query() query: unknown) {
    const { tenantId, own, memberId, canManage, isAdmin } = await authorize(req, false, true);
    const { q, page } = read(listing, query);
    const term = { contains: q };
    const rows = await db.enquiry.findMany({
      where: {
        tenantId,
        creatorId: own,
        OR: [{ code: term }, { name: term }, { mobile: term }, { program: term }],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 20,
      take: 21,
      select: {
        creatorId: true,
        name: true,
        mobile: true,
        code: true,
        program: true,
        guardianName: true,
        guardianMobile: true,
        birthDate: true,
        address: true,
        currentClass: true,
        schoolName: true,
        targetExam: true,
        targetYear: true,
        followUp: true,
        createdAt: true,
        creator: { select: { user: { select: { name: true } } } },
        student: { select: { enrollment: true } },
        notes: { orderBy: { createdAt: 'desc' }, select: { note: true, createdAt: true } },
      },
    });
    return rows.map(({ creatorId, ...row }) => ({ ...row, editable: canManage && (isAdmin || creatorId === memberId) }));
  }
  @Post('enquiries') async create(@Req() req: Request, @Body() body: unknown) {
    const { tenantId, memberId, actorId } = await authorize(req);
    const x = read(z.strictObject({ name: label, mobile, program: label, followUp,
      guardianName: optionalText(120), guardianMobile: mobile.optional(), birthDate,
      address: optionalText(300), currentClass: optionalText(40), schoolName: optionalText(120),
      targetExam: z.enum(['JEE', 'NEET', 'JEE + NEET']).optional(), targetYear,
    }), body);
    return db.$transaction(async (tx) => {
      const code = await issueId(tx, tenantId, 'ENQ', null);
      await tx.enquiry.create({ data: { ...x, tenantId, creatorId: memberId, code } });
      await tx.auditEvent.create({ data: { tenantId, actorId, action: 'ENQUIRY_CREATED_' + code } });
      return { code };
    });
  }
  @Post('enquiries/:code/notes') async note(
    @Req() req: Request,
    @Param('code') code: string,
    @Body() body: unknown,
  ) {
    const { tenantId, actorId, own } = await authorize(req);
    const x = read(z.strictObject({ note: z.string().trim().min(1).max(500), followUp }), body);
    return db.$transaction(async (tx) => {
      const before = await tx.enquiry.findFirst({ where: { tenantId, creatorId: own, code, studentId: null }, select: { followUp: true } });
      const changed = await tx.enquiry.updateMany({
        where: { tenantId, creatorId: own, code, studentId: null },
        data: { followUp: x.followUp ?? null },
      });
      if (!changed.count)
        throw new ConflictException('This enquiry is unavailable or already admitted.');
      const row = await tx.enquiry.findUniqueOrThrow({ where: { tenantId_code: { tenantId, code } } });
      await tx.enquiryNote.create({ data: { enquiryId: row.id, authorId: actorId, note: x.note } });
      await tx.auditEvent.create({ data: { tenantId, actorId, action: 'ENQUIRY_UPDATED_' + row.code,
        oldValue: JSON.stringify({ followUp: before?.followUp ?? null }),
        newValue: JSON.stringify({ followUp: x.followUp ?? null, noteAdded: true }) } });
      return { code: row.code };
    });
  }
}
