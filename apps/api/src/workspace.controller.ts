import { Controller, Get, Req, BadRequestException, Param } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { dashboard } from './dashboard';
import { scope, facultyBatches } from './admissions';
import { auth, db } from './access';
import { brand, admin } from './controller-utils';
import { allowedBatches, can } from './staff-permissions';
import { currentPlan, hasPlanHistory } from './plan-entitlements';

@Controller()
export class WorkspaceController {
  @Get('health') health() {
    return { status: 'ok' };
  }
  @Get('public/branding/:slug') async publicBrand(@Param('slug') slug: string) {
    const t = await db.tenant.findUnique({ where: { slug } });
    if (!t || !t.active) throw new BadRequestException('Unknown academy');
    return brand(t);
  }
  @Get('session') async session(@Req() req: Request) {
    const a = await auth(req);
    const t = a.tenantId ? await db.tenant.findUniqueOrThrow({ where: { id: a.tenantId } }) : null;
    const identity =
      a.memberId && a.tenantId
        ? await db.publicIdentity.findFirst({
            where: { tenantId: a.tenantId, memberId: a.memberId },
            select: { code: true },
          })
        : null;
    const [canAdmit, canManageEnquiries, canViewOwnEnquiries, canViewAllEnquiries, canViewFees, canCollectFees, canReportFees, canEditInstallments, canDiscount, canExportFees] = await Promise.all([
      can(a, 'admissions.create'), can(a, 'enquiries.manage'), can(a, 'enquiries.view_own'), can(a, 'enquiries.view_all'), can(a, 'fees.view'), can(a, 'fees.collect'),
      can(a, 'fees.report'), can(a, 'fees.edit_plan'),
      can(a, 'fees.discount'),
      can(a, 'exports.request'),
    ]);
    return {
      user: { name: a.name, role: a.role, publicId: identity?.code ?? null, authenticatorResetRequired: !!(await db.user.findUnique({ where: { id: a.userId }, select: { totpResetRequired: true } }))?.totpResetRequired, canAdmit, canEnquire: canManageEnquiries || canViewOwnEnquiries || canViewAllEnquiries, canManageEnquiries, canViewFees, canCollectFees, canReportFees, canEditInstallments, canDiscount, canExportFees },
      branding: t ? brand(t) : null,
      kyc: t ? {tenantId:t.id,status:t.kycStatus,reason:t.kycReason} : null,
    };
  }
  @Get('dashboard') async overview(@Req() req: Request) {
    return dashboard(db, admin(await auth(req)));
  }
  @Get('my-plan') async myPlan(@Req() req: Request) {
    const actor = await auth(req);
    if (!actor.tenantId) throw new BadRequestException('Academy account required.');
    const plan = await currentPlan(db, actor.tenantId);
    return { plan, assignmentLapsed: !plan && await hasPlanHistory(db, actor.tenantId) };
  }
  @Get('workspace') async workspace(@Req() req: Request) {
    const a = await auth(req);
    if (a.role === 'STAFF') {
      const permission = await can(a, 'admissions.create');
      const assigned = permission ? await allowedBatches(a, 'admissions.create') : [];
      return { counts: {}, integrations: [], batches: permission ? await db.batch.findMany({
        where: { tenantId: a.tenantId!, ...(assigned === undefined ? {} : { id: { in: assigned } }) },
        select: { id: true, name: true, program: true }, orderBy: { name: 'asc' }, take: 500,
      }) : [] };
    }
    if (a.role === 'PLATFORM') {
      const tenants = await db.tenant.findMany({
        orderBy: { createdAt: 'desc' },
        take: 200,
        select: {
          id: true,
          slug: true, active: true, examGift: true, examCredits: true, instituteType: true, kycStatus:true, testsEnabled: true, examsEnabled: true,
          name: true,
          displayName: true,
          primary: true,
          createdAt: true,
          _count: { select: { students: { where: { deactivatedAt: null } }, memberships: true } },
        },
      });
      return {
        tenants,
        counts: {
          academies: await db.tenant.count(),
          students: await db.student.count({ where: { deactivatedAt: null } }),
        },
      };
    }
    const where = scope(a);
    const students = await db.student.findMany({
      where,
      orderBy: { enrollment: 'asc' },
      take: 200,
      select: {
        id: true,
        enrollment: true,
        batch: { select: { name: true, program: true } },
        member: {
          select: {
            identities: { where: { kind: 'EID' }, select: { code: true } },
            user: { select: { name: true } },
          },
        },
      },
    });
    const studentScope = { student: where, tenantId: a.tenantId! };
    const results = await db.examResult.findMany({
      where: studentScope,
      orderBy: { publishedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        exam: true,
        score: true,
        maximum: true,
        publishedAt: true,
        student: { select: { member: { select: { user: { select: { name: true } } } } } },
      },
    });
    const attendance = await db.attendance.findMany({
      where: studentScope,
      orderBy: { occurredAt: 'desc' },
      take: 100,
      select: {
        id: true,
        direction: true,
        occurredAt: true,
        source: true,
        student: { select: { member: { select: { user: { select: { name: true } } } } } },
      },
    });
    const batchWhere: Prisma.BatchWhereInput =
      a.role === 'ADMIN'
        ? { tenantId: a.tenantId! }
        : a.role === 'FACULTY'
          ? facultyBatches(a.tenantId!, a.memberId!)
          : { tenantId: a.tenantId!, students: { some: where } };
    const batches = await db.batch.findMany({
      where: batchWhere,
      take: 200,
      select: { id: true, name: true, program: true },
    });
    const resources = await db.resource.findMany({
      where: { tenantId: a.tenantId!, batch: batchWhere },
      take: 100,
      select: { id: true, title: true, subject: true, batch: { select: { name: true } } },
    });
    const integrations =
      a.role === 'ADMIN'
        ? await db.integration.findMany({
            where: { tenantId: a.tenantId! },
            select: { provider: true, label: true, updatedAt: true },
          })
        : [];
    return {
      students,
      results,
      attendance,
      batches,
      resources,
      integrations,
      programs:
        a.role === 'ADMIN'
          ? await db.program.findMany({
              where: { tenantId: a.tenantId! },
              select: { name: true },
              orderBy: { name: 'asc' },
            })
          : undefined,
      counts: {
        students: await db.student.count({ where }),
        batches: await db.batch.count({ where: batchWhere }),
        results: await db.examResult.count({ where: studentScope }),
        attendance: await db.attendance.count({ where: studentScope }),
      },
    };
  }
}
