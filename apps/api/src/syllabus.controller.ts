import { subjectNames } from './institute-defaults';
import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth, db, type Auth } from './access';
import { audit, label, parse } from './controller-utils';
import { lockCalendar, todayIST } from './calendar';

const id = z.string().min(1).max(191);
const target = z.strictObject({ yearId: id, batchId: id, subjectId: id });
const operation = z.discriminatedUnion('action', [
  target.extend({ action: z.literal('add'), titles: z.array(label).min(1).max(50) }),
  target.extend({
    action: z.literal('complete'),
    topicId: id,
    version: z.number().int().min(0),
    completed: z.boolean(),
  }),
  target.extend({
    action: z.literal('rename'),
    topicId: id,
    version: z.number().int().min(0),
    title: label,
  }),
  target.extend({
    action: z.literal('remove'),
    topicId: id,
    version: z.number().int().min(0),
    confirmed: z.literal(true),
  }),
]);

function curriculumScope(actor: Auth): Prisma.BatchSubjectWhereInput {
  if (!actor.tenantId || !actor.memberId || !['ADMIN', 'FACULTY'].includes(actor.role))
    throw new ForbiddenException();
  return {
    tenantId: actor.tenantId,
    ...(actor.role === 'FACULTY'
      ? { teaching: { some: { memberId: actor.memberId, tenantId: actor.tenantId } } }
      : {}),
  };
}

@Controller('syllabus')
export class SyllabusController {
  @Get()
  async list(@Req() req: Request) {
    const actor = await auth(req),
      where = curriculumScope(actor);
    const [rows, counts] = await db.$transaction([
      db.batchSubject.findMany({
        where,
        select: {
          yearId: true,
          batchId: true,
          subjectId: true,
          year: { select: { name: true } },
          batch: { select: { name: true } },
          subject: { select: { name: true } },
        },
      }),
      db.syllabusTopic.groupBy({
        by: ['yearId', 'batchId', 'subjectId'],
        where: { tenantId: actor.tenantId!, curriculum: where },
        orderBy: { subjectId: 'asc' },
        _count: { id: true, completedAt: true },
      }),
    ]);
    const key = (row: z.infer<typeof target>) => `${row.yearId}/${row.batchId}/${row.subjectId}`;
    const totals = new Map(
      counts.map((row) => [key(row), typeof row._count === 'object' ? row._count : undefined]),
    );
    return rows.map((row) => ({
      ...row,
      total: totals.get(key(row))?.id ?? 0,
      completed: totals.get(key(row))?.completedAt ?? 0,
    }));
  }

  @Get('topics')
  async topics(@Req() req: Request, @Query() query: unknown) {
    const actor = await auth(req),
      scope = curriculumScope(actor),
      fields = parse(target, query);
    const curriculum = await db.batchSubject.findFirst({
      where: { ...scope, ...fields },
      select: {
        subject: { select: { name: true } },
        batch: { select: { name: true } },
        year: { select: { name: true, startsOn: true, endsOn: true } },
      },
    });
    if (!curriculum) throw new NotFoundException('Syllabus unavailable.');
    const topics = await db.syllabusTopic.findMany({
      where: { tenantId: actor.tenantId!, ...fields, curriculum: scope },
      select: { id: true, title: true, completedAt: true, version: true },
      orderBy: { title: 'asc' },
    });
    const term = await db.batchTerm.findUnique({
      where: {
        tenantId_yearId_batchId: {
          tenantId: actor.tenantId!,
          yearId: fields.yearId,
          batchId: fields.batchId,
        },
      },
    });
    const dates = term ?? curriculum.year;
    const canPlan = actor.role === 'ADMIN' || todayIST() <= dates.endsOn.toISOString().slice(0, 10);
    const canEdit =
      actor.role === 'ADMIN' ||
      (todayIST() >= dates.startsOn.toISOString().slice(0, 10) &&
        todayIST() <= dates.endsOn.toISOString().slice(0, 10));
    const templates = canPlan ? await db.instituteDefault.findMany({
      where: { tenantId: actor.tenantId!, kind: 'SYLLABUS', subject: curriculum.subject.name },
      select: { name: true, subject: true, tenant: { select: { instituteType: true } } },
      orderBy: { name: 'asc' },
    }) : [];
    // A type change preserves earlier defaults and teaching history.
    const existing = new Set(topics.map(topic => topic.title.trim().toLowerCase()));
    const suggestions = templates
      .filter(row => row.tenant.instituteType && subjectNames(row.tenant.instituteType).includes(row.subject))
      .map(row => row.name)
      .filter(name => !existing.has(name.toLowerCase()));
    return { ...curriculum, topics, canPlan, canEdit, suggestions };
  }

  @Post()
  async change(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      scope = curriculumScope(actor),
      tenantId = actor.tenantId!;
    const x = parse(operation, body);
    const fields = { tenantId, yearId: x.yearId, batchId: x.batchId, subjectId: x.subjectId };
    return db.$transaction(async (tx) => {
      await lockCalendar(tx, tenantId);
      const curriculum = await tx.batchSubject.findFirst({
        where: { ...scope, ...fields },
        include: { year: true },
      });
      if (!curriculum) throw new NotFoundException('Syllabus unavailable.');
      if (actor.role === 'FACULTY') {
        const term = await tx.batchTerm.findUnique({
          where: {
            tenantId_yearId_batchId: { tenantId, yearId: fields.yearId, batchId: fields.batchId },
          },
        });
        const dates = term ?? curriculum.year;
        if (todayIST() > dates.endsOn.toISOString().slice(0, 10))
          throw new ForbiddenException('This batch period has ended.');
        if (x.action === 'complete' && todayIST() < dates.startsOn.toISOString().slice(0, 10))
          throw new ForbiddenException('Progress can be updated once the batch starts.');
      }
      if (x.action === 'add') {
        const existing = await tx.syllabusTopic.findMany({
          where: fields,
          select: { title: true },
        });
        const names = new Set(existing.map((topic) => topic.title.toLocaleLowerCase()));
        for (const title of x.titles) {
          const key = title.toLocaleLowerCase();
          if (names.has(key))
            throw new ConflictException('Each topic must be unique within the subject.');
          names.add(key);
        }
        if (names.size > 500)
          throw new BadRequestException('A subject can contain up to 500 topics.');
        await tx.syllabusTopic.createMany({
          data: x.titles.map((title) => ({ ...fields, title })),
        });
        await audit(tx, actor, tenantId, 'SYLLABUS_TOPICS_ADDED:' + fields.batchId + ':' + fields.subjectId,
          undefined, { titles: x.titles });
      } else if (x.action === 'rename') {
        const before = await tx.syllabusTopic.findFirst({ where: { ...fields, id: x.topicId }, select: { title: true, completedAt: true } });
        const duplicate = await tx.syllabusTopic.findFirst({
          where: { ...fields, id: { not: x.topicId }, title: x.title },
        });
        if (duplicate) throw new ConflictException('Each topic must be unique within the subject.');
        const changed = await tx.syllabusTopic.updateMany({
          where: { ...fields, id: x.topicId, version: x.version },
          data: { title: x.title, version: { increment: 1 } },
        });
        if (!changed.count)
          throw new ConflictException('Topic changed or unavailable. Refresh and try again.');
        await audit(tx, actor, tenantId, 'SYLLABUS_TOPIC_RENAMED:' + x.topicId,
          before ? { title: before.title, completedAt: before.completedAt?.toISOString() ?? null } : undefined,
          { title: x.title });
      } else if (x.action === 'remove') {
        const before = await tx.syllabusTopic.findFirst({ where: { ...fields, id: x.topicId }, select: { title: true, completedAt: true } });
        if (x.version !== 0)
          throw new ConflictException('Keep topics with existing progress history.');
        const removed = await tx.syllabusTopic.deleteMany({
          where: { ...fields, id: x.topicId, version: 0, completedAt: null },
        });
        if (!removed.count)
          throw new ConflictException('Topic changed or unavailable. Refresh and try again.');
        await audit(tx, actor, tenantId, 'SYLLABUS_TOPIC_REMOVED:' + x.topicId,
          before ? { title: before.title, completedAt: before.completedAt?.toISOString() ?? null } : undefined,
          { removed: true });
      } else {
        const before = await tx.syllabusTopic.findFirst({ where: { ...fields, id: x.topicId }, select: { title: true, completedAt: true } });
        const changed = await tx.syllabusTopic.updateMany({
          where: { ...fields, id: x.topicId, version: x.version },
          data: {
            completedAt: x.completed ? new Date() : null,
            completedBy: x.completed ? actor.memberId : null,
            version: { increment: 1 },
          },
        });
        if (!changed.count)
          throw new ConflictException('Topic changed or unavailable. Refresh and try again.');
        await audit(tx, actor, tenantId,
          `${x.completed ? 'SYLLABUS_TOPIC_COMPLETED' : 'SYLLABUS_TOPIC_REOPENED'}:${x.topicId}`,
          before ? { title: before.title, completedAt: before.completedAt?.toISOString() ?? null } : undefined,
          { title: before?.title ?? null, completedAt: x.completed ? new Date().toISOString() : null });
      }
      return { ok: true };
    });
  }
}
