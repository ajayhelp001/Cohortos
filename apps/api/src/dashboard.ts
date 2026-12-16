import type { PrismaClient } from '@prisma/client';

const dayMs = 86_400_000;
const istOffset = 330 * 60_000;

// Convert UTC database timestamps to calendar days in the same zone as the UI.
// Aggregate in MariaDB so the workspace's 100/200 row preview limits don't skew charts.
export async function dashboard(db: PrismaClient, tenantId: string, now = Date.now()) {
  const end = Math.floor((now + istOffset) / dayMs) * dayMs + dayMs;
  const start = end - 90 * dayMs;
  const from = new Date(start - istOffset);
  const until = new Date(end - istOffset);
  type Count = { total: bigint };
  const [events, programs, materials, results] = await db.$transaction([
    db.$queryRaw<(Count & { day: string; direction: string })[]>`
      SELECT DATE_FORMAT(DATE_ADD(occurredAt, INTERVAL 330 MINUTE),'%Y-%m-%d') AS day,
        direction, COUNT(*) AS total FROM Attendance
      WHERE tenantId=${tenantId} AND occurredAt>=${from} AND occurredAt<${until}
      GROUP BY day,direction`,
    db.$queryRaw<(Count & { program: string })[]>`
      SELECT b.program,COUNT(*) AS total FROM Student s
      JOIN Batch b ON b.tenantId=s.tenantId AND b.id=s.batchId
      WHERE s.tenantId=${tenantId} AND s.deactivatedAt IS NULL
      GROUP BY b.program ORDER BY total DESC,b.program ASC`,
    db.resource.count({ where: { tenantId } }),
    db.$queryRaw<(Count & { day: string })[]>`
      SELECT DATE_FORMAT(DATE_ADD(publishedAt, INTERVAL 330 MINUTE),'%Y-%m-%d') AS day,
        COUNT(*) AS total FROM ExamResult
      WHERE tenantId=${tenantId} AND publishedAt>=${from} AND publishedAt<${until}
      GROUP BY day`,
  ]);
  const days = Array.from({ length: 90 }, (_, i) => ({
    date: new Date(start + i * dayMs).toISOString().slice(0, 10),
    checkins: 0,
    checkouts: 0,
    results: 0,
  }));
  const index = new Map(days.map((day) => [day.date, day]));
  for (const row of events) {
    const d = index.get(row.day);
    if (d && row.direction === 'IN') d.checkins = Number(row.total);
    if (d && row.direction === 'OUT') d.checkouts = Number(row.total);
  }
  for (const row of results) {
    const d = index.get(row.day);
    if (d) d.results = Number(row.total);
  }
  return {
    days,
    programs: programs.map((p) => ({ name: p.program, count: Number(p.total) })),
    materials,
  };
}
