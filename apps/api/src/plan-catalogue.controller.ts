import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { auth, db } from './access';
import { validate } from './validation';
import { assignPlanVersion } from './plan-assignment';

const codes = ['BASIC', 'STANDARD', 'PREMIUM'] as const;
const features = ['STUDENT_RECORDS', 'ATTENDANCE', 'FEES', 'RESULTS', 'FAMILY_ACCESS', 'ASK_COHORTOS', 'SMS_2FACTOR', 'WHATSAPP_MSG91', 'ONLINE_TESTS', 'HOSTED_ADDRESS', 'CUSTOM_DOMAIN', 'MINI_WEBSITE'] as const;
const states = ['INCLUDED', 'ELIGIBLE', 'OPTIONAL', 'PREVIEW_ONLY', 'BLOCKED'] as const;
const ownerSwitchable = new Set<(typeof features)[number]>(['ATTENDANCE', 'FEES', 'RESULTS', 'ONLINE_TESTS']);
export const fixedStates: Partial<Record<(typeof features)[number], Partial<Record<(typeof codes)[number], (typeof states)[number]>>>> = {
  STUDENT_RECORDS: { BASIC: 'INCLUDED', STANDARD: 'INCLUDED', PREMIUM: 'INCLUDED' },
  ATTENDANCE: { BASIC: 'INCLUDED', STANDARD: 'INCLUDED', PREMIUM: 'INCLUDED' },
  FEES: { BASIC: 'INCLUDED', STANDARD: 'INCLUDED', PREMIUM: 'INCLUDED' },
  RESULTS: { BASIC: 'INCLUDED', STANDARD: 'INCLUDED', PREMIUM: 'INCLUDED' },
  FAMILY_ACCESS: { BASIC: 'INCLUDED', STANDARD: 'INCLUDED', PREMIUM: 'INCLUDED' },
  ASK_COHORTOS: { BASIC: 'INCLUDED', STANDARD: 'INCLUDED', PREMIUM: 'INCLUDED' },
  SMS_2FACTOR: { BASIC: 'ELIGIBLE', STANDARD: 'ELIGIBLE', PREMIUM: 'ELIGIBLE' },
  WHATSAPP_MSG91: { BASIC: 'BLOCKED', STANDARD: 'ELIGIBLE', PREMIUM: 'ELIGIBLE' },
  ONLINE_TESTS: { BASIC: 'PREVIEW_ONLY', STANDARD: 'INCLUDED', PREMIUM: 'INCLUDED' },
  HOSTED_ADDRESS: { BASIC: 'INCLUDED', STANDARD: 'INCLUDED', PREMIUM: 'INCLUDED' },
  CUSTOM_DOMAIN: { BASIC: 'BLOCKED', STANDARD: 'OPTIONAL', PREMIUM: 'INCLUDED' },
  MINI_WEBSITE: { BASIC: 'BLOCKED', STANDARD: 'BLOCKED', PREMIUM: 'INCLUDED' },
};
const input = z.strictObject({
  name: z.string().trim().min(1).max(80),
  publicDescription: z.string().trim().max(1000),
  monthlyRatePaise: z.number().int().min(1).max(100000000).nullable().optional(),
  entitlements: z.array(z.strictObject({ featureKey: z.enum(features), state: z.enum(states) })).length(features.length),
});
export function checkedPlanDraft(code: (typeof codes)[number], value: unknown) {
  const x = validate(input, value);
  if (new Set(x.entitlements.map(row => row.featureKey)).size !== features.length)
    throw new BadRequestException('Provide each plan feature exactly once.');
  for (const row of x.entitlements) {
    const defaultState = fixedStates[row.featureKey]?.[code];
    const canBlock = ownerSwitchable.has(row.featureKey) &&
      !(row.featureKey === 'ONLINE_TESTS' && code === 'BASIC');
    if (row.state !== defaultState && !(canBlock && row.state === 'BLOCKED'))
      throw new BadRequestException(`Unsupported state for ${row.featureKey}.`);
  }
  return { ...x, monthlyRatePaise: x.monthlyRatePaise ?? null };
}
async function owner(req: Request) {
  const actor = await auth(req);
  if (actor.role !== 'PLATFORM') throw new ForbiddenException();
  return actor;
}

@Controller('company/plans')
export class PlanCatalogueController {
  @Get('matrix')
  async matrix(@Req() req: Request) {
    await owner(req);
    return { codes, features: features.map(featureKey => ({ featureKey, ownerSwitchable: ownerSwitchable.has(featureKey),
      states: Object.fromEntries(codes.map(code => [code, fixedStates[featureKey]?.[code]])) })) };
  }
  @Get()
  async list(@Req() req: Request) {
    await owner(req);
    return db.planCatalog.findMany({ orderBy: { code: 'asc' }, include: {
      versions: { orderBy: { version: 'desc' }, take: 10, include: { entitlements: { orderBy: { featureKey: 'asc' } } } },
    } });
  }

  @Get('assignments')
  async assignments(@Req() req: Request, @Query('search') rawSearch?: string, @Query('cursor') rawCursor?: string) {
    await owner(req);
    const search = validate(z.string().trim().max(80).optional(), rawSearch);
    const cursor = validate(z.string().max(191).optional(), rawCursor);
    const now = new Date();
    const academies = await db.tenant.findMany({ where: search ? { OR: [{ slug: { startsWith: search.toLowerCase() } }, { name: { startsWith: search } }] } : undefined,
      orderBy: { id: 'asc' }, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: 21,
      select: { id: true, name: true, slug: true, active: true } });
    const page = academies.slice(0, 20);
    const assignments = page.length ? await db.tenantPlanAssignment.findMany({ where: { tenantId: { in: page.map(row => row.id) }, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }] },
      select: { tenantId: true, effectiveFrom: true, planVersion: { select: { version: true, name: true, status: true, plan: { select: { code: true } } } } } }) : [];
    const historical = page.length ? await db.tenantPlanAssignment.groupBy({ where: { tenantId: { in: page.map(row => row.id) } },
      by: ['tenantId'] }) : [];
    const byTenant = new Map(assignments.map(row => [row.tenantId, row]));
    const previouslyAssigned = new Set(historical.map(row => row.tenantId));
    return { items: page.map(academy => ({ ...academy, assignment: byTenant.get(academy.id) ?? null,
      assignmentLapsed: !byTenant.has(academy.id) && previouslyAssigned.has(academy.id) })),
      nextCursor: academies.length > 20 ? page.at(-1)?.id ?? null : null };
  }

  @Post('assignments/:tenantId')
  async assign(@Req() req: Request, @Param('tenantId') tenantId: string, @Body() body: unknown) {
    const actor = await owner(req);
    const x = validate(z.strictObject({ planVersionId: z.string().min(1), reason: z.string().trim().min(8).max(500) }), body);
    return db.$transaction(tx => assignPlanVersion(tx, tenantId, x.planVersionId, actor.userId, x.reason));
  }

  @Post(':code/drafts')
  async draft(@Req() req: Request, @Param('code') rawCode: string, @Body() body: unknown) {
    const actor = await owner(req);
    const code = z.enum(codes).safeParse(rawCode.toUpperCase());
    if (!code.success) throw new BadRequestException('Unknown plan code.');
    const x = checkedPlanDraft(code.data, body);
    return db.$transaction(async tx => {
      // Serialize versions for one plan by locking its row. A published version stays untouched.
      let plan = await tx.planCatalog.findUnique({ where: { code: code.data } });
      if (!plan) {
        try { plan = await tx.planCatalog.create({ data: { code: code.data, name: x.name } }); }
        catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            throw new ConflictException('Plan creation is already in progress. Retry this request.');
          throw error;
        }
      }
      await tx.$queryRaw`SELECT id FROM PlanCatalog WHERE id = ${plan.id} FOR UPDATE`;
      const latest = await tx.planVersion.findFirst({ where: { planId: plan.id }, orderBy: { version: 'desc' } });
      if (latest?.status === 'DRAFT') throw new ConflictException('Edit or publish the existing draft first.');
      const version = await tx.planVersion.create({ data: { planId: plan.id, version: (latest?.version ?? 0) + 1, name: x.name,
        createdById: actor.userId, publicDescription: x.publicDescription, monthlyRatePaise: x.monthlyRatePaise,
        entitlements: { create: x.entitlements } }, include: { entitlements: true } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: `PLAN_DRAFT_CREATED:${code.data}`,
        newValue: JSON.stringify({ version: version.version, name: x.name, monthlyRatePaise: x.monthlyRatePaise, entitlements: x.entitlements }) } });
      return version;
    });
  }

  @Patch(':code/drafts/:version')
  async edit(@Req() req: Request, @Param('code') rawCode: string, @Param('version') rawVersion: string, @Body() body: unknown) {
    const actor = await owner(req);
    const code = z.enum(codes).safeParse(rawCode.toUpperCase());
    const number = Number(rawVersion);
    if (!code.success || !Number.isSafeInteger(number) || number < 1) throw new BadRequestException('Invalid plan version.');
    const x = checkedPlanDraft(code.data, body);
    return db.$transaction(async tx => {
      const plan = await tx.planCatalog.findUnique({ where: { code: code.data } });
      if (!plan) throw new ConflictException('Plan draft not found.');
      await tx.$queryRaw`SELECT id FROM PlanCatalog WHERE id = ${plan.id} FOR UPDATE`;
      const version = await tx.planVersion.findUnique({ where: { planId_version: { planId: plan.id, version: number } }, include: { entitlements: true } });
      if (!version || version.status !== 'DRAFT') throw new ConflictException('Only a draft can be edited.');
      const before = { name: version.name, publicDescription: version.publicDescription, monthlyRatePaise: version.monthlyRatePaise, entitlements: version.entitlements.map(row => ({ featureKey: row.featureKey, state: row.state })) };
      await tx.planVersion.update({ where: { id: version.id }, data: { name: x.name, publicDescription: x.publicDescription, monthlyRatePaise: x.monthlyRatePaise } });
      await tx.planEntitlement.deleteMany({ where: { planVersionId: version.id } });
      await tx.planEntitlement.createMany({ data: x.entitlements.map(row => ({ ...row, planVersionId: version.id })) });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: `PLAN_DRAFT_EDITED:${code.data}`,
        oldValue: JSON.stringify(before), newValue: JSON.stringify({ version: number, ...x }) } });
      return tx.planVersion.findUniqueOrThrow({ where: { id: version.id }, include: { entitlements: true } });
    });
  }

  @Post(':code/drafts/:version/publish')
  async publish(@Req() req: Request, @Param('code') rawCode: string, @Param('version') rawVersion: string, @Body() body: unknown) {
    const actor = await owner(req);
    const code = z.enum(codes).safeParse(rawCode.toUpperCase());
    const number = Number(rawVersion);
    if (!code.success || !Number.isSafeInteger(number) || number < 1) throw new BadRequestException('Invalid plan version.');
    return db.$transaction(async tx => {
      const plan = await tx.planCatalog.findUnique({ where: { code: code.data } });
      if (!plan) throw new ConflictException('Plan draft not found.');
      await tx.$queryRaw`SELECT id FROM PlanCatalog WHERE id = ${plan.id} FOR UPDATE`;
      const version = await tx.planVersion.findUnique({ where: { planId_version: { planId: plan.id, version: number } }, include: { entitlements: true } });
      if (!version || version.status !== 'DRAFT') throw new ConflictException('Only a draft can be published.');
      const preview = checkedPlanDraft(code.data, body);
      if (version.name !== preview.name || version.publicDescription !== preview.publicDescription || version.monthlyRatePaise !== preview.monthlyRatePaise ||
          preview.entitlements.some(item => !version.entitlements.some(row =>
            row.featureKey === item.featureKey && row.state === item.state))) {
        throw new ConflictException('This draft changed. Close the preview and reload the page to review the latest version.');
      }
      const latest = await tx.planVersion.findFirst({ where: { planId: plan.id }, orderBy: { version: 'desc' }, select: { id: true } });
      if (latest?.id !== version.id) throw new ConflictException('Publish the latest plan version.');
      if (version.entitlements.length !== features.length) throw new ConflictException('Complete the feature matrix before publishing.');
      const updated = await tx.planVersion.update({ where: { id: version.id }, data: { status: 'PUBLISHED', publishedAt: new Date() }, include: { entitlements: true } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: `PLAN_PUBLISHED:${code.data}`,
        newValue: JSON.stringify({ version: number, monthlyRatePaise: updated.monthlyRatePaise, entitlements: updated.entitlements.map(row => ({ featureKey: row.featureKey, state: row.state })) }) } });
      return updated;
    });
  }
}
