import { BadRequestException, Body, Controller, ForbiddenException, Get, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db } from './access';
import { validate } from './validation';

const input = z.strictObject({
  legalName: z.string().trim().min(2).max(191),
  address: z.string().trim().min(10).max(500),
  stateCode: z.string().regex(/^(0[1-9]|[1-2][0-9]|3[0-8])$/),
  gstin: z.string().trim().toUpperCase().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/).nullable(),
  sac: z.string().trim().regex(/^[0-9]{4,8}$/).nullable(),
  gstRateBps: z.number().int().min(1).max(10000).nullable(),
  invoicePrefix: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9-]{0,3}$/),
});

@Controller('company/billing/profile')
export class CompanyBillingProfileController {
  @Get()
  async read(@Req() req: Request) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const row = await db.companyBillingProfile.findUnique({ where: { id: 'company' } });
    return row ? { configured: true, ...row } : { configured: false };
  }

  @Put()
  async save(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const value = validate(input, body);
    if (value.gstin && value.gstin.slice(0, 2) !== value.stateCode)
      throw new BadRequestException('GSTIN state code must match the billing state.');
    if (value.gstin && !value.sac)
      throw new BadRequestException('Enter a SAC for a registered billing profile.');
    if (value.gstRateBps !== null && !value.gstin)
      throw new BadRequestException('GST rate requires a registered billing GSTIN.');
    return db.$transaction(async tx => {
      const previous = await tx.companyBillingProfile.findUnique({ where: { id: 'company' } });
      const row = await tx.companyBillingProfile.upsert({ where: { id: 'company' },
        create: { id: 'company', ...value, updatedById: actor.userId },
        update: { ...value, updatedById: actor.userId } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'COMPANY_BILLING_PROFILE_UPDATED',
        oldValue: previous ? JSON.stringify({ legalName: previous.legalName, address: previous.address, stateCode: previous.stateCode,
          gstinLast4: previous.gstin?.slice(-4) ?? null, sac: previous.sac, gstRateBps: previous.gstRateBps, invoicePrefix: previous.invoicePrefix }) : null,
        newValue: JSON.stringify({ legalName: value.legalName, address: value.address, stateCode: value.stateCode,
          gstinLast4: value.gstin?.slice(-4) ?? null, sac: value.sac, gstRateBps: value.gstRateBps, invoicePrefix: value.invoicePrefix }) } });
      return { configured: true, ...row };
    });
  }
}
