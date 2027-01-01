import { BadRequestException, Controller, ForbiddenException, Get, Param, Query, Req } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { z } from 'zod';
import { activePlans, offerCode, savings } from './offers';
import { auth, db } from './access';
import { validate } from './validation';

const istOffsetMs = 330 * 60_000;
export const monthInput = z.string().regex(/^(?:19[7-9]\d|20\d\d|21\d\d)-(0[1-9]|1[0-2])$/);
const idInput = z.string().min(1).max(191);
type QuoteDb = Prisma.TransactionClient;
type Assignment = { id: string; planVersionId: string; effectiveFrom: Date; effectiveTo: Date | null; planVersion: {
  version: number; name: string; monthlyRatePaise: number | null; status: string; plan: { code: string };
} };

export function monthDays(month: string) {
  const parsed = monthInput.safeParse(month);
  if (!parsed.success) throw new BadRequestException('Use a YYYY-MM month.');
  const [year, number] = month.split('-').map(Number);
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const start = new Date(Date.UTC(year, number - 1, 1) - istOffsetMs);
  const end = new Date(Date.UTC(year, number, 1) - istOffsetMs);
  return { count, start, end, days: Array.from({ length: count }, (_, index) => ({
    date: `${month}-${String(index + 1).padStart(2, '0')}`,
    start: new Date(Date.UTC(year, number - 1, index + 1) - istOffsetMs),
    end: new Date(Date.UTC(year, number - 1, index + 2) - istOffsetMs),
  })) };
}

export function quoteLines(days: ReturnType<typeof monthDays>['days'], counts: number[], assignments: Assignment[]) {
  if (days.length !== counts.length || counts.some(value => !Number.isSafeInteger(value) || value < 0))
    throw new BadRequestException('Invalid student-day count.');
  const lines = new Map<string, { planVersionId: string; plan: string; version: number; monthlyRatePaise: number; studentDays: number }>();
  const daily: { date: string; students: number; plan: string | null }[] = [];
  const blockers = new Set<string>();
  if (assignments.length === 0) blockers.add('No plan is assigned for this month.');
  for (let index = 0; index < days.length; index++) {
    const day = days[index];
    if (assignments.some(row => row.effectiveFrom > day.start && row.effectiveFrom < day.end ||
      row.effectiveTo && row.effectiveTo > day.start && row.effectiveTo < day.end)) {
      blockers.add('A plan changed during an IST day; review its effective date before quoting.');
    }
    const eligible = assignments.filter(row => row.effectiveFrom < day.end && (!row.effectiveTo || row.effectiveTo > day.start))
      .sort((a, b) => +b.effectiveFrom - +a.effectiveFrom);
    if (eligible.length > 1 && eligible[0].effectiveFrom <= day.start)
      blockers.add('Plan assignments overlap on an IST day; review the agreement history.');
    const current = eligible[0];
    const count = counts[index];
    daily.push({ date: day.date, students: count, plan: current?.planVersion.name ?? null });
    if (!count) continue;
    if (!current) { blockers.add('A plan was not assigned on every day with enrolled students.'); continue; }
    if (current.planVersion.status !== 'PUBLISHED' || current.planVersion.monthlyRatePaise === null) {
      blockers.add('An assigned plan has no approved monthly price.'); continue;
    }
    const previous = lines.get(current.planVersionId) ?? { planVersionId: current.planVersionId, plan: current.planVersion.name,
      version: current.planVersion.version, monthlyRatePaise: current.planVersion.monthlyRatePaise, studentDays: 0 };
    previous.studentDays += count;
    lines.set(current.planVersionId, previous);
  }
  if (blockers.size) return { status: 'BLOCKED' as const, blockers: [...blockers], daysInMonth: days.length, daily, lines: [], totalPaise: null };
  const priced = [...lines.values()].map(line => ({ ...line,
    amountPaise: Number((BigInt(line.studentDays) * BigInt(line.monthlyRatePaise) + BigInt(days.length) / 2n) / BigInt(days.length)) }));
  const totalPaise = priced.reduce((sum, line) => sum + line.amountPaise, 0);
  if (!Number.isSafeInteger(totalPaise)) throw new BadRequestException('Quote exceeds the supported range.');
  return { status: 'READY' as const, blockers: [], daysInMonth: days.length, daily, lines: priced, totalPaise };
}

export function previewDiscount(lines:{planVersionId:string;amountPaise:number}[], assignments:Assignment[], eligible:string[], percent:number) {
  const ids = new Set(assignments.filter(a=>eligible.includes(a.planVersion.plan.code)).map(a=>a.planVersionId));
  return lines.map(line=>ids.has(line.planVersionId)?savings(line.amountPaise,percent):0);
}

export async function estimate(tx: QuoteDb, tenantId: string, month: string, code?:string) {
  const period = monthDays(month);
  const tenant = await tx.tenant.findUnique({ where: { id: tenantId }, select: { id: true, name: true } });
  if (!tenant) throw new BadRequestException('Academy not found.');
  const [missingStart, inactiveOpen, activeNoOpen, assignments] = await Promise.all([
    tx.enrollmentPeriod.findFirst({ where: { tenantId, started: null, OR: [{ ended: null }, { ended: { gt: period.start } }] }, select: { id: true } }),
    tx.enrollmentPeriod.findFirst({ where: { tenantId, ended: null, student: { deactivatedAt: { lt: period.end } } }, select: { id: true } }),
    tx.student.findFirst({ where: { tenantId, deactivatedAt: null, history: { none: { ended: null } } }, select: { id: true } }),
    tx.tenantPlanAssignment.findMany({ where: { tenantId, effectiveFrom: { lt: period.end }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: period.start } }] },
      orderBy: { effectiveFrom: 'asc' }, select: { id: true, planVersionId: true, effectiveFrom: true, effectiveTo: true,
        planVersion: { select: { name: true, version: true, monthlyRatePaise: true, status: true, plan: { select: { code: true } } } } } }),
  ]);
  const historyBlockers = [
    missingStart && 'Some enrollment periods have no start date.',
    inactiveOpen && 'An inactive student still has an open enrollment period.',
    activeNoOpen && 'An active student has no open enrollment period.',
  ].filter((item): item is string => !!item);
  if (historyBlockers.length) {
    const selectStudent = { enrollment: true, deactivatedAt: true, member: { select: { user: { select: { name: true } } } } } as const;
    const [unknownStart, openAfterInactive, noOpenPeriod] = await Promise.all([
      missingStart ? tx.enrollmentPeriod.findMany({ where: { tenantId, started: null, OR: [{ ended: null }, { ended: { gt: period.start } }] },
        take: 20, orderBy: { id: 'asc' }, select: { id: true, started: true, ended: true, student: { select: selectStudent } } }) : [],
      inactiveOpen ? tx.enrollmentPeriod.findMany({ where: { tenantId, ended: null, student: { deactivatedAt: { lt: period.end } } },
        take: 20, orderBy: { id: 'asc' }, select: { id: true, started: true, ended: true, student: { select: selectStudent } } }) : [],
      activeNoOpen ? tx.student.findMany({ where: { tenantId, deactivatedAt: null, history: { none: { ended: null } } },
        take: 20, orderBy: { id: 'asc' }, select: { id: true, enrollment: true, deactivatedAt: true, member: { select: { user: { select: { name: true } } } } } }) : [],
    ]);
    const issues = [
      ...unknownStart.map(row => ({ type: 'Missing start date', student: row.student.member.user.name, code: row.student.enrollment, recordId: row.id, started: row.started, ended: row.ended, deactivatedAt: row.student.deactivatedAt })),
      ...openAfterInactive.map(row => ({ type: 'Open period after deactivation', student: row.student.member.user.name, code: row.student.enrollment, recordId: row.id, started: row.started, ended: row.ended, deactivatedAt: row.student.deactivatedAt })),
      ...noOpenPeriod.map(row => ({ type: 'Active student without open period', student: row.member.user.name, code: row.enrollment, recordId: row.id, started: null, ended: null, deactivatedAt: row.deactivatedAt })),
    ];
    return { academy: tenant.name, month, status: 'BLOCKED' as const,
      blockers: historyBlockers, issues, issuesLimitedTo: 20, daysInMonth: period.count, daily: [], lines: [], totalPaise: null };
  }
  const rows = await tx.$queryRaw<Array<{ dayIndex: number; total: bigint }>>`
    SELECT calendar.dayIndex, COUNT(DISTINCT history.studentId) AS total
    FROM (
      SELECT 0 AS dayIndex, ${period.days[0].end} AS dayEnd
      ${Prisma.join(period.days.slice(1).map((day, index) => Prisma.sql`UNION ALL SELECT ${index + 1}, ${day.end}`), ' ')}
    ) AS calendar
    LEFT JOIN EnrollmentPeriod AS history
      ON history.tenantId = ${tenantId} AND history.started < calendar.dayEnd
      AND (history.ended IS NULL OR history.ended >= calendar.dayEnd)
    GROUP BY calendar.dayIndex ORDER BY calendar.dayIndex`;
  if (rows.length !== period.days.length) throw new BadRequestException('Incomplete student-day count.');
  const counts: number[] = [];
  for (const row of rows) {
    const count = Number(row.total);
    if (!Number.isSafeInteger(count)) throw new BadRequestException('Student-day count exceeds the supported range.');
    counts.push(count);
  }
  const quote = quoteLines(period.days, counts, assignments);
  const base = { academy: tenant.name, month, ...quote };
  if (!code || quote.status !== 'READY') return base;
  const offer = await tx.planOffer.findUnique({where:{code}});
  const eligible = activePlans(offer);
  if (!offer || !assignments.some(a=>eligible.includes(a.planVersion.plan.code) && quote.lines.some(l=>l.planVersionId===a.planVersionId)))
    throw new BadRequestException('No billable plan in this month qualifies for this offer.');
  const discounts = previewDiscount(quote.lines, assignments, eligible, offer.percent);
  const saved = discounts.reduce((sum,n)=>sum+n,0);
  return {...base, preview:{code,percent:offer.percent,months:offer.months,saved,net:quote.totalPaise-saved,discounts}};
}

@Controller()
export class PricingQuoteController {
  @Get('company/pricing/quote/:tenantId')
  async company(@Req() req: Request, @Param('tenantId') rawTenantId: string, @Query('month') rawMonth: unknown, @Query('offer') rawOffer?:string) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const tenantId = validate(idInput, rawTenantId);
    const month = validate(monthInput, rawMonth);
    const code = validate(offerCode.optional(), rawOffer);
    return db.$transaction(tx => estimate(tx, tenantId, month, code), { isolationLevel: 'RepeatableRead', timeout: 30_000 });
  }
  @Get('pricing/quote')
  async academy(@Req() req: Request, @Query('month') rawMonth: unknown, @Query('offer') rawOffer?:string) {
    const actor = await auth(req);
    if (actor.role !== 'ADMIN' || !actor.tenantId) throw new ForbiddenException();
    const month = validate(monthInput, rawMonth);
    const code = validate(offerCode.optional(), rawOffer);
    return db.$transaction(tx => estimate(tx, actor.tenantId!, month, code), { isolationLevel: 'RepeatableRead', timeout: 30_000 });
  }
}
