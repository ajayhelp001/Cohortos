import { BadRequestException, Controller, ForbiddenException, Get, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { auth, db } from './access';
import { parse } from './controller-utils';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
const filters = z.strictObject({
  academy: z.string().trim().max(80).optional(),
  user: z.string().trim().max(191).optional(),
  action: z.string().trim().max(80).optional(),
  from: day,
  to: day,
  cursorAt: z.iso.datetime().optional(),
  cursorId: z.string().max(191).optional(),
});

function startOfDay(value: string) {
  const midday = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(midday.getTime()) || midday.toISOString().slice(0, 10) !== value)
    throw new BadRequestException('Invalid date.');
  const date = new Date(`${value}T00:00:00+05:30`);
  return date;
}

@Controller('company-audit')
export class CompanyAuditController {
  @Get('integrity')
  async integrity(@Req() req: Request, @Res({ passthrough: true }) response: Response) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    response.setHeader('Cache-Control', 'no-store');
    return db.auditIntegrityRun.findFirst({ orderBy: { startedAt: 'desc' }, select: {
      status: true, startedAt: true, finishedAt: true, checkedCount: true, failureScope: true, failureRowId: true,
    } });
  }

  @Get()
  async list(@Req() req: Request, @Query() query: unknown, @Res({ passthrough: true }) response: Response) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    response.setHeader('Cache-Control', 'no-store');
    const x = parse(filters, query);
    if (!!x.cursorAt !== !!x.cursorId) throw new BadRequestException('Invalid page cursor.');
    const from = x.from ? startOfDay(x.from) : undefined;
    const to = x.to ? new Date(startOfDay(x.to).getTime() + 86400000) : undefined;
    if (from && to && from >= to) throw new BadRequestException('End date must be on or after start date.');
    const cursorAt = x.cursorAt ? new Date(x.cursorAt) : undefined;
    const before = cursorAt && x.cursorId ? { OR: [
      { createdAt: { lt: cursorAt } },
      { createdAt: cursorAt, id: { lt: x.cursorId } },
    ] } : undefined;
    const createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) };
    const common = {
      ...(x.user ? { actorId: x.user } : {}),
      ...(x.action ? { action: { contains: x.action } } : {}),
      ...(from || to ? { createdAt } : {}),
      ...(before ? { AND: [before] } : {}),
    };
    const [academyEvents, companyEvents] = await Promise.all([
      db.auditEvent.findMany({ where: { ...common, ...(x.academy ? { tenant: { slug: x.academy.toLowerCase() } } : {}) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 51,
        select: { id: true, tenantId: true, actorId: true, action: true, createdAt: true, oldValue: true, newValue: true,
          tenant: { select: { name: true, slug: true } } } }),
      x.academy ? Promise.resolve([]) : db.companyAuditEvent.findMany({ where: common,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 51,
        select: { id: true, actorId: true, action: true, createdAt: true, oldValue: true, newValue: true } }),
    ]);
    const combined = [
      ...academyEvents.map(row => ({ ...row, source: 'ACADEMY' as const, academy: row.tenant.name,
        academyCode: row.tenant.slug })),
      ...companyEvents.map(row => ({ ...row, source: 'COMPANY' as const, tenantId: null,
        academy: null, academyCode: null })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
    const page = combined.slice(0, 50);
    const actors = await db.user.findMany({ where: { id: { in: [...new Set(page.map(row => row.actorId))] } },
      select: { id: true, name: true } });
    const names = new Map(actors.map(user => [user.id, user.name]));
    return { rows: page.map(row => ({ id: row.id, source: row.source, academy: row.academy,
      academyCode: row.academyCode, actorId: row.actorId, actorName: names.get(row.actorId) ?? null,
      action: row.action, createdAt: row.createdAt, oldValue: row.oldValue, newValue: row.newValue })),
      next: combined.length > 50 && page.length ? { at: page[page.length - 1].createdAt.toISOString(), id: page[page.length - 1].id } : null };
  }
}
