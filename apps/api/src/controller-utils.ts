import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { Auth } from './access';
export { validate as parse } from './validation';
export function brand(t: {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  tagline: string;
  primary: string;
  secondary: string;
  primaryText: string | null;
  secondaryText: string | null;
  logoUrl: string | null;
}) {
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    displayName: t.displayName,
    tagline: t.tagline,
    primary: t.primary,
    secondary: t.secondary,
    primaryText: t.primaryText,
    secondaryText: t.secondaryText,
    logoUrl: t.logoUrl,
  };
}
export const label = z.string().trim().min(1).max(120);
export function admin(a: Auth) {
  if (a.role !== 'ADMIN' || !a.tenantId) throw new ForbiddenException();
  return a.tenantId;
}
export async function audit(tx: Prisma.TransactionClient, a: Auth, tenantId: string, action: string,
  before?: Record<string, unknown>, after?: Record<string, unknown>) {
  await tx.auditEvent.create({ data: { tenantId, actorId: a.userId, action,
    oldValue: before ? JSON.stringify(before) : null, newValue: after ? JSON.stringify(after) : null } });
}
