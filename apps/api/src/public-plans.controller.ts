import { Controller, Get } from '@nestjs/common';
import { db } from './access';

@Controller('public')
export class PublicPlansController {
  @Get('plans')
  async plans() {
    const versions = await db.planVersion.findMany({ where: { status: 'PUBLISHED' },
      orderBy: [{ plan: { code: 'asc' } }, { version: 'desc' }],
      select: { version: true, name: true, publicDescription: true, monthlyRatePaise: true,
        plan: { select: { code: true } }, entitlements: { select: { featureKey: true, state: true } } } });
    const latest = new Map<string, typeof versions[number]>();
    for (const version of versions) if (!latest.has(version.plan.code)) latest.set(version.plan.code, version);
    return [...latest.values()].map(({ version, name, publicDescription, monthlyRatePaise, plan, entitlements }) =>
      ({ id: plan.code, version, name, publicDescription, monthlyRatePaise, code: plan.code, entitlements }));
  }
}