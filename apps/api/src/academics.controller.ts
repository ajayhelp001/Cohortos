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
import { installmentTemplateInput, parseTemplate } from './installment-template';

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
  @Get('batch-templates')
  async batchTemplates(@Req() req: Request) {
    const tenantId = admin(await auth(req));
    const rows = await db.instituteDefault.findMany({
      where: { tenantId, kind: 'BATCH', subject: '', tenant: { instituteType: { not: null } } },
      select: { name: true },
      orderBy: { name: 'asc' },
    });
    return rows.map(row => row.name);
  }

  @Get()
  async list(@Req() req: Request) {
    const tenantId = admin(await auth(req));
    const where = { tenantId };
    const select = { id: true, name: true };
    const orderBy = { name: 'asc' as const };
    const academy = await db.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { instituteType: true } });
    const [years, programs, subjects, batches, assignments, terms, teaching, lessons, syllabus] =
      await db.$transaction([
        db.academicYear.findMany({
          where,
          select: { ...select, startsOn: true, endsOn: true },
          orderBy: { startsOn: 'desc' },
        }),
        db.program.findMany({
          where,
          select: { ...select, standardFeePaise: true, registrationFeePaise: true, installmentTemplate: true, status: true, yearLabel: true, examType: true, level: true, startsOn: true, endsOn: true, _count: { select: { batches: true } } },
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
      instituteType: academy.instituteType,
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
    const { amount, registrationAmount } = parse(z.strictObject({ amount: z.string().regex(/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/), registrationAmount: z.string().regex(/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/).nullable().optional() }), body);
    const [rupees, fraction = ''] = amount.split('.');
    const standardFeePaise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
    if (standardFeePaise <= 0) throw new BadRequestException('Enter a positive program fee.');
    return db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM Program WHERE id=${programId} AND tenantId=${tenantId} FOR UPDATE`;
      const current = await tx.program.findFirst({ where: { id: programId, tenantId }, select: { standardFeePaise: true, registrationFeePaise: true } });
      if (!current) throw new BadRequestException('Program unavailable in this academy.');
      const registrationFeePaise = registrationAmount === undefined ? current.registrationFeePaise : registrationAmount === null ? null : (() => { const [r, f = ''] = registrationAmount.split('.'); return Number(r) * 100 + Number(f.padEnd(2, '0')); })();
      if (registrationFeePaise != null && (registrationFeePaise <= 0 || registrationFeePaise > standardFeePaise)) throw new BadRequestException('Admission payment must be positive and no more than the program fee.');
      const changed = await tx.program.updateMany({ where: { id: programId, tenantId }, data: { standardFeePaise, ...(registrationAmount !== undefined ? { registrationFeePaise } : {}) } });
      if (!changed.count) throw new BadRequestException('Program unavailable in this academy.');
      await audit(tx, actor, tenantId, 'PROGRAM_STANDARD_FEE_UPDATED:' + programId,
        { standardFeePaise: current.standardFeePaise, registrationFeePaise: current.registrationFeePaise },
        { standardFeePaise, registrationFeePaise });
      return { id: programId, standardFeePaise, registrationFeePaise };
    });
  }

  @Patch('programs/:id/installments')
  async setInstallmentTemplate(@Req() req: Request, @Param('id') programId: string, @Body() body: unknown) {
    const actor = await auth(req), tenantId = admin(actor);
    const { rows } = parse(installmentTemplateInput, body);
    const template = parseTemplate(rows);
    return db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM Program WHERE id=${programId} AND tenantId=${tenantId} FOR UPDATE`;
      const before = await tx.program.findFirst({ where: { id: programId, tenantId }, select: { installmentTemplate: true } });
      if (!before) throw new BadRequestException('Program unavailable in this academy.');
      const changed = await tx.program.updateMany({ where: { id: programId, tenantId }, data: { installmentTemplate: template } });
      if (!changed.count) throw new BadRequestException('Program unavailable in this academy.');
      await audit(tx, actor, tenantId, 'PROGRAM_INSTALLMENT_TEMPLATE_UPDATED:' + programId,
        { installmentTemplate: before.installmentTemplate }, { installmentTemplate: template });
      return { id: programId, rows: template };
    });
  }
  @Patch('programs/:id/status')
  async setProgramStatus(@Req() req: Request, @Param('id') programId: string, @Body() body: unknown) {
    const actor = await auth(req), tenantId = admin(actor);
    const { status } = parse(z.strictObject({ status: z.enum(['OPEN', 'CLOSED']) }), body);
    return db.$transaction(async tx => {
      const program = await tx.program.findFirst({ where: { id: programId, tenantId }, select: { status: true } });
      if (!program) throw new BadRequestException('Program unavailable in this academy.');
      if (program.status !== status) {
        await tx.program.update({ where: { id: programId }, data: { status } });
        await audit(tx, actor, tenantId, 'PROGRAM_' + status + ':' + programId,
          { status: program.status }, { status });
      }
      return { id: programId, status };
    });
  }
  @Patch('programs/:id/details')
  async setProgramDetails(@Req() req: Request, @Param('id') programId: string, @Body() body: unknown) {
    const actor = await auth(req), tenantId = admin(actor);
    const details = parse(z.strictObject({
      yearLabel: z.string().trim().min(4).max(20).nullable(),
      examType: z.enum(['JEE', 'NEET', 'JEE_NEET']).nullable(),
      level: z.enum(['11TH', '12TH', 'DROPPER']).nullable(),
      startsOn: z.string().date().nullable(),
      endsOn: z.string().date().nullable(),
    }), body);
    if (!!details.startsOn !== !!details.endsOn || (details.startsOn && details.endsOn && details.startsOn >= details.endsOn))
      throw new BadRequestException('Choose both program dates, with the end after the start.');
    return db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM Program WHERE id=${programId} AND tenantId=${tenantId} FOR UPDATE`;
      const before = await tx.program.findFirst({ where: { id: programId, tenantId }, select: {
        yearLabel: true, examType: true, level: true, startsOn: true, endsOn: true,
      } });
      if (!before) throw new BadRequestException('Program unavailable in this academy.');
      const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { instituteType: true } });
      if (details.examType && tenant.instituteType && tenant.instituteType !== 'JEE_NEET' && details.examType !== tenant.instituteType)
        throw new BadRequestException('Exam type is unavailable for this academy.');
      const changed = await tx.program.updateMany({ where: { id: programId, tenantId }, data: {
        ...details, startsOn: details.startsOn ? new Date(details.startsOn) : null, endsOn: details.endsOn ? new Date(details.endsOn) : null,
      } });
      if (!changed.count) throw new BadRequestException('Program unavailable in this academy.');
      await audit(tx, actor, tenantId, 'PROGRAM_DETAILS_UPDATED:' + programId,
        { ...before, startsOn: before.startsOn?.toISOString().slice(0, 10) ?? null,
          endsOn: before.endsOn?.toISOString().slice(0, 10) ?? null }, details);
      return { id: programId, ...details };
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
      const priorTerm = await tx.batchTerm.findUnique({ where: { tenantId_yearId_batchId: scope },
        select: { startsOn: true, endsOn: true } });
      const priorSubjects = await tx.batchSubject.findMany({ where: scope, select: { subjectId: true } });
      const priorTeaching = await tx.teachingAssignment.findMany({ where: scope,
        select: { subjectId: true, memberId: true } });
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
      await audit(tx, actor, tenantId, 'BATCH_PLAN_UPDATED:' + batchId + ':' + yearId,
        { startsOn: priorTerm?.startsOn?.toISOString().slice(0, 10) ?? null,
          endsOn: priorTerm?.endsOn?.toISOString().slice(0, 10) ?? null,
          subjects: priorSubjects.map(row => row.subjectId).sort(),
          teaching: priorTeaching.map(row => `${row.subjectId}:${row.memberId}`).sort() },
        { startsOn, endsOn, subjects: subjectIds.slice().sort(),
          teaching: teaching.map(row => `${row.subjectId}:${row.memberId}`).sort() });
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
