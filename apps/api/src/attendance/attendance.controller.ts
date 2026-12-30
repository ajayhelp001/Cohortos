import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Query,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { z } from 'zod';
import { auth, db } from '../access';
import { audit, parse } from '../controller-utils';
import { lockCalendar } from '../calendar';
import { register } from './roster';
import { requirePlanFeature } from '../plan-entitlements';
const date = z
  .string()
  .date()
  .refine((v) => v >= '1001-01-01' && v < '9999-12-31');
const id = z.string().min(1).max(191);
const change = z.strictObject({
  date,
  lessonId: id,
  reason: z.string().trim().max(200).optional(),
  rows: z
    .array(
      z.strictObject({
        id,
        version: z.number().int().nonnegative(),
        status: z.enum(['PRESENT', 'ABSENT', 'PENDING']),
        source: z.enum(['MANUAL', 'FILE']),
      }),
    )
    .min(1)
    .max(500),
});
@Controller('class-attendance')
export class AttendanceController {
  @Get()
  async read(@Req() req: Request, @Query() query: unknown) {
    const a = await auth(req);
    if (a.tenantId) await requirePlanFeature(db, a.tenantId, 'ATTENDANCE');
    const q = parse(z.strictObject({ date, lessonId: id.optional() }), query);
    return db.$transaction((tx) => register(tx, a, q.date, q.lessonId));
  }
  @Post()
  async save(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req),
      tenantId = a.tenantId;
    if (!tenantId || !['ADMIN', 'FACULTY'].includes(a.role)) throw new ForbiddenException();
    await requirePlanFeature(db, tenantId, 'ATTENDANCE');
    const x = parse(change, body);
    if (new Set(x.rows.map((r) => r.id)).size !== x.rows.length)
      throw new BadRequestException('Duplicate students.');
    return db.$transaction(async (tx) => {
      await lockCalendar(tx, tenantId);
      const day = await register(tx, a, x.date, x.lessonId);
      const slot = day.classes.find((s) => s.id === x.lessonId)!;
      if (!slot.started) throw new ConflictException('This class has not started yet.');
      const roster = new Map(slot.rows.map((s) => [s.id, s]));
      const data = x.rows.map((row) => {
        const old = roster.get(row.id);
        if (!old) throw new ForbiddenException();
        if (old.version !== row.version)
          throw new ConflictException('Attendance changed. Reload the register before saving.');
        if (old.status === row.status) throw new BadRequestException('Submit only changed entries.');
        if (old.version && !x.reason) throw new BadRequestException('Enter a correction reason.');
        return {
          tenantId,
          lessonId: x.lessonId,
          date: x.date,
          studentId: row.id,
          version: row.version + 1,
          status: row.status,
          reason: old.version ? x.reason : null,
          actorId: a.userId,
          source: row.source,
        };
      });
      await tx.classMark.createMany({ data });
      await audit(tx, a, tenantId, 'CLASS_ATTENDANCE:' + x.lessonId + ':' + x.date + ':' + data.length);
      return { saved: data.length };
    });
  }
}
