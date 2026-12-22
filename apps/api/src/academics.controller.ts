import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Req,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth, db } from './access';
import { admin, audit, label, parse } from './controller-utils';
import { lockCalendar, shift, todayIST, weekday } from './calendar';

const id = z.string().min(1).max(191);
const item = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('year'),
    name: label,
    startsOn: z
      .string()
      .date()
      .refine((v) => v >= '1000-01-01'),
    endsOn: z
      .string()
      .date()
      .refine((v) => v >= '1000-01-01'),
  }),
  z.strictObject({ kind: z.literal('program'), name: label }),
  z.strictObject({ kind: z.literal('subject'), name: label }),
  z.strictObject({ kind: z.literal('assignment'), yearId: id, batchId: id, subjectId: id }),
]);

@Controller('academics')
export class AcademicsController {
  @Get()
  async list(@Req() req: Request) {
    const tenantId = admin(await auth(req));
    const where = { tenantId };
    const select = { id: true, name: true };
    const orderBy = { name: 'asc' as const };
    const [years, programs, subjects, batches, assignments, terms, teaching, lessons, syllabus] =
      await db.$transaction([
        db.academicYear.findMany({
          where,
          select: { ...select, startsOn: true, endsOn: true },
          orderBy: { startsOn: 'desc' },
        }),
        db.program.findMany({
          where,
          select: { ...select, standardFeePaise: true, _count: { select: { batches: true } } },
          orderBy,
        }),
        db.subject.findMany({ where, select, orderBy }),
        db.batch.findMany({
          where,
          select: {
            ...select,
            program: true,
            _count: { select: { students: { where: { tenantId, deactivatedAt: null } } } },
          },
          orderBy,
        }),
        db.batchSubject.findMany({
          where,
          select: { yearId: true, batchId: true, subjectId: true },
        }),
        db.batchTerm.findMany({
          where,
          select: { yearId: true, batchId: true, startsOn: true, endsOn: true },
        }),
        db.teachingAssignment.findMany({
          where,
          select: {
            id: true,
            yearId: true,
            batchId: true,
            subjectId: true,
            memberId: true,
            member: { select: { user: { select: { name: true } } } },
          },
        }),
        db.weeklyLesson.findMany({
          where: {
            tenantId,
            lastDate: { gte: todayIST() },
            OR: [{ stoppedOn: null }, { stoppedOn: { gt: todayIST() } }],
          },
          select: {
            id: true,
            assignmentId: true,
            weekday: true,
            startTime: true,
            endTime: true,
            firstDate: true,
            lastDate: true,
            stoppedOn: true,
          },
          orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
        }),
        db.syllabusTopic.groupBy({
          by: ['yearId', 'batchId', 'subjectId'],
          where,
          orderBy: { subjectId: 'asc' },
          _count: { id: true, completedAt: true },
        }),
      ]);
    return {
      years,
      programs,
      subjects,
      batches: batches.map(({ _count, ...batch }) => ({
        ...batch,
        activeStudents: _count.students,
      })),
      assignments,
      terms,
      lessons,
      syllabus: syllabus.map(({ _count, ...row }) => ({
        ...row,
        total: typeof _count === 'object' ? (_count.id ?? 0) : 0,
        completed: typeof _count === 'object' ? (_count.completedAt ?? 0) : 0,
      })),
      teaching: teaching.map(({ member, ...row }) => ({ ...row, teacher: member.user.name })),
    };
  }
  @Patch('programs/:id/fee')
  async setProgramFee(@Req() req: Request, @Param('id') programId: string, @Body() body: unknown) {
    const actor = await auth(req), tenantId = admin(actor);
    const { amount } = parse(z.strictObject({ amount: z.string().regex(/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/) }), body);
    const [rupees, fraction = ''] = amount.split('.');
    const standardFeePaise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
    if (standardFeePaise <= 0) throw new BadRequestException('Enter a positive program fee.');
    return db.$transaction(async tx => {
      const changed = await tx.program.updateMany({ where: { id: programId, tenantId }, data: { standardFeePaise } });
      if (!changed.count) throw new BadRequestException('Program unavailable in this academy.');
      await audit(tx, actor, tenantId, 'PROGRAM_STANDARD_FEE_UPDATED:' + programId);
      return { id: programId, standardFeePaise };
    });
  }

  @Post('batch-plan')
  async batchPlan(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const { yearId, batchId, startsOn, endsOn, subjects } = parse(
      z.strictObject({
        yearId: id,
        batchId: id,
        startsOn: z.string().date(),
        endsOn: z.string().date(),
        subjects: z
          .array(
            z.strictObject({
              subjectId: id,
              memberId: id.optional(),
              memberIds: z.array(id).max(25).optional(),
            }),
          )
          .min(1)
          .max(100),
      }),
      body,
    );
    if (new Set(subjects.map((s) => s.subjectId)).size !== subjects.length)
      throw new BadRequestException('Select each subject once.');
    return db.$transaction(async (tx) => {
      await lockCalendar(tx, tenantId);
      const year = await tx.academicYear.findFirst({ where: { tenantId, id: yearId } });
      const batch = await tx.batch.findFirst({ where: { tenantId, id: batchId } });
      if (!year || !batch)
        throw new BadRequestException('Choose a year and batch from this academy.');
      if (
        startsOn > endsOn ||
        startsOn < year.startsOn.toISOString().slice(0, 10) ||
        endsOn > year.endsOn.toISOString().slice(0, 10)
      )
        throw new BadRequestException('Batch dates must fall within the academic year.');
      const subjectIds = subjects.map((s) => s.subjectId);
      const membersFor = (s: (typeof subjects)[number]) => [
        ...new Set([...(s.memberIds ?? []), ...(s.memberId ? [s.memberId] : [])]),
      ];
      const memberIds = [...new Set(subjects.flatMap(membersFor))];
      if (
        (await tx.subject.count({ where: { tenantId, id: { in: subjectIds } } })) !==
          subjectIds.length ||
        (await tx.membership.count({
          where: {
            tenantId,
            id: { in: memberIds },
            OR: [{ role: 'FACULTY' }, { grants: { some: { role: 'FACULTY' } } }],
            NOT: { student: { is: { deactivatedAt: { not: null } } } },
          },
        })) !== memberIds.length
      )
        throw new BadRequestException('Choose subjects and faculty from this academy.');
      const scope = { tenantId, yearId, batchId };
      const lessons = await tx.weeklyLesson.findMany({
        where: scope,
        select: { firstDate: true, lastDate: true, stoppedOn: true },
      });
      if (
        lessons.some((l) => {
          const end =
            l.stoppedOn && l.stoppedOn <= l.lastDate
              ? shift(l.stoppedOn, -((weekday(l.stoppedOn) - weekday(l.firstDate) + 7) % 7 || 7))
              : l.lastDate;
          return end >= l.firstDate && (l.firstDate < startsOn || end > endsOn);
        })
      )
        throw new ConflictException(
          'Batch dates must include existing scheduled classes and their history.',
        );
      const dates = { startsOn: new Date(startsOn), endsOn: new Date(endsOn) };
      await tx.batchTerm.upsert({
        where: { tenantId_yearId_batchId: scope },
        create: { ...scope, ...dates },
        update: dates,
      });
      await tx.batchSubject.createMany({
        data: subjects.map(({ subjectId }) => ({ ...scope, subjectId })),
        skipDuplicates: true,
      });
      const teaching = subjects.flatMap((subject) =>
        membersFor(subject).map((memberId) => ({
          ...scope,
          subjectId: subject.subjectId,
          memberId,
        })),
      );
      if (teaching.length)
        await tx.teachingAssignment.createMany({ data: teaching, skipDuplicates: true });
      await audit(tx, actor, tenantId, 'BATCH_PLAN_UPDATED:' + batchId + ':' + yearId);
      return { ok: true };
    });
  }
  @Post()
  async create(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const x = parse(item, body);
    try {
      return await db.$transaction(async (tx) => {
        let reference: string;
        if (x.kind === 'assignment') {
          const { yearId, batchId, subjectId } = x;
          const year = await tx.academicYear.findFirst({
            where: { tenantId, id: yearId },
            select: { id: true },
          });
          const batch = await tx.batch.findFirst({
            where: { tenantId, id: batchId },
            select: { id: true },
          });
          const subject = await tx.subject.findFirst({
            where: { tenantId, id: subjectId },
            select: { id: true },
          });
          if (!year || !batch || !subject)
            throw new BadRequestException('Choose a year, batch and subject from this academy.');
          await tx.batchSubject.create({ data: { tenantId, yearId, batchId, subjectId } });
          reference = [yearId, batchId, subjectId].join('/');
        } else {
          const data = { tenantId, name: x.name };
          if (x.kind === 'year') {
            if (x.startsOn >= x.endsOn)
              throw new BadRequestException('End date must be after start date.');
            reference = (
              await tx.academicYear.create({
                data: { ...data, startsOn: new Date(x.startsOn), endsOn: new Date(x.endsOn) },
              })
            ).id;
          } else if (x.kind === 'program') reference = (await tx.program.create({ data })).id;
          else reference = (await tx.subject.create({ data })).id;
        }
        await audit(
          tx,
          actor,
          tenantId,
          'ACADEMIC_' + x.kind.toUpperCase() + '_CREATED:' + reference,
        );
        return { id: reference };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException(
          x.kind === 'assignment'
            ? 'This subject is already assigned for that year and batch.'
            : x.kind === 'year'
              ? 'That year name or date range already exists.'
              : 'That name already exists.',
        );
      throw error;
    }
  }
}
