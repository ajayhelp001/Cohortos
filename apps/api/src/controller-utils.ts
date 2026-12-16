import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { Auth } from './access';
export function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body);
  if (!r.success)
    throw new BadRequestException(
      r.error.issues.map((x) => x.path.join('.') + ': ' + x.message).join('; '),
    );
  return r.data;
}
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
export async function audit(tx: Prisma.TransactionClient, a: Auth, tenantId: string, action: string) {
  await tx.auditEvent.create({ data: { tenantId, actorId: a.userId, action } });
}
