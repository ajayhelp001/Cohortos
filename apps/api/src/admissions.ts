import { sandboxEnabled } from './tuition/sandbox';
import {
  BadRequestException,
  ConflictException,
  Controller,
  Get,
  Post,
  Req,
  Body,
  Param,
  ForbiddenException,
  NotFoundException,
  Query,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { Auth, auth, db, mobile } from './access';
import { issueId } from './identities';
import { z } from 'zod';

import sharp from 'sharp';

const photo = z
  .string()
  .max(85000)
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/);
async function portrait(source: string) {
  try {
    const image = sharp(Buffer.from(source.split(',')[1], 'base64'), {
      limitInputPixels: 2000000,
      failOn: 'warning',
    });
    if ((await image.metadata()).format !== 'jpeg') throw Error();
    const clean = await image.rotate().resize(360, 450).jpeg({ quality: 88 }).toBuffer();
    return 'data:image/jpeg;base64,' + clean.toString('base64');
  } catch {
    throw new BadRequestException('Please choose a valid portrait.');
  }
}
const text = z.string().trim().min(1).max(120);
const email = z.string().trim().email().max(180).toLowerCase();
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) => Number.isFinite(+new Date(v)) && new Date(v).toISOString().slice(0, 10) === v,
    'Invalid date',
  );
const color = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, 'Choose a six-digit hex color.')
  .nullable();
const palette = z.strictObject({ cardPrimary: color, cardSecondary: color, cardText: color });
const paletteFields = { cardPrimary: true, cardSecondary: true, cardText: true } as const;
const charge = z.strictObject({
  due: date,
  amount: z
    .string()
    .regex(/^\d{1,7}(\.\d{1,2})?$/, 'Use rupees with up to two decimal places')
    .refine((v) => Number(v) > 0, 'Enter a positive amount'),
});
const fees = z
  .array(charge)
  .max(24)
  .refine((rows) => new Set(rows.map((r) => r.due)).size === rows.length, 'Use distinct due dates');
const existing = z.strictObject({ guardianId: text.toUpperCase(), guardianEmail: email });
const record = z
  .strictObject({
    photo: photo.optional(),
    name: text,
    email,
    mobile,
    batchId: text,
    birthDate: date
      .refine((d) => d <= new Date().toISOString().slice(0, 10), 'Future birth date')
      .optional(),
    address: z.string().trim().max(300).optional(),
    guardianEmail: email,
    guardianName: text.optional(),
    guardianMobile: mobile.optional(),
    guardianId: text.toUpperCase().optional(),
    fees: fees.optional(),
    totalFee: charge.shape.amount.optional(),
    enquiryCode: text.optional(),
  })
  .refine(
    (x) =>
      !x.totalFee ||
      Math.round(Number(x.totalFee) * 100) ===
        x.fees?.reduce((n, f) => n + Math.round(Number(f.amount) * 100), 0),
    'Installments must add up to the total fee.',
  )
  .refine((x) => x.email !== x.guardianEmail, 'Use different student and guardian emails')
  .refine(
    (x) =>
      x.guardianId ? !x.guardianName && !x.guardianMobile : !!x.guardianName && !!x.guardianMobile,
    'Provide a new guardian or a verified parent ID and email',
  );
type Row = z.infer<typeof record>;
type Tx = Prisma.TransactionClient;
function read<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const r = schema.safeParse(input);
  if (!r.success)
    throw new BadRequestException(
      r.error.issues.map((i) => [i.path.join('.'), i.message].join(' ')).join(', '),
    );
  return r.data;
}
function admin(a: Auth) {
  if (!a.tenantId || a.role !== 'ADMIN') throw new ForbiddenException();
  return a.tenantId;
}
async function audit(tx: Tx, a: Auth, action: string) {
  await tx.auditEvent.create({ data: { tenantId: admin(a), actorId: a.userId, action } });
}
async function guardian(tx: Tx, tenantId: string, code: string, mail: string) {
  const match = await tx.publicIdentity.findFirst({
    where: {
      tenantId,
      kind: 'PID',
      code,
      member: { role: 'PARENT', user: { email: mail, verified: true, pending: false } },
    },
    select: { memberId: true },
  });
  if (!match?.memberId)
    throw new BadRequestException('Check the verified parent ID and email for this academy.');
  return match.memberId;
}
async function preflight(tx: Tx, tenantId: string, x: Row) {
  if (!(await tx.batch.findFirst({ where: { tenantId, id: x.batchId } })))
    throw new BadRequestException('Invalid batch');
  if (
    await tx.user.count({
      where: { email: { in: x.guardianId ? [x.email] : [x.email, x.guardianEmail] } },
    })
  )
    throw new ConflictException(
      'Email already registered. Use a verified parent ID to link an existing guardian.',
    );
  if (x.guardianId) return guardian(tx, tenantId, x.guardianId, x.guardianEmail);
}
async function schedule(tx: Tx, tenantId: string, studentId: string, rows: z.infer<typeof fees>) {
  if (rows.length)
    await tx.installment.createMany({
      data: rows.map((r) => ({
        tenantId,
        studentId,
        due: r.due,
        paise: Math.round(Number(r.amount) * 100),
      })),
    });
}
async function admit(tx: Tx, a: Auth, x: Row) {
  const tenantId = admin(a);
  let parent = await preflight(tx, tenantId, x);
  async function create(name: string, email: string, mobile: string, role: 'STUDENT' | 'PARENT') {
    const user = await tx.user.create({
      data: { id: randomUUID(), name, email, mobile, pending: true, passwordHash: 'pending' },
    });
    return (await tx.membership.create({ data: { id: randomUUID(), tenantId, userId: user.id, role } }))
      .id;
  }
  const memberId = await create(x.name, x.email, x.mobile, 'STUDENT');
  const enrollment = await issueId(tx, tenantId, 'EID', memberId);
  const studentId = randomUUID(),
    batchId = x.batchId;
  await tx.student.create({
    data: {
      id: studentId,
      tenantId,
      memberId,
      batchId,
      enrollment,
      photo: x.photo ? await portrait(x.photo) : undefined,
      address: x.address,
      birthDate: x.birthDate,
    },
  });
  if (x.enquiryCode) {
    const changed = await tx.enquiry.updateMany({
      where: { tenantId, code: x.enquiryCode, studentId: null },
      data: { studentId, followUp: null },
    });
    if (!changed.count) throw new ConflictException('Enquiry unavailable or already admitted.');
    await audit(tx, a, 'ADMITTED_' + x.enquiryCode + '_' + enrollment);
  }
  let guardianId = x.guardianId;
  if (!parent) {
    parent = await create(x.guardianName!, x.guardianEmail, x.guardianMobile!, 'PARENT');
    guardianId = await issueId(tx, tenantId, 'PID', parent);
  }
  await tx.guardianLink.create({ data: { tenantId, memberId: parent, studentId } });
  await tx.enrollmentPeriod.create({ data: { tenantId, studentId, batchId, started: new Date() } });
  await schedule(tx, tenantId, studentId, x.fees || []);
  if (x.fees?.length) await audit(tx, a, 'FEE_SCHEDULE_' + enrollment);
  await audit(tx, a, 'STUDENT_REGISTERED');
  return { id: studentId, enrollment, guardianId };
}
async function transaction<T>(run: (tx: Tx) => Promise<T>) {
  try {
    return await db.$transaction(run, { timeout: 60000 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
      throw new ConflictException('Duplicate email, link or fee date. Check the existing record.');
    throw e;
  }
}
const identity = { name: true };
const batch = { id: true, name: true, program: true };
@Controller('students')
export class Admissions {
  @Post() async register(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    admin(a);
    const x = read(record, body);
    return transaction((tx) => admit(tx, a, x));
  }
  @Post('import') async bulk(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req),
      tenantId = admin(a);
    const { rows, commit } = read(
      z.strictObject({ rows: z.array(z.unknown()).min(1).max(500), commit: z.boolean() }),
      body,
    );
    const errors: string[] = [],
      invalid: number[] = [],
      valid: Row[] = [],
      seen = new Set<string>();
    for (const [i, row] of rows.entries()) {
      try {
        const x = read(record, row);
        if (x.photo) throw new BadRequestException('Upload portraits from the student profile.');
        if (x.enquiryCode) throw new BadRequestException('Convert enquiries individually.');
        for (const mail of x.guardianId ? [x.email] : [x.email, x.guardianEmail]) {
          if (seen.has(mail)) throw new BadRequestException('Repeated new account email');
          seen.add(mail);
        }
        await preflight(db, tenantId, x);
        valid.push(x);
      } catch (e) {
        if (!(e instanceof BadRequestException || e instanceof ConflictException)) throw e;
        invalid.push(i);
        errors.push('Row ' + (i + 2) + ' · ' + e.message);
      }
    }
    if (errors.length || !commit) return { errors, invalid };
    return transaction(async (tx) => {
      const created = [];
      for (const row of valid) created.push(await admit(tx, a, row));
      return { errors, created };
    });
  }
  @Get() async directory(@Req() req: Request, @Query() query: unknown) {
    const a = await auth(req),
      where = scope(a);
    const { q, page } = read(
      z.object({
        q: z.string().max(120).default(''),
        page: z.coerce.number().int().min(1).max(100000).default(1),
      }),
      query,
    );
    const term = { contains: q };
    return db.student.findMany({
      where: {
        ...where,
        OR: [
          { enrollment: term },
          { member: { user: { name: term } } },
          { member: { identities: { some: { code: term } } } },
          { batch: { name: term } },
        ],
      },
      select: {
        id: true,
        enrollment: true,
        batch: { select: batch },
        member: {
          select: {
            user: { select: identity },
            identities: { where: { kind: 'EID' }, select: { code: true } },
          },
        },
      },
      orderBy: { enrollment: 'asc' },
      take: 21,
      skip: (page - 1) * 20,
    });
  }
  @Post('card-colors') async colors(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req),
      tenantId = admin(a);
    const data = read(palette, body);
    return transaction(async (tx) => {
      const saved = await tx.tenant.update({ where: { id: tenantId }, data, select: paletteFields });
      await audit(
        tx,
        a,
        Object.values(data).some(Boolean) ? 'CARD_COLORS_UPDATED' : 'CARD_COLORS_RESET',
      );
      return saved;
    });
  }
  @Get(':id') async profile(@Req() req: Request, @Param('id') id: string) {
    const a = await auth(req),
      privateData = a.role !== 'FACULTY';
    const student = await db.student.findFirst({
      where: { ...scope(a), id },
      select: {
        statusVersion: a.role === 'ADMIN',
        id: true,
        enrollment: true,
        batch: { select: batch },
        birthDate: privateData,
        address: privateData,
        photo: privateData,
        member: {
          select: {
            user: {
              select: { name: true, email: privateData, mobile: privateData, pending: privateData },
            },
            identities: { where: { kind: 'EID' }, select: { code: true } },
          },
        },
        fees: privateData
          ? {
              where: { archiveKey: '' },
              select: {
                id: true,
                version: true,
                due: true,
                paise: true,
                payments: {
                  orderBy: { receiptNumber: 'desc' },
                  select: {
                    refundedPaise: true,
                    refunds: { select: { id:true,paise:true,status:true,reason:true,createdAt:true,completedAt:true } },
                    receiptNumber: true,
                    issuer: true,
                    studentCode: true,
                    studentName: true,
                    dueAtPayment: true,
                    scheduledPaise: true,
                    remainingPaise: true,
                    id: true,
                    paise: true,
                    channel: true,
                    createdAt: true,
                    reference: a.role === 'ADMIN',
                  },
                },
              },
              orderBy: { due: 'asc' },
            }
          : false,
        history: privateData
          ? {
              select: { started: true, ended: true, batch: { select: batch } },
              orderBy: { started: 'desc' },
            }
          : false,
        attendance: {
          select: { direction: true, occurredAt: true },
          take: 10,
          orderBy: { occurredAt: 'desc' },
        },
        results: {
          select: { exam: true, score: true, maximum: true },
          take: 10,
          orderBy: { publishedAt: 'desc' },
        },
      },
    });
    if (!student) throw new NotFoundException('Student unavailable');
    if (!privateData) return student;
    const guardians = await db.guardianLink.findMany({
      where: { tenantId: a.tenantId!, studentId: id },
      orderBy: { memberId: 'asc' },
      select: {
        member: {
          select: {
            user: { select: { name: true, verified: true, mobile: true } },
            identities: { where: { kind: 'PID' }, select: { code: true } },
          },
        },
      },
    });
    const contacts = guardians.map((g) => g.member.user);
    const contact =
      contacts.find((u) => u.mobile && u.verified) ?? contacts.find((u) => u.mobile) ?? contacts[0];
    const cardColors = await db.tenant.findUniqueOrThrow({
      where: { id: a.tenantId! },
      select: paletteFields,
    });
    return {
      ...student,
      cardColors,
      sandboxGateway: sandboxEnabled() && ['STUDENT','PARENT'].includes(a.role)
        ? (await db.integration.findUnique({
            where: { tenantId_provider: { tenantId: a.tenantId!, provider: 'Tuition sandbox' } },
            select: { label: true },
          }))?.label
        : undefined,
      cardGuardian: contact ? { name: contact.name, mobile: contact.mobile } : null,
      guardians: guardians.map(({ member }) => ({
        member: { ...member, user: { name: member.user.name, verified: member.user.verified } },
      })),
    };
  }
  @Post(':id/update') async update(
    @Req() req: Request,
    @Param('id') studentId: string,
    @Body() body: unknown,
  ) {
    const a = await auth(req),
      tenantId = admin(a);
    const x = read(
      z.union([
        z.strictObject({ address: z.string().trim().max(300), photo: photo.nullable().optional() }),
        existing,
        z.strictObject({ batchId: text }),
        z.strictObject({ fees: fees.refine((v) => v.length > 0) }),
      ]),
      body,
    );
    return transaction(async (tx) => {
      const s = await tx.student.findFirst({ where: { tenantId, id: studentId, deactivatedAt: null } });
      if (!s) throw new NotFoundException();
      if ('address' in x) {
        const cleaned = x.photo ? await portrait(x.photo) : x.photo;
        await tx.student.update({
          where: { tenantId_id: { tenantId, id: studentId } },
          data: { address: x.address || null, photo: cleaned },
        });
        await audit(tx, a, 'STUDENT_CARD_UPDATED_' + s.enrollment);
      } else if ('guardianId' in x) {
        const memberId = await guardian(tx, tenantId, x.guardianId, x.guardianEmail);
        await tx.guardianLink.create({ data: { tenantId, studentId, memberId } });
        await audit(tx, a, 'GUARDIAN_LINK_' + s.enrollment + '_' + x.guardianId);
      } else if ('batchId' in x) {
        const batchId = x.batchId,
          now = new Date();
        if (s.batchId === batchId || !(await tx.batch.findFirst({ where: { tenantId, id: batchId } })))
          throw new BadRequestException('Select another batch in this academy.');
        const changed = await tx.student.updateMany({
          where: { id: studentId, tenantId, batchId: s.batchId },
          data: { batchId },
        });
        if (!changed.count) throw new ConflictException('Batch changed. Reload the profile.');
        await tx.enrollmentPeriod.updateMany({
          where: { tenantId, studentId, ended: null },
          data: { ended: now },
        });
        await tx.enrollmentPeriod.create({ data: { tenantId, studentId, batchId, started: now } });
        await audit(tx, a, 'TRANSFER_' + s.enrollment);
      } else {
        await schedule(tx, tenantId, studentId, x.fees);
        await audit(tx, a, 'FEE_SCHEDULE_' + s.enrollment);
      }
      return { ok: true };
    });
  }
}

// Each faculty read checks current assignments. Existing batch-wide access remains explicit.
export function facultyBatches(tenantId: string, memberId: string): Prisma.BatchWhereInput {
  const today = new Date(new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10));
  const teacher = { tenantId, memberId };
  return {
    tenantId,
    OR: [
      { teachers: { some: teacher } },
      {
        curriculum: {
          some: {
            tenantId,
            year: { startsOn: { lte: today }, endsOn: { gte: today } },
            teaching: { some: teacher },
          },
        },
      },
    ],
  };
}
export function scope(a: Auth): Prisma.StudentWhereInput {
  if (!a.tenantId || !a.memberId) throw new ForbiddenException();
  const base = { tenantId: a.tenantId, deactivatedAt: null };
  if (a.role === 'ADMIN') return base;
  if (a.role === 'FACULTY') return { ...base, batch: facultyBatches(a.tenantId, a.memberId) };
  if (a.role === 'STUDENT') return { ...base, memberId: a.memberId };
  if (a.role === 'PARENT')
    return { ...base, guardians: { some: { tenantId: a.tenantId, memberId: a.memberId } } };
  throw new ForbiddenException();
}
