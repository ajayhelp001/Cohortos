import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../access';
import { parse } from '../controller-utils';
import { todayIST } from '../calendar';

const filters = z.strictObject({
  q: z.string().trim().max(120).default(''),
  batch: z.string().max(191).default(''),
  status: z
    .enum(['all', 'overdue', 'today', 'upcoming', 'paid', 'partial', 'received', 'pending', 'missing'])
    .default('all'),
  from: z.union([z.literal(''), z.string().date()]).default(''),
  to: z.union([z.literal(''), z.string().date()]).default(''),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  view: z.enum(['list', 'dashboard', 'export']).default('list'),
});
type Entry = {
  studentId: string;
  name: string;
  code: string;
  batch: string;
  id: string | null;
  version: number | null;
  due: string | null;
  scheduled: number;
  paid: number;
  receivedAt: Date | null;
};
type Totals = {
  scheduled: number;
  paid: number;
  remaining: number;
  overdue: number;
  count: number;
  today: number;
};
export async function register(tenantId: string, query: unknown, allowExport = false) {
  const f = parse(filters, query) as z.infer<typeof filters>;
  if (f.view === 'export' && !allowExport) throw new ForbiddenException('Fee export access is required.');
  if (f.from && f.to && f.from > f.to)
    throw new BadRequestException('Choose an end date on or after the start date.');
  const today = todayIST();
  const sql = Prisma.sql;
  const criteria = [sql`s.tenantId=${tenantId} AND s.deactivatedAt IS NULL`];
  if (f.q)
    criteria.push(
      sql`(LOCATE(${f.q},u.name)>0 OR LOCATE(${f.q},u.mobile)>0 OR LOCATE(${f.q},pi.code)>0 OR LOCATE(${f.q},s.enrollment)>0 OR LOCATE(${f.q},b.name)>0 OR EXISTS (SELECT 1 FROM GuardianLink gl JOIN Membership gm ON gm.tenantId=gl.tenantId AND gm.id=gl.memberId JOIN User gu ON gu.id=gm.userId LEFT JOIN PublicIdentity gp ON gp.tenantId=gl.tenantId AND gp.memberId=gm.id AND gp.kind='PID' WHERE gl.tenantId=s.tenantId AND gl.studentId=s.id AND (LOCATE(${f.q},gp.code)>0 OR LOCATE(${f.q},gu.mobile)>0)))`,
    );
  if (f.batch) criteria.push(sql`s.batchId=${f.batch}`);
  if (f.from) criteria.push(sql`i.due>=${f.from}`);
  if (f.to) criteria.push(sql`i.due<=${f.to}`);
  // Aggregate receipts before joining so partial payments never multiply scheduled totals.
  const base = sql`SELECT s.id studentId,u.name,COALESCE(pi.code,s.enrollment) code,b.name batch,i.id,i.version,i.due,
 COALESCE(i.paise,0) scheduled,COALESCE(p.received,0) paid,p.receivedAt
 FROM Student s JOIN Membership m ON m.tenantId=s.tenantId AND m.id=s.memberId
 JOIN User u ON u.id=m.userId JOIN Batch b ON b.tenantId=s.tenantId AND b.id=s.batchId
 LEFT JOIN PublicIdentity pi ON pi.tenantId=s.tenantId AND pi.memberId=s.memberId AND pi.kind='EID'
 LEFT JOIN Installment i ON i.tenantId=s.tenantId AND i.studentId=s.id AND i.archiveKey=''
 LEFT JOIN (SELECT installmentId,SUM(paise-refundedPaise) received,MAX(createdAt) receivedAt FROM TuitionPayment WHERE tenantId=${tenantId} GROUP BY installmentId) p ON p.installmentId=i.id
 WHERE ${Prisma.join(criteria, ' AND ')}`;
  const status = {
    all: sql`1=1`,
    overdue: sql`paid<scheduled AND due<${today}`,
    today: sql`paid<scheduled AND due=${today}`,
    upcoming: sql`paid<scheduled AND due>${today}`,
    paid: sql`paid=scheduled AND id IS NOT NULL`,
    partial: sql`paid>0 AND paid<scheduled`,
    received: sql`paid>0`,
    pending: sql`paid<scheduled`,
    missing: sql`id IS NULL`,
  }[f.status];
  const source = sql`FROM (${base}) ledger WHERE ${status}`;
  const totalsSource = f.view === 'dashboard' ? sql`FROM (${base}) ledger` : source;
  const order =
    f.status === 'received'
      ? sql`receivedAt DESC,due,studentId`
      : sql`CASE WHEN paid<scheduled THEN 0 WHEN id IS NULL THEN 2 ELSE 1 END, due,studentId`;
  const limit = f.view === 'dashboard' ? 5 : 20;
  const slice = f.view === 'export' ? sql`LIMIT 10001` : sql`LIMIT ${limit} OFFSET ${(f.page - 1) * limit}`;
  const [totals, entries] = await db.$transaction([
    db.$queryRaw<
      Totals[]
    >(sql`SELECT COUNT(*) count,SUM(scheduled) scheduled,SUM(paid) paid,SUM(scheduled-paid) remaining,
 SUM(IF(due<${today},scheduled-paid,0)) overdue,SUM(IF(due=${today},scheduled-paid,0)) today ${totalsSource}`),
    db.$queryRaw<Entry[]>(sql`SELECT * ${source} ORDER BY ${order} ${slice}`),
  ]);
  if (f.view === 'export' && entries.length > 10000)
    throw new BadRequestException('Export is limited to 10,000 installments. Narrow the filters and retry.');
  const t = totals[0];
  const rows = entries.map((x) => {
    const scheduled = Number(x.scheduled),
      paid = Number(x.paid),
      remaining = scheduled - paid;
    return {
      ...x,
      scheduled,
      paid,
      remaining,
      status: !x.due
        ? 'Not scheduled'
        : !remaining
          ? 'Paid'
          : x.due < today
            ? 'Overdue'
            : x.due === today
              ? 'Due today'
              : 'Upcoming',
    };
  });
  return {
    today,
    rows,
    count: Number(t.count),
    totals: {
      scheduled: Number(t.scheduled),
      paid: Number(t.paid),
      remaining: Number(t.remaining),
      overdue: Number(t.overdue),
      today: Number(t.today),
    },
  };
}
