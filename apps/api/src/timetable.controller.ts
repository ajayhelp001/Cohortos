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
import { lockCalendar, nearestFreeTimes, todayIST, weekday, shift } from './calendar';
import { timetableNotices, readTimetableNotices } from './timetable-notices';

const day = z
  .string()
  .date()
  .refine((d) => d >= '1001-01-01' && d < '9999-12-25', 'Invalid calendar date');
const time = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Use 24-hour time');
const id = z.string().min(1).max(191);
const schedule = z.strictObject({
  assignmentId: id,
  firstDate: day,
  lastDate: day,
  startTime: time,
  endTime: time,
});
const editTarget = { lessonId: id, fromDate: day };
const schedulePreview = z.union([schedule, schedule.extend(editTarget)]);
const weeklySchedule = schedule.extend({
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
});
const mutation = z.discriminatedUnion('action', [
  schedule.extend({ action: z.literal('schedule') }),
  schedule.extend({ action: z.literal('reschedule'), ...editTarget }),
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
const nowIST = () => new Date(Date.now() + 330 * 60000).toISOString();
const endOfSeries = ({ stoppedOn, lastDate }: { stoppedOn: string | null; lastDate: string }) =>
  stoppedOn && stoppedOn <= lastDate ? shift(stoppedOn, -7) : lastDate;

async function editableLesson(
  tx: Prisma.TransactionClient,
  tenantId: string,
  lessonId: string,
  from: string,
) {
  const row = await tx.weeklyLesson.findUnique({
    where: { tenantId_id: { tenantId, id: lessonId } },
    include: {
      curriculum: { select: { subject: title } },
      cancellations: { where: { date: { gte: from } } },
    },
  });
  if (
    !row ||
    weekday(from) !== row.weekday ||
    from < row.firstDate ||
    from > row.lastDate ||
    (row.stoppedOn && from >= row.stoppedOn)
  )
    throw unavailable();
  if (from + 'T' + row.startTime <= nowIST().slice(0, 16))
    throw new ConflictException('Only upcoming classes can be edited. Choose a future session.');
  if (
    await tx.classMark.findFirst({
      where: { tenantId, lessonId, date: { gte: from } },
      select: { id: true },
    })
  )
    throw new ConflictException('Attendance already exists for this part of the series.');
  return row;
}

async function checkSchedule(
  tx: Prisma.TransactionClient,
  tenantId: string,
  x: z.infer<typeof schedulePreview>,
  suggestTimes = false,
) {
  const when = x.firstDate;
  if (when < todayIST()) throw new BadRequestException('Past dates cannot be changed.');
  if (x.startTime >= x.endTime || when > x.lastDate)
    throw new BadRequestException('Check the date range and class times.');
  const from = 'lessonId' in x ? x.fromDate : undefined;
  const original =
    'lessonId' in x ? await editableLesson(tx, tenantId, x.lessonId, x.fromDate) : undefined;
  const now = nowIST();
  if (original && when + 'T' + x.startTime <= now.slice(0, 16))
    throw new BadRequestException('Choose a new start time in the future.');
  if (original && from && shift(from, -7) >= original.firstDate && when <= shift(from, -7))
    throw new BadRequestException('Choose a date after the last session kept in this series.');
  const link = await tx.teachingAssignment.findFirst({
    where: {
      id: x.assignmentId,
      tenantId,
      member: {
        OR: [{ role: 'FACULTY' }, { grants: { some: { role: 'FACULTY' } } }],
        NOT: { student: { is: { deactivatedAt: { not: null } } } },
      },
    },
    include: { curriculum: { include: { year: true, subject: title } } },
  });
  if (!link) throw unavailable();
  const { year } = link.curriculum;
  const term = await tx.batchTerm.findUnique({
    where: { tenantId_yearId_batchId: { tenantId, yearId: link.yearId, batchId: link.batchId } },
  });
  if (
    when < year.startsOn.toISOString().slice(0, 10) ||
    x.lastDate > year.endsOn.toISOString().slice(0, 10)
  )
    throw new BadRequestException('Choose dates within the assigned academic year.');
  if (
    term &&
    (when < term.startsOn.toISOString().slice(0, 10) ||
      x.lastDate > term.endsOn.toISOString().slice(0, 10))
  )
    throw new BadRequestException('Choose dates within the batch start and end dates.');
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
      ...(!suggestTimes ? { startTime: { lt: x.endTime }, endTime: { gt: x.startTime } } : {}),
      AND: [
        { OR: [{ memberId: link.memberId }, { batchId: link.batchId }] },
        { OR: [{ stoppedOn: null }, { stoppedOn: { gt: when } }] },
      ],
    },
    select: {
      id: true,
      memberId: true,
      batchId: true,
      firstDate: true,
      stoppedOn: true,
      startTime: true,
      endTime: true,
      member: { select: { user: title } },
      curriculum: { select: { batch: title, subject: title } },
    },
  });
  // Both first dates are occurrences on the same weekday.
  const bookings = candidates.flatMap((candidate) => {
    const date = candidate.firstDate > when ? candidate.firstDate : when;
    if (candidate.id === original?.id && from && date >= from) return [];
    return candidate.stoppedOn && date >= candidate.stoppedOn ? [] : [{ ...candidate, date }];
  });
  const conflicts = bookings
    .filter((candidate) => candidate.startTime < x.endTime && candidate.endTime > x.startTime)
    .map((candidate) => {
      const teacher = candidate.memberId === link.memberId;
      const batch = candidate.batchId === link.batchId;
      return {
        id: candidate.id,
        date: candidate.date,
        start: candidate.startTime,
        end: candidate.endTime,
        teacher: candidate.member.user.name,
        batch: candidate.curriculum.batch.name,
        subject: candidate.curriculum.subject.name,
        reason: teacher && batch ? 'Teacher and batch' : teacher ? 'Teacher' : 'Batch',
      };
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || a.id.localeCompare(b.id),
    );
  const suggestions =
    suggestTimes && conflicts.length
      ? nearestFreeTimes(
          x.startTime,
          x.endTime,
          bookings,
          original && when === now.slice(0, 10) ? now.slice(11, 16) : undefined,
        )
      : [];
  return { link, dow, lastDate, conflicts, suggestions, original, bookings };
}

function weeklyOccurrences(input: z.infer<typeof weeklySchedule>) {
  const { weekdays, ...fields } = input;
  if (new Set(weekdays).size !== weekdays.length || fields.firstDate > fields.lastDate)
    throw new BadRequestException('Choose distinct weekdays and a valid date range.');
  const slots = weekdays.map((dow) => ({
    ...fields,
    firstDate: shift(fields.firstDate, (dow - weekday(fields.firstDate) + 7) % 7),
  }));
  if (slots.some((slot) => slot.firstDate > slot.lastDate))
    throw new BadRequestException('Every selected weekday must occur within the date range.');
  return slots.sort((a, b) => a.firstDate.localeCompare(b.firstDate));
}

async function createScheduledLesson(
  tx: Prisma.TransactionClient,
  tenantId: string,
  x: z.infer<typeof schedule>,
  checked: Awaited<ReturnType<typeof checkSchedule>>,
) {
  const { link, dow, lastDate, original } = checked;
  const { memberId, yearId, batchId, subjectId } = link;
  const row = await tx.weeklyLesson.create({
    data: {
      tenantId,
      assignmentId: link.id,
      memberId,
      yearId,
      batchId,
      subjectId,
      weekday: dow,
      firstDate: x.firstDate,
      lastDate,
      startTime: x.startTime,
      endTime: x.endTime,
    },
  });
  await tx.timetableNotice.create({
    data: {
      tenantId,
      batchId,
      title: link.curriculum.subject.name,
      kind: original ? 'updated' : 'scheduled',
      date: x.firstDate,
      startTime: row.startTime,
      endTime: row.endTime,
    },
  });
  return row;
}

@Controller('timetable')
export class TimetableController {
  @Get()
  async week(@Req() req: Request, @Query() query: unknown) {
    const actor = await auth(req);
    if (!actor.tenantId || !actor.memberId || actor.role === 'STAFF')
      throw new ForbiddenException();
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
          select: {
            id: true,
            batchId: true,
            enrollment: true,
            member: { select: { user: title } },
          },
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
        ...(actor.role === 'ADMIN'
          ? {
              assignmentId: r.assignmentId,
              memberId: r.memberId,
              lastDate: endOfSeries(r),
            }
          : {}),
      });
      const on = shift(monday, (r.weekday + 6) % 7);
      // Jump directly to the next weekday, then skip only actual exceptions.
      let next =
        r.firstDate > today ? r.firstDate : shift(today, (r.weekday - weekday(today) + 7) % 7);
      while (
        valid(next) &&
        (closed.has(next) ||
          cancelled.has(next) ||
          (next === today && r.startTime <= now.slice(11, 16)))
      )
        next = shift(next, 7);
      return {
        current: valid(on) ? [occurrence(on)] : [],
        next: valid(next) ? [occurrence(next)] : [],
      };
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
  @Get('preview')
  async preview(@Req() req: Request, @Query() query: unknown) {
    const tenantId = admin(await auth(req));
    const input = parse(schedulePreview, query);
    const { conflicts, suggestions } = await db.$transaction((tx) =>
      checkSchedule(tx, tenantId, input, true),
    );
    return { conflicts, suggestions };
  }

  @Get('notices')
  async notices(@Req() req: Request) {
    return timetableNotices(await auth(req));
  }

  @Post('preview-weekly')
  async previewWeekly(@Req() req: Request, @Body() body: unknown) {
    const tenantId = admin(await auth(req));
    const input = parse(weeklySchedule, body);
    const slots = weeklyOccurrences(input);
    if (input.firstDate < todayIST())
      throw new BadRequestException('Past dates cannot be changed.');
    return db.$transaction(async (tx) => {
      const results = [];
      for (const slot of slots) results.push(await checkSchedule(tx, tenantId, slot, true));
      const conflicts = results.flatMap((result) => result.conflicts);
      return {
        conflicts,
        suggestions: conflicts.length
          ? nearestFreeTimes(
              input.startTime,
              input.endTime,
              results.flatMap((result) => result.bookings),
            )
          : [],
      };
    });
  }

  @Post('schedule-weekly')
  async scheduleWeekly(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const input = parse(weeklySchedule, body);
    const slots = weeklyOccurrences(input);
    if (input.firstDate < todayIST())
      throw new BadRequestException('Past dates cannot be changed.');
    return db.$transaction(async (tx) => {
      await lockCalendar(tx, tenantId);
      const ids: string[] = [];
      for (const slot of slots) {
        const checked = await checkSchedule(tx, tenantId, slot);
        const conflict = checked.conflicts[0];
        if (conflict)
          throw new ConflictException(
            `${conflict.reason} booked on ${conflict.date}, ${conflict.start}–${conflict.end} IST. Check availability again.`,
          );
        const row = await createScheduledLesson(tx, tenantId, slot, checked);
        ids.push(row.id);
        await audit(tx, actor, tenantId, 'TIMETABLE_SCHEDULE:' + row.id);
      }
      return { ids, firstDate: slots[0].firstDate };
    });
  }

  @Post('notices/read')
  async readNotices(@Req() req: Request, @Body() body: unknown) {
    const { ids } = parse(
      z.strictObject({ ids: z.array(z.string().length(64)).min(1).max(500) }),
      body,
    );
    await readTimetableNotices(await auth(req), ids);
    return { ok: true };
  }

  @Post()
  async save(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const x = parse(mutation, body);
    try {
      return await db.$transaction(async (tx) => {
        await lockCalendar(tx, tenantId);
        const when = 'firstDate' in x ? x.firstDate : x.date;
        if (when < todayIST()) throw new BadRequestException('Past dates cannot be changed.');
        if (
          (x.action === 'holiday' || x.action === 'cancel' || x.action === 'stop') &&
          (await tx.classMark.findFirst({
            where: {
              tenantId,
              date: when,
              ...(x.action === 'holiday' ? {} : { lessonId: x.lessonId }),
            },
            select: { id: true },
          }))
        )
          throw new ConflictException(
            'Attendance already recorded. Keep this class and correct attendance in the register.',
          );
        let ref = when;
        let auditBefore: Record<string, unknown> | undefined;
        if (x.action === 'schedule' || x.action === 'reschedule') {
          const checked = await checkSchedule(tx, tenantId, x);
          const { link, dow, lastDate, conflicts, original } = checked;
          auditBefore = original ? { assignmentId: original.assignmentId, firstDate: original.firstDate,
            lastDate: original.lastDate, startTime: original.startTime, endTime: original.endTime,
            stoppedOn: original.stoppedOn } : undefined;
          const clash = conflicts[0];
          if (clash)
            throw new ConflictException(
              clash.reason +
                ' already booked on ' +
                clash.date +
                ', ' +
                clash.start +
                '-' +
                clash.end +
                ' IST: ' +
                clash.batch +
                ' / ' +
                clash.subject +
                ' / ' +
                clash.teacher +
                '.',
            );
          const { batchId } = link;
          if (x.action === 'reschedule' && original) {
            if (
              original.assignmentId === link.id &&
              when === x.fromDate &&
              lastDate === endOfSeries(original) &&
              x.startTime === original.startTime &&
              x.endTime === original.endTime
            )
              return { id: original.id, changed: false };
            await tx.weeklyLesson.update({
              where: { tenantId_id: { tenantId, id: original.id } },
              data: { stoppedOn: x.fromDate },
            });
          }
          const row = await createScheduledLesson(tx, tenantId, x, checked);
          if (original?.batchId === batchId) {
            const dates = original.cancellations.filter(
              (item) =>
                item.date > when &&
                item.date <= lastDate &&
                (!original.stoppedOn || item.date < original.stoppedOn) &&
                weekday(item.date) === dow,
            );
            if (dates.length)
              await tx.lessonCancellation.createMany({
                data: dates.map(({ date }) => ({ tenantId, lessonId: row.id, date })),
              });
          }
          if (x.action === 'reschedule' && original && original.batchId !== batchId)
            await tx.timetableNotice.create({
              data: {
                tenantId,
                batchId: original.batchId,
                title: original.curriculum.subject.name,
                kind: 'removed',
                date: x.fromDate,
                startTime: original.startTime,
                endTime: original.endTime,
              },
            });
          ref = row.id;
        } else if (x.action === 'holiday') {
          if (x.action === 'holiday') await tx.holiday.create({ data: { tenantId, date: when, name: x.name } });
        } else if (x.action === 'reopen') {
          const holiday = await tx.holiday.findUnique({ where: { tenantId_date: { tenantId, date: when } }, select: { name: true } });
          auditBefore = holiday ? { date: when, name: holiday.name } : undefined;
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
          auditBefore = { firstDate: row.firstDate, lastDate: row.lastDate, startTime: row.startTime,
            endTime: row.endTime, stoppedOn: row.stoppedOn };
          const event = { tenantId, lessonId: row.id, date: when };
          if (x.action === 'stop')
            await tx.weeklyLesson.update({
              where: { id: row.id, tenantId },
              data: { stoppedOn: when },
            });
          else if (x.action === 'cancel') await tx.lessonCancellation.create({ data: event });
          else if (!(await tx.lessonCancellation.deleteMany({ where: event })).count)
            throw unavailable();
          ref = row.id + ':' + when;
        }
        const auditRef = x.action === 'reschedule' ? x.lessonId + ':' + ref : ref;
        let after: Record<string, unknown>;
        if (x.action === 'schedule') after = { assignmentId: x.assignmentId, firstDate: x.firstDate,
          lastDate: x.lastDate, startTime: x.startTime, endTime: x.endTime };
        else if (x.action === 'reschedule') after = { assignmentId: x.assignmentId, fromDate: x.fromDate,
          firstDate: x.firstDate, lastDate: x.lastDate, startTime: x.startTime, endTime: x.endTime };
        else if (x.action === 'holiday') after = { date: when, name: x.name };
        else if (x.action === 'reopen') after = { date: when, removed: true };
        else after = { lessonId: x.lessonId, date: when, action: x.action };
        await audit(tx, actor, tenantId, 'TIMETABLE_' + x.action.toUpperCase() + ':' + auditRef, auditBefore, after);
        return { id: ref };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('This change is already on the timetable.');
      throw e;
    }
  }
}
