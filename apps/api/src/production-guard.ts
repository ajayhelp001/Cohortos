import type { PrismaClient } from '@prisma/client';
import { demoAcademySlugs } from './security';
import { unpack } from './sms';

// Messages contain only fixed operational guidance, never database rows or secrets.
export class ProductionGuardError extends Error {}

export async function assertProductionSafety(db: PrismaClient) {
  if (process.env.NODE_ENV !== 'production') return;
  if (process.env.LOCAL_DEMO_OTP?.trim().toLowerCase() === 'true') {
    throw new ProductionGuardError('Production startup blocked: disable LOCAL_DEMO_OTP.');
  }
  if (process.env.TUITION_SANDBOX?.trim().toLowerCase() === 'true') {
    throw new ProductionGuardError('Production startup blocked: disable TUITION_SANDBOX.');
  }
  const demo = await db.tenant.findFirst({
    where: { slug: { in: demoAcademySlugs } },
    select: { id: true },
  });
  if (demo) {
    throw new ProductionGuardError('Production startup blocked: demo or apex academy exists. Use a clean production database.');
  }
  const owner = await db.user.findFirst({
    where: { platformOwner: true, email: 'owner@cohortos.test' },
    select: { id: true },
  });
  if (owner) {
    throw new ProductionGuardError('Production startup blocked: seeded platform owner exists. Use a clean production database.');
  }
  const configurations = await db.integration.findMany({
    where: { provider: 'SMS OTP' },
    select: { tenantId: true, label: true, encryptedConfig: true },
  });
  for (const row of configurations) {
    let mode: string;
    try {
      mode = unpack(row.tenantId, row.encryptedConfig).mode;
    } catch {
      throw new ProductionGuardError('Production startup blocked: SMS OTP configuration cannot be verified. Review the encrypted configuration.');
    }
    if (row.label === 'development' || mode === 'development') {
      throw new ProductionGuardError('Production startup blocked: stored development SMS OTP configuration exists.');
    }
  }
}
