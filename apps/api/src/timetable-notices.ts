import { ForbiddenException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { db, type Auth } from './access';
import { scope } from './admissions';

async function feed(actor: Auth) {
  const { tenantId, memberId, role } = actor;
  if (!tenantId || !memberId || (role !== 'STUDENT' && role !== 'PARENT')) throw new ForbiddenException();
  const students = await db.student.findMany({
    where: scope(actor),
    select: { id: true, batchId: true, member: { select: { user: { select: { name: true } } } } },
    orderBy: { id: 'asc' },
  });
  const batchIds = [...new Set(students.map((student) => student.batchId))];
  const rows = batchIds.length ? await db.timetableNotice.findMany({
    where: { tenantId, batchId: { in: batchIds } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 60,
  }) : [];
  const notices = rows.map(({ id, batchId, title, kind, date, startTime, endTime, createdAt }) => {
    const children = role === 'PARENT' ? students.filter((student) => student.batchId === batchId) : [];
    return {
      id: createHash('sha256').update(JSON.stringify(['timetable', role, id])).digest('hex'),
      title, kind, date, startTime, endTime, createdAt,
      child: children.map((student) => student.member.user.name).join(', '),
      childId: children[0]?.id,
    };
  });
  return { tenantId, memberId, notices };
}

export async function timetableNotices(actor: Auth) {
  const { tenantId, memberId, notices } = await feed(actor);
  if (!notices.length) return [];
  const reads = await db.examNoticeRead.findMany({
    where: { tenantId, memberId, notice: { in: notices.map((item) => item.id) } },
    select: { notice: true },
  });
  const seen = new Set(reads.map((row) => row.notice));
  return notices.map((item) => ({ ...item, read: seen.has(item.id) }));
}

export async function readTimetableNotices(actor: Auth, ids: string[]) {
  const { tenantId, memberId, notices } = await feed(actor);
  const allowed = new Set(notices.map((item) => item.id));
  const data = [...new Set(ids)].filter((id) => allowed.has(id)).map((notice) => ({ tenantId, memberId, notice }));
  if (data.length) await db.examNoticeRead.createMany({ data, skipDuplicates: true });
}
