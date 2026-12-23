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
import { requireRight } from './staff-permissions';

const label = z.string().trim().min(1).max(120);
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
async function authorize(req: Request, adminOnly = false) {
  const a = await auth(req);
  if (!a.tenantId || !a.memberId || (a.role !== 'ADMIN' && (adminOnly || a.role !== 'STAFF')))
    throw new ForbiddenException();
  if (!adminOnly) await requireRight(a, 'enquiries.manage');
  return {
    tenantId: a.tenantId,
    memberId: a.memberId,
    actorId: a.userId,
    own: a.role === 'STAFF' ? a.memberId : undefined,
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
            staffRole: { select: { name: true, permissions: { select: { key: true } } } },
            disabledAt: true, user: { select: { name: true, email: true, mobile: true, pending: true } } },
        },
      },
    });
  }
  @Post('staff') async createStaff(@Req() req: Request, @Body() body: unknown) {
    const { tenantId, actorId } = await authorize(req, true);
    const x = read(
      z.strictObject({ name: label, email: z.string().trim().email().max(180).toLowerCase(), mobile,
        canAdmit: z.boolean().default(false), canEnquire: z.boolean().default(false), canCollectFees: z.boolean().default(false),
        staffRoleId: z.string().uuid().optional() }),
      body,
    );
    try {
      return await db.$transaction(async (tx) => {
        if (x.staffRoleId && !await tx.staffRole.findFirst({ where: { id: x.staffRoleId, tenantId }, select: { id: true } }))
          throw new BadRequestException('Choose a role from this academy.');
        const user = await tx.user.create({
          data: { name: x.name, email: x.email, mobile: x.mobile, id: randomUUID(), pending: true, passwordHash: 'pending' },
        });
        const member = await tx.membership.create({
          data: { id: randomUUID(), tenantId, userId: user.id, role: 'STAFF', canAdmit: x.canAdmit, canEnquire: x.canEnquire, canCollectFees: x.canCollectFees, staffRoleId: x.staffRoleId },
        });
        const code = await issueId(tx, tenantId, 'SID', member.id);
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
          await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_ADMISSION_${canAdmit ? 'GRANTED' : 'REVOKED'}_${code}` } });
        if (staff.member.canEnquire !== canEnquire)
          await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_ENQUIRY_${canEnquire ? 'GRANTED' : 'REVOKED'}_${code}` } });
        if (canCollectFees !== undefined && staff.member.canCollectFees !== canCollectFees)
          await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_FEE_COLLECTION_${canCollectFees ? 'GRANTED' : 'REVOKED'}_${code}` } });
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
        await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_ROLE_ASSIGNED:${code}:${roleId}` } });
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
        await tx.auditEvent.create({ data: { tenantId, actorId, action: `STAFF_${active ? 'REACTIVATED' : 'DEACTIVATED'}_${code}` } });
      }
      return { code, active };
    });
  }
  @Get('enquiries') async enquiries(@Req() req: Request, @Query() query: unknown) {
    const { tenantId, own } = await authorize(req);
    const { q, page } = read(listing, query);
    const term = { contains: q };
    return db.enquiry.findMany({
      where: {
        tenantId,
        creatorId: own,
        OR: [{ code: term }, { name: term }, { mobile: term }, { program: term }],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 20,
      take: 21,
      select: {
        name: true,
        mobile: true,
        code: true,
        program: true,
        followUp: true,
        createdAt: true,
        creator: { select: { user: { select: { name: true } } } },
        student: { select: { enrollment: true } },
        notes: { orderBy: { createdAt: 'desc' }, select: { note: true, createdAt: true } },
      },
    });
  }
  @Post('enquiries') async create(@Req() req: Request, @Body() body: unknown) {
    const { tenantId, memberId, actorId } = await authorize(req);
    const x = read(z.strictObject({ name: label, mobile, program: label, followUp }), body);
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
      const changed = await tx.enquiry.updateMany({
        where: { tenantId, creatorId: own, code, studentId: null },
        data: { followUp: x.followUp ?? null },
      });
      if (!changed.count)
        throw new ConflictException('This enquiry is unavailable or already admitted.');
      const row = await tx.enquiry.findUniqueOrThrow({ where: { tenantId_code: { tenantId, code } } });
      await tx.enquiryNote.create({ data: { enquiryId: row.id, authorId: actorId, note: x.note } });
      await tx.auditEvent.create({ data: { tenantId, actorId, action: 'ENQUIRY_UPDATED_' + row.code } });
      return { code: row.code };
    });
  }
}
