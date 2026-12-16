import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Req,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth, db } from './access';
import { admin, audit, label, parse } from './controller-utils';
import { scope } from './admissions';
import { lockCalendar, todayIST, weekday, shift } from './calendar';

const day = z
  .string()
  .date()
  .refine((d) => d >= '1001-01-01' && d < '9999-12-25', 'Invalid calendar date');
const time = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Use 24-hour time');
const id = z.string().min(1).max(191);
const mutation = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('schedule'),
    assignmentId: id,
    firstDate: day,
    lastDate: day,
    startTime: time,
    endTime: time,
  }),
  z.strictObject({ action: z.literal('holiday'), date: day, name: label }),
  z.strictObject({ action: z.literal('reopen'), date: day, confirmed: z.literal(true) }),
  z.strictObject({
    action: z.enum(['cancel', 'restore', 'stop']),
    date: day,
    lessonId: id,
    confirmed: z.literal(true),
  }),
]);
const unavailable = () => new NotFoundException('Schedule unavailable. Refresh and try again.');
const title = { select: { name: true } };
@Controller('timetable')
export class TimetableController {
  @Get()
  async week(@Req() req: Request, @Query() query: unknown) {
    const actor = await auth(req);
    if (!actor.tenantId || !actor.memberId || actor.role === 'STAFF') throw new ForbiddenException();
    const tenantId = actor.tenantId;
    const { date = todayIST(), child } = parse(
      z.strictObject({ date: day.optional(), child: id.optional() }),
      query,
    );
    const monday = shift(date, -((weekday(date) + 6) % 7)),
      sunday = shift(monday, 6);
    const family = actor.role === 'PARENT' || actor.role === 'STUDENT';
    const linked = family
      ? await db.student.findMany({
          where: scope(actor),
          select: { id: true, batchId: true, enrollment: true, member: { select: { user: title } } },
          orderBy: { enrollment: 'asc' },
        })
      : [];
    const selected = child ? linked.find((x) => x.id === child) : linked[0];
    if (child && (!selected || actor.role !== 'PARENT')) throw new ForbiddenException();
    const children =
      actor.role === 'PARENT'
        ? linked.map((x) => ({ id: x.id, name: x.member.user.name, code: x.enrollment }))
        : [];
    if (family && !selected)
      return { monday, children, holidays: [], lessons: [], upcoming: [], noEnrollment: true };
    const now = new Date(Date.now() + 330 * 60000).toISOString();
    const today = now.slice(0, 10);
    const dates = { OR: [{ date: { gte: monday, lte: sunday } }, { date: { gte: today } }] };
    const [holidays, rows] = await db.$transaction([
      db.holiday.findMany({ where: { tenantId, ...dates }, select: { date: true, name: true } }),
      db.weeklyLesson.findMany({
        where: {
          tenantId,
          OR: [
            {
              firstDate: { lte: sunday },
              lastDate: { gte: monday },
              OR: [{ stoppedOn: null }, { stoppedOn: { gt: monday } }],
            },
            { lastDate: { gte: today }, OR: [{ stoppedOn: null }, { stoppedOn: { gt: today } }] },
          ],
          ...(selected ? { batchId: selected.batchId } : {}),
          ...(actor.role === 'FACULTY' ? { memberId: actor.memberId } : {}),
        },
        orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
        include: {
          member: { select: { user: title } },
          curriculum: { select: { batch: title, subject: title, year: title } },
          cancellations: { where: dates, select: { date: true } },
        },
      }),
    ]);
    const closed = new Set(holidays.map((h) => h.date));
    const periods = rows.map((r) => {
      const cancelled = new Set(r.cancellations.map((c) => c.date));
      const valid = (on: string) =>
        on >= r.firstDate && on <= r.lastDate && (!r.stoppedOn || on < r.stoppedOn);
      const occurrence = (on: string) => ({
        id: r.id,
        date: on,
        firstDate: r.firstDate,
        start: r.startTime,
        end: r.endTime,
        teacher: r.member.user.name,
        batch: r.curriculum.batch.name,
        subject: r.curriculum.subject.name,
        year: r.curriculum.year.name,
        cancelled: cancelled.has(on),
        continues: valid(shift(on, 7)),
      });
      const on = shift(monday, (r.weekday + 6) % 7);
      // Jump directly to the next weekday, then skip only actual exceptions.
      let next = r.firstDate > today ? r.firstDate : shift(today, (r.weekday - weekday(today) + 7) % 7);
      while (
        valid(next) &&
        (closed.has(next) || cancelled.has(next) || (next === today && r.startTime <= now.slice(11, 16)))
      )
        next = shift(next, 7);
      return { current: valid(on) ? [occurrence(on)] : [], next: valid(next) ? [occurrence(next)] : [] };
    });
    return {
      monday,
      children,
      holidays: holidays.filter((h) => h.date >= monday && h.date <= sunday),
      lessons: periods.flatMap((p) => p.current),
      upcoming: periods
        .flatMap((p) => p.next)
        .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)),
    };
  }
  @Post()
  async save(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const x = parse(mutation, body);
    try {
      return await db.$transaction(async (tx) => {
        await lockCalendar(tx, tenantId);
        const when = x.action === 'schedule' ? x.firstDate : x.date;
        if (when < todayIST()) throw new BadRequestException('Past dates cannot be changed.');
        if (
          (x.action === 'holiday' || x.action === 'cancel' || x.action === 'stop') &&
          (await tx.classMark.findFirst({
            where: { tenantId, date: when, ...(x.action === 'holiday' ? {} : { lessonId: x.lessonId }) },
            select: { id: true },
          }))
        )
          throw new ConflictException(
            'Attendance already recorded. Keep this class and correct attendance in the register.',
          );
        let ref = when;
        if (x.action === 'schedule') {
          if (x.startTime >= x.endTime || x.firstDate > x.lastDate)
            throw new BadRequestException('Check the date range and class times.');
          const link = await tx.teachingAssignment.findFirst({
            where: {
              id: x.assignmentId,
              tenantId,
              member: {
                OR: [{ role: 'FACULTY' }, { grants: { some: { role: 'FACULTY' } } }],
                NOT: { student: { is: { deactivatedAt: { not: null } } } },
              },
            },
            include: { curriculum: { include: { year: true } } },
          });
          if (!link) throw unavailable();
          const { memberId, yearId, batchId, subjectId } = link;
          const year = link.curriculum.year;
          if (
            when < year.startsOn.toISOString().slice(0, 10) ||
            x.lastDate > year.endsOn.toISOString().slice(0, 10)
          )
            throw new BadRequestException('Choose dates within the assigned academic year.');
          const dow = weekday(when);
          const lastDate = shift(x.lastDate, -((weekday(x.lastDate) - dow + 7) % 7));
          if (await tx.holiday.findUnique({ where: { tenantId_date: { tenantId, date: when } } }))
            throw new ConflictException('The first class falls on a holiday. Select another date.');
          const candidates = await tx.weeklyLesson.findMany({
            where: {
              tenantId,
              weekday: dow,
              firstDate: { lte: lastDate },
              lastDate: { gte: when },
              startTime: { lt: x.endTime },
              endTime: { gt: x.startTime },
              AND: [
                { OR: [{ memberId }, { batchId }] },
                { OR: [{ stoppedOn: null }, { stoppedOn: { gt: when } }] },
              ],
            },
            select: { memberId: true, startTime: true, endTime: true, firstDate: true, stoppedOn: true },
          });
          const clash = candidates.find((c) => !c.stoppedOn || c.stoppedOn > c.firstDate);
          if (clash)
            throw new ConflictException(
              (clash.memberId === memberId ? 'Teacher' : 'Batch') +
                ' already booked ' +
                clash.startTime +
                '–' +
                clash.endTime +
                ' IST. Choose another time.',
            );
          const row = await tx.weeklyLesson.create({
            data: {
              tenantId,
              assignmentId: link.id,
              memberId,
              yearId,
              batchId,
              subjectId,
              weekday: dow,
              firstDate: when,
              lastDate,
              startTime: x.startTime,
              endTime: x.endTime,
            },
          });
          ref = row.id;
        } else if (x.action === 'holiday') {
          await tx.holiday.create({ data: { tenantId, date: when, name: x.name } });
        } else if (x.action === 'reopen') {
          if (!(await tx.holiday.deleteMany({ where: { tenantId, date: when } })).count)
            throw unavailable();
        } else {
          const row = await tx.weeklyLesson.findFirst({ where: { tenantId, id: x.lessonId } });
          if (
            !row ||
            row.weekday !== weekday(when) ||
            when < row.firstDate ||
            when > row.lastDate ||
            (row.stoppedOn && when >= row.stoppedOn)
          )
            throw unavailable();
          const event = { tenantId, lessonId: row.id, date: when };
          if (x.action === 'stop')
            await tx.weeklyLesson.update({ where: { id: row.id, tenantId }, data: { stoppedOn: when } });
          else if (x.action === 'cancel') await tx.lessonCancellation.create({ data: event });
          else if (!(await tx.lessonCancellation.deleteMany({ where: event })).count)
            throw unavailable();
          ref = row.id + ':' + when;
        }
        await audit(tx, actor, tenantId, 'TIMETABLE_' + x.action.toUpperCase() + ':' + ref);
        return { id: ref };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('This change is already on the timetable.');
      throw e;
    }
  }
}
