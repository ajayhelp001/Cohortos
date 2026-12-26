import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Body,
  Req,
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { demoAcademySlugs, passwordHash } from './security';
import { issueId } from './identities';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Auth, auth, db } from './access';
import { seedInstituteDefaults } from './institute-defaults';
import { enqueueMail } from './mail-outbox';
import { brand, admin, parse, audit, label } from './controller-utils';
const email = z
  .string()
  .email()
  .max(180)
  .transform((x) => x.toLowerCase());
const password = z.string().min(12).max(128);
const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/)
  .refine((x) => !['platform', 'panel', 'referral'].includes(x) && (process.env.NODE_ENV !== 'production' || !demoAcademySlugs.includes(x)), 'This academy code is reserved.');
const batchFields = z.strictObject({ name: label, program: label });
const batchLinks = {
  terms: true,
  students: true,
  teachers: true,
  resources: true,
  curriculum: true,
  periods: true,
} as const;
function platform(a: Auth) {
  if (a.role !== 'PLATFORM') throw new ForbiddenException();
}
@Controller()
export class ManagementController {
  @Post('batches') async addBatch(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    const tenantId = admin(a);
    const x = parse(batchFields, body);
    try {
      return await db.$transaction(async (tx) => {
        const program = await tx.program.upsert({
          where: { tenantId_name: { tenantId, name: x.program } },
          create: { tenantId, name: x.program },
          update: {},
        });
        const b = await tx.batch.create({
          data: { id: randomUUID(), tenantId, name: x.name, program: program.name },
        });
        await audit(tx, a, tenantId, 'BATCH_CREATED');
        return b;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('Batch already exists');
      throw e;
    }
  }
  @Get('batches/manage')
  async batches(@Req() req: Request) {
    const tenantId = admin(await auth(req));
    const [batches, papers] = await Promise.all([
      db.batch.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, program: true, _count: { select: batchLinks } },
      }),
      db.paper.groupBy({ by: ['batchId'], where: { tenantId }, _count: true }),
    ]);
    const paperCounts = new Map(papers.map((paper) => [paper.batchId, paper._count]));
    return batches.map(({ _count, ...batch }) => ({
      ...batch,
      students: _count.students,
      linked: Object.values(_count).some((count) => count > 0) || (paperCounts.get(batch.id) ?? 0) > 0,
    }));
  }

  @Patch('batches/:id')
  async editBatch(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    const tenantId = admin(actor);
    const { name, program, previous } = parse(batchFields.extend({ previous: batchFields }), body);
    try {
      return await db.$transaction(async (tx) => {
        const key = { tenantId_id: { tenantId, id } };
        const batch = await tx.batch.findUnique({ where: key });
        if (!batch) throw new NotFoundException('Batch not found.');
        await tx.program.upsert({
          where: { tenantId_name: { tenantId, name: program } },
          create: { tenantId, name: program },
          update: {},
        });
        const changed = await tx.batch.updateMany({
          where: { tenantId, id, name: previous.name, program: previous.program },
          data: { name, program },
        });
        if (!changed.count)
          throw new ConflictException('The batch changed. Reopen it to load the latest details.');
        await audit(tx, actor, tenantId, 'BATCH_UPDATED:' + id);
        return { id, name, program };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException('A batch with this name already exists.');
      throw error;
    }
  }

  @Delete('batches/:id')
  async deleteBatch(@Req() req: Request, @Param('id') id: string) {
    const actor = await auth(req);
    const tenantId = admin(actor);
    const linked = () =>
      new ConflictException('This batch has linked records or history and cannot be deleted.');
    try {
      return await db.$transaction(async (tx) => {
        // Serialize with paper scheduling because Paper.batchId is not a foreign key.
        await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
        const key = { tenantId_id: { tenantId, id } };
        const batch = await tx.batch.findUnique({
          where: key,
          select: { _count: { select: batchLinks } },
        });
        if (!batch) throw new NotFoundException('Batch not found.');
        if (
          Object.values(batch._count).some((count) => count > 0) ||
          (await tx.paper.count({ where: { tenantId, batchId: id } }))
        )
          throw linked();
        await tx.batch.delete({ where: key });
        await audit(tx, actor, tenantId, 'BATCH_DELETED:' + id);
        return { deleted: true };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003')
        throw linked();
      throw error;
    }
  }

  @Post('academies/status')
  async status(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    platform(actor);
    const { id, active } = parse(z.strictObject({ id: label, active: z.boolean() }), body);
    await db.$transaction(async (tx) => {
      const current = await tx.tenant.findUnique({where:{id}});
      if (!current || current.active === active) throw new ConflictException('Academy status changed. Refresh and try again.');
      if (active && current.instituteType) await seedInstituteDefaults(tx,id,current.instituteType);
      const changed = await tx.tenant.updateMany({ where: { id, active: !active }, data: { active } });
      if (!changed.count) throw new ConflictException('Academy status changed. Refresh and try again.');
      if (!active) {
        await tx.loginSession.deleteMany({ where: { tenantId: id } });
        await tx.authChallenge.deleteMany({ where: { tenantId: id } });
      }
      await audit(tx, actor, id, active ? 'ACADEMY_ACTIVATED' : 'ACADEMY_DEACTIVATED');
    });
    return { active };
  }
  @Post('academies') async academy(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    platform(a);
    const x = parse(
      z.strictObject({
        name: label,
        slug,
        adminName: label,
        adminEmail: email,
        adminPassword: password,
        gift: z.number().int().min(1).max(1000000).optional(),
        instituteType: z.enum(['JEE', 'NEET', 'JEE_NEET']),
        testsEnabled: z.boolean().optional(),
        examsEnabled: z.boolean().optional(),
      }),
      body,
    );
    const adminHash = await passwordHash(x.adminPassword),
      setupCode = randomBytes(12).toString('hex');
    try {
      return await db.$transaction(async (tx) => {
        const t = await tx.tenant.create({
          data: {
            id: randomUUID(),
            slug: x.slug,
            name: x.name,
            displayName: x.name,
            instituteType: x.instituteType,
            testsEnabled: x.testsEnabled,
            examsEnabled: x.examsEnabled,
            examGift: x.gift,
            examCredits: x.gift,
          },
        });
        const u = await tx.user.create({
          data: {
            id: randomUUID(),
            email: x.adminEmail,
            name: x.adminName,
            passwordHash: adminHash,
            recovery: JSON.stringify([createHash('sha256').update(setupCode).digest('hex')]),
          },
        });
        const adminMember = await tx.membership.create({
          data: { id: randomUUID(), tenantId: t.id, userId: u.id, role: 'ADMIN' },
        });
        const adminId = await issueId(tx, t.id, 'AID', adminMember.id);
        await audit(tx, a, t.id, 'ACADEMY_CREATED');
        await seedInstituteDefaults(tx,t.id,x.instituteType);
        await enqueueMail(tx, {
          tenantId: t.id, recipient: x.adminEmail, template: 'ACADEMY_REGISTERED',
          text: `${x.adminName}, your ${x.name} CohortOS academy record was created. Your company administrator will provide account setup instructions separately.`,
        });
        if (x.gift) await audit(tx, a, t.id, 'WELCOME_CREDITS:' + x.gift);
        return { ...brand(t), adminId, setupCode };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('Academy slug or admin email already exists');
      throw e;
    }
  }
  @Patch('academies/:id/institute-type')
  async changeInstituteType(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    platform(actor);
    const { instituteType } = parse(z.strictObject({instituteType:z.enum(['JEE','NEET','JEE_NEET'])}),body);
    return db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${id} FOR UPDATE`;
      const previous = await tx.tenant.findUnique({where:{id}});
      if (!previous) throw new NotFoundException('Academy not found.');
      if (previous.instituteType === instituteType) return {instituteType};
      await tx.tenant.update({where:{id},data:{instituteType}});
      await seedInstituteDefaults(tx,id,instituteType);
      await audit(tx,actor,id,`INSTITUTE_TYPE:${previous.instituteType}->${instituteType}`);
      return {instituteType};
    });
  }
}
