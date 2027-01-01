import { Body, Controller, ForbiddenException, Get, HttpException, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth, db } from './access';
import { authDigest } from './security';
import { validate } from './validation';

const statuses = ['NEW', 'CONTACTED', 'DEMO_BOOKED', 'QUALIFIED', 'LOST'] as const;
const leadInput = z.strictObject({
  requestId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  academyName: z.string().trim().min(2).max(160),
  email: z.email().max(254).transform(value => value.toLowerCase()),
  mobile: z.string().regex(/^[6-9]\d{9}$/).optional(),
  interest: z.enum(['BASIC', 'STANDARD', 'PREMIUM', 'UNSURE']),
  estimatedStudents: z.number().int().min(1).max(1000000).nullable(),
  consent: z.literal(true),
  website: z.string().max(0),
});
const updateInput = z.strictObject({
  status: z.enum(statuses),
  nextFollowUpAt: z.iso.datetime({ offset: true }).nullable(),
  outcomeNote: z.string().trim().max(1000).nullable(),
});
async function owner(req: Request) {
  const actor = await auth(req);
  if (actor.role !== 'PLATFORM') throw new ForbiddenException();
  return actor;
}

@Controller()
export class SalesLeadsController {
  @Post('public/leads')
  async create(@Req() req: Request, @Body() body: unknown) {
    const x = validate(leadInput, body);
    const network = authDigest('public-lead-ip', req.ip || 'unknown');
    const contact = authDigest('public-lead-contact', x.email);
    const now = new Date();
    const until = new Date(now.getTime() + 10 * 60_000);
    try {
      await db.$transaction(async tx => {
        // A retried browser submission must not create a second lead.
        if (await tx.salesLead.findUnique({ where: { requestId: x.requestId }, select: { id: true } })) return;
        for (const [key, limit] of [[network, 20], [contact, 3]] as const) {
          await tx.$executeRaw`INSERT INTO RateBucket (\`key\`, \`count\`, \`until\`) VALUES (${key}, 1, ${until})
            ON DUPLICATE KEY UPDATE \`count\` = IF(\`until\` <= ${now}, 1, \`count\` + 1),
            \`until\` = IF(\`until\` <= ${now}, ${until}, \`until\`)`;
          const row = await tx.rateBucket.findUniqueOrThrow({ where: { key } });
          if (row.count > limit) throw new HttpException('Too many requests. Please try later.', 429);
        }
        await tx.salesLead.create({ data: { requestId: x.requestId, name: x.name, academyName: x.academyName,
          email: x.email, mobile: x.mobile || null, interest: x.interest, estimatedStudents: x.estimatedStudents,
          source: 'PUBLIC_PLANS', consentAt: now } });
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
    }
    return { received: true };
  }

  @Get('company/leads')
  async list(@Req() req: Request, @Query('status') rawStatus?: string, @Query('cursor') rawCursor?: string) {
    await owner(req);
    const status = validate(z.enum(statuses).optional(), rawStatus || undefined);
    const cursor = validate(z.string().max(191).optional(), rawCursor || undefined);
    const rows = await db.salesLead.findMany({ where: status ? { status } : undefined,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: 31,
      select: { id: true, name: true, academyName: true, email: true, mobile: true, interest: true,
        estimatedStudents: true, source: true, status: true, assignedToId: true,
        nextFollowUpAt: true, outcomeNote: true, consentAt: true, createdAt: true } });
    return { items: rows.slice(0, 30), nextCursor: rows.length > 30 ? rows[29].id : null };
  }

  @Patch('company/leads/:id')
  async update(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await owner(req);
    const x = validate(updateInput, body);
    return db.$transaction(async tx => {
      const previous = await tx.salesLead.findUnique({ where: { id }, select: { status: true, nextFollowUpAt: true, outcomeNote: true } });
      if (!previous) throw new HttpException('Lead not found.', 404);
      const updated = await tx.salesLead.update({ where: { id }, data: { status: x.status,
        nextFollowUpAt: x.nextFollowUpAt ? new Date(x.nextFollowUpAt) : null,
        outcomeNote: x.outcomeNote || null, assignedToId: actor.userId } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'SALES_LEAD_UPDATED',
        oldValue: JSON.stringify({ id, ...previous }), newValue: JSON.stringify({ id, status: updated.status,
          nextFollowUpAt: updated.nextFollowUpAt, outcomeNote: updated.outcomeNote }) } });
      return { id: updated.id, status: updated.status, nextFollowUpAt: updated.nextFollowUpAt,
        outcomeNote: updated.outcomeNote };
    });
  }
}
