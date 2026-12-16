import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Param,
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
function read<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new BadRequestException(parsed.error.issues[0].message);
  return parsed.data;
}
async function authorize(req: Request, adminOnly = false) {
  const a = await auth(req);
  if (!a.tenantId || !a.memberId || (a.role !== 'ADMIN' && (adminOnly || a.role !== 'STAFF')))
    throw new ForbiddenException();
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
          select: { user: { select: { name: true, email: true, mobile: true, pending: true } } },
        },
      },
    });
  }
  @Post('staff') async createStaff(@Req() req: Request, @Body() body: unknown) {
    const { tenantId, actorId } = await authorize(req, true);
    const x = read(
      z.strictObject({ name: label, email: z.string().trim().email().max(180).toLowerCase(), mobile }),
      body,
    );
    try {
      return await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { ...x, id: randomUUID(), pending: true, passwordHash: 'pending' },
        });
        const member = await tx.membership.create({
          data: { id: randomUUID(), tenantId, userId: user.id, role: 'STAFF' },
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
