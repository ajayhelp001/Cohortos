import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  Query,
  Req,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db, type Auth } from './access';
import { admin, audit, parse } from './controller-utils';

const confirmation = z.strictObject({
  confirmed: z.literal(true),
  version: z.number().int().nonnegative(),
});
const removal = confirmation.extend({
  reason: z.enum(['Withdrawn', 'Course completed', 'Duplicate registration', 'Other']),
});
function owner(a: Auth) {
  if (a.role !== 'PLATFORM' || a.tenantId !== null) throw new ForbiddenException();
}

@Controller('student-status')
export class StudentStatusController {
  @Get()
  async inactive(@Req() req: Request, @Query() query: unknown) {
    owner(await auth(req));
    const { page = 1, q } = parse(
      z.strictObject({
        page: z.coerce.number().int().min(1).max(100000).default(1),
        q: z.string().trim().max(120).default(''),
      }),
      query,
    );
    const term = { contains: q };
    const where = {
      deactivatedAt: { not: null },
      ...(q
        ? {
            OR: [
              { tenant: { name: term } },
              { tenant: { slug: term } },
              { member: { user: { name: term } } },
              { member: { identities: { some: { kind: 'EID' as const, code: term } } } },
              { enrollment: term },
            ],
          }
        : {}),
    };
    const [total, rows] = await db.$transaction([
      db.student.count({ where }),
      db.student.findMany({
        where,
        orderBy: [{ deactivatedAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * 20,
        take: 20,
        select: {
          id: true,
          enrollment: true,
          statusVersion: true,
          inactiveReason: true,
          deactivatedAt: true,
          tenant: { select: { name: true, slug: true } },
          member: {
            select: {
              identities: { where: { kind: 'EID' }, select: { code: true } },
              user: { select: { name: true } },
            },
          },
        },
      }),
    ]);
    return {
      total,
      rows: rows.map((s) => ({
        id: s.id,
        version: s.statusVersion,
        academy: s.tenant.name,
        slug: s.tenant.slug,
        name: s.member.user.name,
        code: s.member.identities[0]?.code || s.enrollment,
        reason: s.inactiveReason,
        date: s.deactivatedAt,
      })),
    };
  }
  @Post(':id/deactivate')
  async deactivate(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    const tenantId = admin(actor);
    const { version, reason } = parse(removal, body);
    return db.$transaction(async (tx) => {
      const student = await tx.student.findFirst({
        where: { id, tenantId },
        select: { member: { select: { userId: true } } },
      });
      if (!student) throw new NotFoundException('Student unavailable.');
      const changedAt = new Date();
      const changed = await tx.student.updateMany({
        where: { id, tenantId, deactivatedAt: null, statusVersion: version },
        data: { deactivatedAt: changedAt, inactiveReason: reason, statusVersion: { increment: 1 } },
      });
      if (!changed.count) throw new ConflictException('Student status changed. Refresh the directory.');
      await tx.enrollmentPeriod.updateMany({ where: { tenantId, studentId: id, ended: null }, data: { ended: changedAt } });
      await tx.loginSession.deleteMany({ where: { userId: student.member.userId, tenantId } });
      await audit(tx, actor, tenantId, 'STUDENT_DEACTIVATED:' + id + ':' + reason,
        { active: true, statusVersion: version }, { active: false, statusVersion: version + 1, reason });
      return { ok: true };
    });
  }
  @Post(':id/reactivate')
  async reactivate(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    owner(actor);
    const { version } = parse(confirmation, body);
    return db.$transaction(async (tx) => {
      const student = await tx.student.findUnique({ where: { id }, select: { tenantId: true, batchId: true, deactivatedAt: true } });
      if (!student) throw new NotFoundException('Student unavailable.');
      const { tenantId } = student;
      const changedAt = new Date();
      const result = await tx.student.updateMany({
        where: { id, tenantId, statusVersion: version, deactivatedAt: { not: null } },
        data: { deactivatedAt: null, inactiveReason: null, statusVersion: { increment: 1 } },
      });
      if (!result.count) throw new ConflictException('Student status changed. Refresh the list.');
      await tx.enrollmentPeriod.updateMany({ where: { tenantId, studentId: id, ended: null }, data: { ended: student.deactivatedAt! } });
      await tx.enrollmentPeriod.create({ data: { tenantId, studentId: id, batchId: student.batchId, started: changedAt } });
      await audit(tx, actor, tenantId, 'STUDENT_REACTIVATED:' + id,
        { active: false, statusVersion: version }, { active: true, statusVersion: version + 1 });
      return { ok: true };
    });
  }
}
