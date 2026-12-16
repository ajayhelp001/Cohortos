import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Auth } from '../access';
import { scope } from '../admissions';
import { weekday } from '../calendar';

export async function register(tx: Prisma.TransactionClient, a: Auth, date: string, lessonId?: string) {
  const tenantId = a.tenantId;
  if (!tenantId || !a.memberId || !['ADMIN', 'FACULTY', 'PARENT', 'STUDENT'].includes(a.role))
    throw new ForbiddenException();
  const family = a.role === 'PARENT' || a.role === 'STUDENT';
  const allowed = family ? scope(a) : { tenantId };
  const holiday = await tx.holiday.findUnique({ where: { tenantId_date: { tenantId, date } } });
  const grants =
    a.role === 'FACULTY'
      ? await tx.teachingAssignment.findMany({
          where: { tenantId, memberId: a.memberId },
          select: { id: true },
        })
      : [];
  const slots = await tx.weeklyLesson.findMany({
    where: {
      tenantId,
      weekday: weekday(date),
      firstDate: { lte: date },
      lastDate: { gte: date },
      ...(a.role === 'FACULTY'
        ? { memberId: a.memberId, assignmentId: { in: grants.map((g) => g.id) } }
        : {}),
      OR: [{ stoppedOn: null }, { stoppedOn: { gt: date } }, { marks: { some: { date } } }],
      cancellations: { none: { date } },
    },
    orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      batchId: true,
      startTime: true,
      endTime: true,
      stoppedOn: true,
      curriculum: { select: { batch: { select: { name: true } }, subject: { select: { name: true } } } },
    },
  });
  const base = { date, holiday: holiday?.name, family };
  if (!slots.length || holiday) {
    if (lessonId) throw new NotFoundException();
    return { ...base, classes: [] };
  }
  // A register needs one roster. Family summaries need all linked periods.
  if (!family) lessonId ??= slots[0].id;
  const target = slots.filter((s) => !lessonId || s.id === lessonId);
  if (!target.length) throw new NotFoundException();
  const students = await tx.student.findMany({
    where: {
      ...allowed,
      OR: [
        {
          history: {
            some: {
              batchId: { in: target.map((x) => x.batchId) },
              OR: [{ started: null }, { started: { lte: new Date(date + 'T23:59:59.999+05:30') } }],
              AND: [{ OR: [{ ended: null }, { ended: { gt: new Date(date + 'T00:00:00+05:30') } }] }],
            },
          },
        },
        { classMarks: { some: { date, lessonId: { in: target.map((x) => x.id) } } } },
      ],
    },
    select: {
      id: true,
      enrollment: true,
      deactivatedAt: true,
      member: {
        select: {
          user: { select: { name: true } },
          identities: { where: { kind: 'EID' }, select: { code: true } },
        },
      },
      history: { select: { started: true, ended: true, batchId: true } },
    },
    orderBy: { enrollment: 'asc' },
  });
  const classes = slots.flatMap((s) => {
    const at = new Date(date + 'T' + s.startTime + ':00+05:30');
    const ids = (lessonId && lessonId !== s.id ? [] : students)
      .filter(
        (x) =>
          (!x.deactivatedAt || x.deactivatedAt > at) &&
          x.history.some(
            (h) =>
              h.batchId === s.batchId && (!h.started || h.started <= at) && (!h.ended || h.ended > at),
          ),
      )
      .map((x) => x.id);
    return [
      {
        id: s.id,
        subject: s.curriculum.subject.name,
        batch: s.curriculum.batch.name,
        start: s.startTime,
        end: s.endTime,
        started: at.getTime() <= Date.now(),
        ids,
        closed: !!s.stoppedOn && s.stoppedOn <= date,
      },
    ];
  });
  const marks = await tx.classMark.findMany({
    where: {
      tenantId,
      date,
      lessonId: { in: target.map((x) => x.id) },
      ...(family ? { studentId: { in: students.map((x) => x.id) } } : {}),
    },
    orderBy: { version: 'desc' },
    select: {
      lessonId: true,
      studentId: true,
      status: true,
      version: true,
      source: true,
      reason: true,
      createdAt: true,
      actorId: true,
    },
  });
  const people = new Map(students.map((x) => [x.id, x]));
  const actors = family
    ? []
    : await tx.user.findMany({
        where: { id: { in: [...new Set(marks.map((m) => m.actorId))] } },
        select: { id: true, name: true },
      });
  const names = new Map(actors.map((x) => [x.id, x.name]));
  const records = new Map<string, typeof marks>();
  for (const m of marks) {
    const key = m.lessonId + ':' + m.studentId;
    if (!records.has(key)) records.set(key, []);
    records.get(key)!.push(m);
  }
  const visible = classes.flatMap(({ ids, closed, ...slot }) => {
    const enrolled = new Set(closed ? [] : ids);
    for (const m of marks) if (m.lessonId === slot.id) enrolled.add(m.studentId);
    if (family && !enrolled.size) return [];
    const rows =
      family || !lessonId || lessonId === slot.id
        ? Array.from(enrolled).flatMap((id) => {
            const student = people.get(id);
            if (!student) return [];
            const log = records.get(slot.id + ':' + id) ?? [];
            return [
              {
                id,
                name: student.member.user.name,
                code: student.member.identities[0]?.code ?? student.enrollment,
                status: log[0]?.status ?? 'PENDING',
                version: log[0]?.version ?? 0,
                history: family
                  ? []
                  : log.map((m) => ({
                      status: m.status,
                      source: m.source,
                      at: m.createdAt,
                      by: names.get(m.actorId) ?? 'Former user',
                      reason: m.reason,
                    })),
              },
            ];
          })
        : [];
    return [{ ...slot, rows }];
  });
  if (lessonId && !visible.some((x) => x.id === lessonId)) throw new NotFoundException();
  return { ...base, classes: visible };
}
