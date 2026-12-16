import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth, db } from './access';
import { admin, audit, label, parse } from './controller-utils';

const id = z.string().min(1).max(191);
const item = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('year'),
    name: label,
    startsOn: z
      .string()
      .date()
      .refine((v) => v >= '1000-01-01'),
    endsOn: z
      .string()
      .date()
      .refine((v) => v >= '1000-01-01'),
  }),
  z.strictObject({ kind: z.literal('program'), name: label }),
  z.strictObject({ kind: z.literal('subject'), name: label }),
  z.strictObject({ kind: z.literal('assignment'), yearId: id, batchId: id, subjectId: id }),
]);

@Controller('academics')
export class AcademicsController {
  @Get()
  async list(@Req() req: Request) {
    const tenantId = admin(await auth(req));
    const where = { tenantId };
    const select = { id: true, name: true };
    const orderBy = { name: 'asc' as const };
    const [years, programs, subjects, batches, assignments] = await db.$transaction([
      db.academicYear.findMany({
        where,
        select: { ...select, startsOn: true, endsOn: true },
        orderBy: { startsOn: 'desc' },
      }),
      db.program.findMany({
        where,
        select: { ...select, _count: { select: { batches: true } } },
        orderBy,
      }),
      db.subject.findMany({ where, select, orderBy }),
      db.batch.findMany({ where, select: { ...select, program: true }, orderBy }),
      db.batchSubject.findMany({ where, select: { yearId: true, batchId: true, subjectId: true } }),
    ]);
    return { years, programs, subjects, batches, assignments };
  }
  @Post()
  async create(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req),
      tenantId = admin(actor);
    const x = parse(item, body);
    try {
      return await db.$transaction(async (tx) => {
        let reference: string;
        if (x.kind === 'assignment') {
          const { yearId, batchId, subjectId } = x;
          const year = await tx.academicYear.findFirst({
            where: { tenantId, id: yearId },
            select: { id: true },
          });
          const batch = await tx.batch.findFirst({
            where: { tenantId, id: batchId },
            select: { id: true },
          });
          const subject = await tx.subject.findFirst({
            where: { tenantId, id: subjectId },
            select: { id: true },
          });
          if (!year || !batch || !subject)
            throw new BadRequestException('Choose a year, batch and subject from this academy.');
          await tx.batchSubject.create({ data: { tenantId, yearId, batchId, subjectId } });
          reference = [yearId, batchId, subjectId].join('/');
        } else {
          const data = { tenantId, name: x.name };
          if (x.kind === 'year') {
            if (x.startsOn >= x.endsOn)
              throw new BadRequestException('End date must be after start date.');
            reference = (
              await tx.academicYear.create({
                data: { ...data, startsOn: new Date(x.startsOn), endsOn: new Date(x.endsOn) },
              })
            ).id;
          } else if (x.kind === 'program') reference = (await tx.program.create({ data })).id;
          else reference = (await tx.subject.create({ data })).id;
        }
        await audit(tx, actor, tenantId, 'ACADEMIC_' + x.kind.toUpperCase() + '_CREATED:' + reference);
        return { id: reference };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException(
          x.kind === 'assignment'
            ? 'This subject is already assigned for that year and batch.'
            : x.kind === 'year'
              ? 'That year name or date range already exists.'
              : 'That name already exists.',
        );
      throw error;
    }
  }
}
