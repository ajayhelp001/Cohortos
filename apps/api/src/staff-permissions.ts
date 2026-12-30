import { ForbiddenException } from '@nestjs/common';
import type { Auth } from './access';
import { db } from './access';

// Only rights with a reviewed API implementation are active. The larger
// permission catalogue in the master plan will be enabled with its module.
export const activeStaffRights = [
  'enquiries.view_own',
  'enquiries.view_all',
  'enquiries.manage',
  'admissions.create',
  'fees.view',
  'fees.collect',
  'fees.discount',
  'fees.report',
  'fees.edit_plan',
  'exports.request',
] as const;
export type ActiveStaffRight = typeof activeStaffRights[number];

// Registration is intentionally separate from activation. A future module must
// add its server-side guard before moving a right into activeStaffRights.
export const plannedStaffRights = [
  'students.view', 'students.create', 'students.edit', 'students.deactivate', 'students.import',
  'academics.manage', 'timetable.manage', 'attendance.mark', 'attendance.edit', 'syllabus.manage',
  'tests.view', 'tests.manage', 'results.view', 'results.import',
  'hr.view', 'hr.attendance_edit', 'hr.leave_approve', 'hr.payroll_prepare', 'hr.payroll_pay',
  'messages.send', 'messages.templates', 'staff.manage', 'settings.manage', 'reports.view',
  'fees.refund', 'fees.access_override', 'store.view', 'store.manage', 'store.sell', 'store.refund',
] as const;
export const staffPermissionCatalog = [...activeStaffRights.map(key => ({ key, available: true })),
  ...plannedStaffRights.map(key => ({ key, available: false }))];

const column: Partial<Record<ActiveStaffRight, 'canEnquire' | 'canAdmit' | 'canCollectFees'>> = {
  'enquiries.view_own': 'canEnquire',
  'enquiries.manage': 'canEnquire',
  'admissions.create': 'canAdmit',
  'fees.view': 'canCollectFees',
  'fees.collect': 'canCollectFees',
  'fees.discount': 'canAdmit',
};

async function staffScope(actor: Auth, right: ActiveStaffRight): Promise<string | null> {
  if (!actor.tenantId || !actor.memberId) return null;
  if (actor.role === 'ADMIN') return 'ALL';
  if (actor.role !== 'STAFF') return null;
  const member = await db.membership.findFirst({
    where: { id: actor.memberId, tenantId: actor.tenantId, role: 'STAFF', disabledAt: null },
    select: { canEnquire: true, canAdmit: true, canCollectFees: true, staffRoleId: true,
      staffRole: { select: { permissions: { where: { key: right }, select: { scope: true } } } } },
  });
  if (!member) return null;
  if (member.staffRoleId) return member.staffRole?.permissions[0]?.scope ?? null;
  const legacy = column[right];
  return legacy && member[legacy] ? 'ALL' : null;
}

export async function can(actor: Auth, right: ActiveStaffRight): Promise<boolean> {
  return (await staffScope(actor, right)) !== null;
}

export async function requireRight(actor: Auth, right: ActiveStaffRight): Promise<string> {
  if (!await can(actor, right)) throw new ForbiddenException(`${right} permission is required.`);
  return actor.tenantId!;
}

export async function requireBatchRight(actor: Auth, right: ActiveStaffRight, batchId: string): Promise<string> {
  const allowed = await allowedBatches(actor, right);
  if (allowed !== undefined && !allowed.includes(batchId)) throw new ForbiddenException('This batch is not assigned to your staff account.');
  return actor.tenantId!;
}

// Only explicit ALL access may omit the batch filter.
export async function allowedBatches(actor: Auth, right: ActiveStaffRight): Promise<string[] | undefined> {
  const scope = await staffScope(actor, right);
  if (scope === 'ALL') return undefined;
  if (scope !== 'ASSIGNED') throw new ForbiddenException(right + ' permission is required.');
  const tenantId = actor.tenantId!;
  const grants = await db.staffBatchGrant.findMany({
    where: { tenantId, memberId: actor.memberId! }, select: { batchId: true },
  });
  return grants.map(grant => grant.batchId);
}
