import { ForbiddenException } from '@nestjs/common';
import type { Auth } from './access';
import { db } from './access';

// Only rights with a reviewed API implementation are active. The larger
// permission catalogue in the master plan will be enabled with its module.
export const activeStaffRights = [
  'enquiries.manage',
  'admissions.create',
  'fees.view',
  'fees.collect',
] as const;
export type ActiveStaffRight = typeof activeStaffRights[number];

const column: Record<ActiveStaffRight, 'canEnquire' | 'canAdmit' | 'canCollectFees'> = {
  'enquiries.manage': 'canEnquire',
  'admissions.create': 'canAdmit',
  'fees.view': 'canCollectFees',
  'fees.collect': 'canCollectFees',
};

export async function can(actor: Auth, right: ActiveStaffRight): Promise<boolean> {
  if (!actor.tenantId || !actor.memberId) return false;
  if (actor.role === 'ADMIN') return true;
  if (actor.role !== 'STAFF') return false;
  const member = await db.membership.findFirst({
    where: { id: actor.memberId, tenantId: actor.tenantId, role: 'STAFF', disabledAt: null },
    select: { canEnquire: true, canAdmit: true, canCollectFees: true, staffRoleId: true,
      staffRole: { select: { permissions: { where: { key: right }, select: { key: true } } } } },
  });
  if (!member) return false;
  if (member.staffRoleId) return !!member.staffRole?.permissions.length;
  return member[column[right]];
}

export async function requireRight(actor: Auth, right: ActiveStaffRight): Promise<string> {
  if (!await can(actor, right)) throw new ForbiddenException(`${right} permission is required.`);
  return actor.tenantId!;
}
