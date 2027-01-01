import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db } from './access';
import { offerCode } from './offers';
import { estimate, monthInput } from './pricing-quote';
import { validate } from './validation';

const tenantInput = z.string().min(1).max(191);
const closeInput = z.strictObject({ month: monthInput, offer: offerCode.optional() });
const currentMonth = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7);

@Controller()
export class BillingPeriodController {
  @Post('company/pricing/close/:tenantId')
  async close(@Req() req: Request, @Param('tenantId') rawId: string, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const tenantId = validate(tenantInput, rawId);
    const x = validate(closeInput, body);
    if (x.month >= currentMonth()) throw new BadRequestException('Close a completed IST month only.');
    return db.$transaction(async tx => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM Tenant WHERE id = ${tenantId} FOR UPDATE`;
      if (!locked.length) throw new BadRequestException('Academy not found.');
      if (await tx.companyBillingPeriod.findUnique({ where: { tenantId_month: { tenantId, month: x.month } }, select: { id: true } }))
        throw new ConflictException('This month is already closed.');
      const quote = await estimate(tx, tenantId, x.month, x.offer);
      if (quote.status !== 'READY' || quote.totalPaise === null) throw new ConflictException('Resolve pricing blockers before closing this month.');
      const amountPaise = 'preview' in quote && quote.preview ? quote.preview.net : quote.totalPaise;
      if (!Number.isSafeInteger(amountPaise) || amountPaise < 0 || amountPaise > 2_147_483_647)
        throw new BadRequestException('Quote amount exceeds the supported range.');
      const snapshot = { academy: quote.academy, month: x.month, daysInMonth: quote.daysInMonth, daily: quote.daily,
        lines: quote.lines, basePaise: quote.totalPaise, offer: 'preview' in quote ? quote.preview : null,
        amountPaise, currency: 'INR' };
      const row = await tx.companyBillingPeriod.create({ data: { tenantId, month: x.month,
        amountPaise, offerCode: x.offer ?? null, closedById: actor.userId, basisJson: JSON.stringify(snapshot) } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'BILLING_PERIOD_CLOSED',
        newValue: JSON.stringify({ tenantId, month: x.month, periodId: row.id, amountPaise, offerCode: x.offer ?? null }) } });
      return { id: row.id, closedAt: row.closedAt, ...snapshot };
    }, { isolationLevel: 'Serializable', timeout: 30_000 });
  }

  @Get('company/pricing/closed/:tenantId')
  async company(@Req() req: Request, @Param('tenantId') rawId: string, @Query('month') rawMonth: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    return this.read(validate(tenantInput, rawId), rawMonth);
  }

  @Get('pricing/closed')
  async academy(@Req() req: Request, @Query('month') rawMonth: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'ADMIN' || !actor.tenantId) throw new ForbiddenException();
    return this.read(actor.tenantId, rawMonth);
  }

  private async read(tenantId: string, rawMonth: unknown) {
    const month = validate(monthInput, rawMonth);
    const row = await db.companyBillingPeriod.findUnique({ where: { tenantId_month: { tenantId, month } },
      select: { id: true, closedAt: true, closedById: true, basisJson: true } });
    return row ? { closed: true, id: row.id, closedAt: row.closedAt, closedById: row.closedById, ...JSON.parse(row.basisJson) } : { closed: false };
  }
}
