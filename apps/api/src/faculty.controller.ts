import {
  Controller,
  Get,
  Post,
  Req,
  Body,
  Param,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { admin, parse, audit, label } from './controller-utils';
import { auth, db, mobile } from './access';
import { issueId } from './identities';

import { lockCalendar, todayIST } from './calendar';
const id = z.string().min(1).max(191);
const teacher: Prisma.MembershipWhereInput = {
  OR: [{ role: 'FACULTY' }, { grants: { some: { role: 'FACULTY' } } }],
  NOT: { student: { is: { deactivatedAt: { not: null } } } },
};
const batch = { id: true, name: true, program: true };
const operation = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('assign'), yearId: id, batchId: id, subjectId: id }),
  z.strictObject({ action: z.literal('remove'), assignmentId: id, confirmed: z.literal(true) }),
  z.strictObject({ action: z.literal('remove-batch'), batchId: id, confirmed: z.literal(true) }),
]);

@Controller('faculty')
export class FacultyController {
  @Get()
  async list(@Req() req: Request) {
    const a = await auth(req);
    if (!a.tenantId || !a.memberId || !['ADMIN', 'FACULTY'].includes(a.role))
      throw new ForbiddenException();
    const tenantId = a.tenantId;
    const terms = await db.batchTerm.findMany({ where: { tenantId } });
    const periods = new Map(terms.map(term => [term.yearId + '/' + term.batchId, { startsOn: term.startsOn, endsOn: term.endsOn }]));
    const people = await db.membership.findMany({
      where: { ...teacher, tenantId, ...(a.role === 'FACULTY' ? { id: a.memberId } : {}) },
      orderBy: [{ user: { name: 'asc' } }, { id: 'asc' }],
      select: {
        id: true,
        user: { select: { name: true, email: true, mobile: true, verified: true, pending: true } },
        identities: { where: { kind: 'FID' }, select: { code: true } },
        facultyBatches: { where: { tenantId }, select: { batch: { select: batch } } },
        teaching: {
          where: { tenantId },
          select: {
            id: true,
            curriculum: {
              select: {
                batch: { select: batch },
                subject: { select: { id: true, name: true } },
                year: { select: { id: true, name: true, startsOn: true, endsOn: true } },
              },
            },
          },
        },
      },
    });
    return people.map((p) => ({
      id: p.id,
      code: p.identities[0]?.code ?? null,
      ...p.user,
      batches: p.facultyBatches.map((r) => r.batch),
      assignments: p.teaching.map((r) => ({ id: r.id, ...r.curriculum, term: periods.get(r.curriculum.year.id + '/' + r.curriculum.batch.id) })),
    }));
  }
  @Post()
  async register(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const input = parse(
      z.strictObject({ name: label, email: z.string().trim().email().max(180).toLowerCase(), mobile }),
      body,
    );
    try {
      return await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { ...input, id: randomUUID(), pending: true, passwordHash: 'pending' },
        });
        const member = await tx.membership.create({
          data: { id: randomUUID(), tenantId, userId: user.id, role: 'FACULTY' },
        });
        const code = await issueId(tx, tenantId, 'FID', member.id);
        await audit(tx, actor, tenantId, 'FACULTY_CREATED:' + code);
        return { code, id: member.id };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException(
          'Email already registered. Check the existing account before adding faculty.',
        );
      throw e;
    }
  }
  @Post(':memberId/assignments')
  async update(@Req() req: Request, @Param('memberId') memberId: string, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const x = parse(operation, body);
    try {
      return await db.$transaction(async (tx) => {
        await lockCalendar(tx, tenantId);
        const person = await tx.membership.findFirst({
          where: { ...teacher, tenantId, id: memberId },
          select: { id: true },
        });
        if (!person) throw new NotFoundException('Faculty member unavailable.');
        const scope = { tenantId, memberId };
        if (x.action === 'assign') {
          const { yearId, batchId, subjectId } = x;
          const link = { tenantId, yearId, batchId, subjectId };
          if (
            !(await tx.batchSubject.findUnique({ where: { tenantId_yearId_batchId_subjectId: link } }))
          )
            throw new BadRequestException('Select a subject linked to this batch and academic year.');
          const row = await tx.teachingAssignment.create({ data: { ...link, memberId } });
          await audit(tx, actor, tenantId, 'FACULTY_ASSIGNED:' + memberId + ':' + row.id);
          return { id: row.id };
        }
        const removed =
          x.action === 'remove'
            ? await tx.teachingAssignment.deleteMany({ where: { ...scope, id: x.assignmentId } })
            : await tx.facultyBatch.deleteMany({ where: { ...scope, batchId: x.batchId } });
        if (x.action === 'remove')
          await tx.weeklyLesson.updateMany({
            where: {
              tenantId,
              assignmentId: x.assignmentId,
              lastDate: { gte: todayIST() },
              OR: [{ stoppedOn: null }, { stoppedOn: { gt: todayIST() } }],
            },
            data: { stoppedOn: todayIST() },
          });
        if (!removed.count) throw new NotFoundException('Assignment unavailable. Refresh the list.');
        await audit(
          tx,
          actor,
          tenantId,
          'FACULTY_UNASSIGNED:' + memberId + ':' + (x.action === 'remove' ? x.assignmentId : x.batchId),
        );
        return { ok: true };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('This faculty member already teaches that subject in this batch.');
      throw e;
    }
  }
}
