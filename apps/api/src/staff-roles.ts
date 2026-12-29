import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth, db } from './access';
import { activeStaffRights, staffPermissionCatalog } from './staff-permissions';
import { validate } from './validation';

export const staffTemplates = {
  Counsellor: ['enquiries.view_own', 'enquiries.manage', 'admissions.create', 'fees.discount'],
  Accountant: ['fees.view', 'fees.collect', 'fees.report', 'fees.edit_plan'],
  'Front desk': ['enquiries.view_own', 'enquiries.manage'],
  'Data entry': ['admissions.create'],
  'Academic coordinator': [],
  'HR manager': [],
} as const;
const permission = z.enum(activeStaffRights);
const details = z.strictObject({
  name: z.string().trim().min(2).max(80),
  batchScoped: z.array(z.literal('admissions.create')).default([]),
  permissions: z.array(permission).max(activeStaffRights.length)
    .refine(v => new Set(v).size === v.length, 'Choose each permission once.')
    .refine(v => !v.some(key => ['fees.collect', 'fees.report', 'fees.edit_plan'].includes(key)) || v.includes('fees.view'), 'Fee register actions also require fee viewing.')
    .refine(v => !v.includes('fees.discount') || v.includes('admissions.create'), 'Discount requests require admission access.'),
}).refine(v => v.batchScoped.every(key => v.permissions.includes(key)), { path: ['batchScoped'], message: 'Assign a right before choosing its batch scope.' });
const id = z.string().uuid();
async function academyAdmin(req: Request) {
  const actor = await auth(req);
  if (actor.role !== 'ADMIN' || !actor.tenantId) throw new ForbiddenException();
  return actor;
}
function scope(key: string, batchScoped: string[]) { return batchScoped.includes(key) ? 'ASSIGNED' : key === 'enquiries.manage' || key === 'enquiries.view_own' ? 'OWN' : 'ALL'; }

@Controller('staff-roles')
export class StaffRoles {
  @Get() async list(@Req() req: Request) {
    const actor = await academyAdmin(req);
    const roles = await db.staffRole.findMany({ where: { tenantId: actor.tenantId! },
      orderBy: { name: 'asc' }, select: { id: true, name: true, template: true, system: true,
        permissions: { select: { key: true, scope: true } }, _count: { select: { members: true } } } });
    return { templates: staffTemplates, catalog: staffPermissionCatalog, roles };
  }
  @Post() async create(@Req() req: Request, @Body() body: unknown) {
    const actor = await academyAdmin(req), x = validate(details, body);
    try {
      return await db.$transaction(async tx => {
        const role = await tx.staffRole.create({ data: { id: randomUUID(), tenantId: actor.tenantId!, name: x.name,
          permissions: { create: x.permissions.map(key => ({ key, scope: scope(key, x.batchScoped) })) } }, select: { id: true, name: true } });
        await tx.auditEvent.create({ data: { tenantId: actor.tenantId!, actorId: actor.userId,
          action: 'STAFF_ROLE_CREATED:' + role.id,
          newValue: JSON.stringify({ name: x.name, permissions: x.permissions, batchScoped: x.batchScoped }) } });
        return role;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('A staff role with this name already exists.');
      throw error;
    }
  }
  @Patch(':id') async update(@Req() req: Request, @Param('id') rawId: string, @Body() body: unknown) {
    const actor = await academyAdmin(req), roleId = validate(id, rawId), x = validate(details, body);
    try {
      return await db.$transaction(async tx => {
        const role = await tx.staffRole.findFirst({ where: { id: roleId, tenantId: actor.tenantId! }, select: {
          id: true, system: true, name: true, permissions: { select: { key: true, scope: true } },
        } });
        if (!role || role.system) throw new BadRequestException('Editable staff role unavailable.');
        await tx.staffRole.update({ where: { id: roleId }, data: { name: x.name } });
        await tx.rolePermission.deleteMany({ where: { roleId } });
        await tx.rolePermission.createMany({ data: x.permissions.map(key => ({ roleId, key, scope: scope(key, x.batchScoped) })) });
        await tx.auditEvent.create({ data: { tenantId: actor.tenantId!, actorId: actor.userId,
          action: 'STAFF_ROLE_UPDATED:' + roleId,
          oldValue: JSON.stringify({ name: role.name, permissions: role.permissions }),
          newValue: JSON.stringify({ name: x.name, permissions: x.permissions.map(key => ({ key, scope: scope(key, x.batchScoped) })) }) } });
        return { id: roleId, name: x.name };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('A staff role with this name already exists.');
      throw error;
    }
  }
  @Delete(':id') async remove(@Req() req: Request, @Param('id') rawId: string) {
    const actor = await academyAdmin(req), roleId = validate(id, rawId);
    return db.$transaction(async tx => {
      const role = await tx.staffRole.findFirst({ where: { id: roleId, tenantId: actor.tenantId! }, select: {
        id: true, system: true, name: true, permissions: { select: { key: true, scope: true } },
        _count: { select: { members: true } },
      } });
      if (!role || role.system) throw new BadRequestException('Editable staff role unavailable.');
      if (role._count.members) throw new ConflictException('Reassign staff before deleting this role.');
      await tx.staffRole.delete({ where: { id: roleId } });
      await tx.auditEvent.create({ data: { tenantId: actor.tenantId!, actorId: actor.userId,
        action: 'STAFF_ROLE_DELETED:' + roleId,
        oldValue: JSON.stringify({ name: role.name, permissions: role.permissions }),
        newValue: JSON.stringify({ deleted: true }) } });
      return { deleted: true };
    });
  }
}
