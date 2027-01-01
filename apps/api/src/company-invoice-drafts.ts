import type { CompanyInvoiceDraft } from '@prisma/client';
import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { auth, db } from './access';
import { monthInput } from './pricing-quote';
import { validate } from './validation';
import { decryptMailSecret } from './mail-outbox';
import { estimateGstPaise } from './invoice-tax';

const tenantInput = z.string().min(1).max(191);
const draftInput = z.strictObject({ month: monthInput });
const issueInput = z.strictObject({ month: monthInput,
  recipientStateCode: z.string().regex(/^(0[1-9]|[1-2][0-9]|3[0-8])$/),
  dueOn: z.iso.date(), taxApprovalReference: z.string().trim().min(8).max(120) });
const istToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const financialYear = (day: string) => { const year = Number(day.slice(0, 4)); const start = Number(day.slice(5, 7)) >= 4 ? year : year - 1;
  return `${String(start).slice(-2)}-${String(start + 1).slice(-2)}`; };

function recipient(json: string | null) {
  if (!json) return null;
  const { encryptedGstin, ...details } = JSON.parse(json);
  if (encryptedGstin) details.gstin = decryptMailSecret(encryptedGstin);
  return details;
}

@Controller()
export class CompanyInvoiceDraftController {
  @Post('company/invoices/issue/:tenantId')
  async issue(@Req() req: Request, @Param('tenantId') rawTenantId: string, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const tenantId = validate(tenantInput, rawTenantId);
    const input = validate(issueInput, body);
    const today = istToday();
    if (input.dueOn < today) throw new BadRequestException('Due date cannot be before issue date.');
    return db.$transaction(async tx => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM Tenant WHERE id = ${tenantId} FOR UPDATE`;
      if (!locked.length) throw new BadRequestException('Academy not found.');
      const draft = await tx.companyInvoiceDraft.findUnique({ where: { tenantId_month: { tenantId, month: input.month } } });
      if (!draft) throw new BadRequestException('Prepare an invoice draft first.');
      if (draft.status !== 'REVIEW') throw new ConflictException('This invoice has already been issued.');
      const company = draft.companySnapshotJson ? JSON.parse(draft.companySnapshotJson) : null;
      const academy = recipient(draft.academySnapshotJson);
      if (!company?.legalName || !company.address || !company.gstin || !company.sac || !Number.isInteger(company.gstRateBps) || !academy?.legalName || !academy.address)
        throw new ConflictException('Complete seller and recipient billing details and tax settings before issue.');
      if (academy.gstin && academy.gstin.slice(0, 2) !== input.recipientStateCode)
        throw new BadRequestException('Recipient state code does not match its GSTIN.');
      if (company.gstin.slice(0, 2) !== company.stateCode)
        throw new ConflictException('Seller GSTIN does not match its saved state code.');
      if (!Number.isInteger(draft.subtotalPaise) || draft.subtotalPaise < 0 || company.gstRateBps < 1 || company.gstRateBps > 10000)
        throw new ConflictException('Invoice amount or saved GST rate is invalid.');
      const interState = company.stateCode !== input.recipientStateCode;
      const igstPaise = interState ? estimateGstPaise(draft.subtotalPaise, company.gstRateBps) : 0;
      const halfTax = interState ? 0 : Math.floor((draft.subtotalPaise * company.gstRateBps + 10000) / 20000);
      const cgstPaise = halfTax, sgstPaise = halfTax;
      const totalPaise = draft.subtotalPaise + cgstPaise + sgstPaise + igstPaise;
      if (!Number.isSafeInteger(totalPaise) || totalPaise > 2_147_483_647) throw new BadRequestException('Invoice total exceeds the supported range.');
      const fy = financialYear(today), prefix = company.invoicePrefix;
      if (!/^[A-Z][A-Z0-9-]{0,3}$/.test(prefix)) throw new ConflictException('Set an invoice prefix of one to four characters.');
      await tx.$executeRaw`INSERT IGNORE INTO CompanyInvoiceSeries (financialYear, prefix, nextNumber) VALUES (${fy}, ${prefix}, 1)`;
      const series = await tx.$queryRaw<Array<{ nextNumber: number }>>`SELECT nextNumber FROM CompanyInvoiceSeries WHERE financialYear = ${fy} AND prefix = ${prefix} FOR UPDATE`;
      const sequence = series[0]?.nextNumber;
      if (!sequence || sequence > 99999) throw new ConflictException('Invoice number series is exhausted.');
      const invoiceNumber = `${prefix}/${fy}/${String(sequence).padStart(5, '0')}`;
      await tx.companyInvoiceSeries.update({ where: { financialYear_prefix: { financialYear: fy, prefix } }, data: { nextNumber: sequence + 1 } });
      const issuedAt = new Date();
      const issued = await tx.companyInvoiceDraft.update({ where: { id: draft.id }, data: {
        status: 'ISSUED', invoiceNumber, issuedAt, dueOn: input.dueOn, placeOfSupplyStateCode: input.recipientStateCode,
        cgstPaise, sgstPaise, igstPaise, totalPaise, taxApprovalReference: input.taxApprovalReference, issuedById: actor.userId } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'COMPANY_INVOICE_ISSUED',
        newValue: JSON.stringify({ id: draft.id, tenantId, month: input.month, invoiceNumber, subtotalPaise: draft.subtotalPaise,
          cgstPaise, sgstPaise, igstPaise, totalPaise, taxApprovalReference: input.taxApprovalReference }) } });
      return { id: issued.id, invoiceNumber, issuedAt, dueOn: issued.dueOn, subtotalPaise: issued.subtotalPaise,
        cgstPaise, sgstPaise, igstPaise, totalPaise, status: issued.status };
    }, { isolationLevel: 'Serializable', timeout: 15_000 });
  }

  @Get('company/invoices/drafts')
  async list(@Req() req: Request, @Query('search') rawSearch: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const search = validate(z.string().trim().max(80).optional(), rawSearch);
    const rows = await db.companyInvoiceDraft.findMany({
      where: search ? { OR: [{ academyName: { contains: search } }, { month: { contains: search } }] } : undefined,
      orderBy: [{ month: 'desc' }, { createdAt: 'desc' }], take: 100,
      select: { id: true, tenantId: true, academyName: true, month: true, subtotalPaise: true, currency: true, status: true, createdAt: true, invoiceNumber: true, totalPaise: true },
    });
    return { items: rows, limit: 100 };
  }

  @Post('company/invoices/drafts/:tenantId')
  async prepare(@Req() req: Request, @Param('tenantId') rawTenantId: string, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const tenantId = validate(tenantInput, rawTenantId);
    const { month } = validate(draftInput, body);
    return db.$transaction(async tx => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM Tenant WHERE id = ${tenantId} FOR UPDATE`;
      if (!locked.length) throw new BadRequestException('Academy not found.');
      const period = await tx.companyBillingPeriod.findUnique({ where: { tenantId_month: { tenantId, month } },
        select: { id: true, amountPaise: true } });
      if (!period) throw new ConflictException('Close this month before preparing its invoice.');
      if (await tx.companyInvoiceDraft.findUnique({ where: { tenantId_month: { tenantId, month } }, select: { id: true } }))
        throw new ConflictException('An invoice draft already exists for this month.');
      const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId },
        select: { name: true, profile: { select: { legalName: true, address: true, city: true, state: true, pincode: true, email: true, encryptedGstin: true } } } });
      const academyName = tenant.profile?.legalName || tenant.name;
      const company = await tx.companyBillingProfile.findUnique({ where: { id: 'company' },
        select: { legalName: true, address: true, stateCode: true, gstin: true, sac: true, gstRateBps: true, invoicePrefix: true } });
      const academySnapshot = tenant.profile ? { legalName: tenant.profile.legalName, address: tenant.profile.address,
        city: tenant.profile.city, state: tenant.profile.state, pincode: tenant.profile.pincode, email: tenant.profile.email,
        encryptedGstin: tenant.profile.encryptedGstin } : null;
      const draft = await tx.companyInvoiceDraft.create({ data: { tenantId, billingPeriodId: period.id, month,
        academyName, subtotalPaise: period.amountPaise, companySnapshotJson: company ? JSON.stringify(company) : null,
        academySnapshotJson: academySnapshot ? JSON.stringify(academySnapshot) : null, createdById: actor.userId } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'COMPANY_INVOICE_DRAFT_PREPARED',
        newValue: JSON.stringify({ draftId: draft.id, tenantId, month, periodId: period.id, subtotalPaise: draft.subtotalPaise,
          companyProfileConfigured: !!company, academyProfileConfigured: !!academySnapshot }) } });
      return { ...this.present(draft), billingPeriodId: period.id };
    }, { isolationLevel: 'Serializable', timeout: 15_000 });
  }

  @Get('company/invoices/drafts/:tenantId')
  async company(@Req() req: Request, @Param('tenantId') rawTenantId: string, @Query('month') rawMonth: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    return this.read(validate(tenantInput, rawTenantId), rawMonth);
  }

  @Get('invoices/draft')
  async academy(@Req() req: Request, @Query('month') rawMonth: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'ADMIN' || !actor.tenantId) throw new ForbiddenException();
    return this.read(actor.tenantId, rawMonth);
  }

  private async read(tenantId: string, rawMonth: unknown) {
    const month = validate(monthInput, rawMonth);
    const row = await db.companyInvoiceDraft.findUnique({ where: { tenantId_month: { tenantId, month } } });
    return row ? this.present(row) : { found: false };
  }

  private present(row: CompanyInvoiceDraft) {
    const { companySnapshotJson, academySnapshotJson, id, month, academyName, subtotalPaise, currency, status,
      createdAt, invoiceNumber, issuedAt, dueOn, placeOfSupplyStateCode, cgstPaise, sgstPaise, igstPaise, totalPaise } = row;
    const safeRow = { id, month, academyName, subtotalPaise, currency, status, createdAt, invoiceNumber, issuedAt,
      dueOn, placeOfSupplyStateCode, cgstPaise, sgstPaise, igstPaise, totalPaise };
    const company = companySnapshotJson ? JSON.parse(companySnapshotJson) : null;
    const academy = recipient(academySnapshotJson);
    const taxPaise = company?.gstin && Number.isInteger(company.gstRateBps) && company.gstRateBps > 0
      ? estimateGstPaise(safeRow.subtotalPaise, company.gstRateBps) : null;
    const missing = [
      ...(!company ? ['Company billing details were missing when this draft was prepared.'] : []),
      ...(!academy ? ['Academy billing details were missing when this draft was prepared.'] : []),
      ...(company && !company.legalName?.trim() ? ['Company legal name is missing.'] : []),
      ...(academy && !academy.address?.trim() ? ['Academy billing address is missing.'] : []),
    ];
    return { found: true, ...safeRow, company, academy, taxPreview: taxPaise === null ? null : {
      rateBps: company.gstRateBps, taxPaise, totalPaise: safeRow.subtotalPaise + taxPaise },
      review: { billingDetailsReady: missing.length === 0, missing } };
  }
}
