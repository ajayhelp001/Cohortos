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
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { Auth, auth, db, mobile } from './access';
import { issueId } from './identities';
import { can, requireRight, requireBatchRight, allowedBatches } from './staff-permissions';
import { z } from 'zod';
import { validate as read } from './validation';

import sharp from 'sharp';
import { deliver } from './sms';
import { authDigest } from './security';
import { discountMobileHash, toPaise } from './admission-discounts';
import { allocateTemplate, type TemplateRow } from './installment-template';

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
    currentClass: z.string().trim().max(40).optional(),
    schoolName: z.string().trim().max(120).optional(),
    targetExam: z.string().trim().max(20).optional(),
    targetYear: z.coerce.number().int().min(2020).max(2100).optional(),
    guardianEmail: email,
    guardianName: text.optional(),
    guardianMobile: mobile.optional(),
    guardianId: text.toUpperCase().optional(),
    fees: fees.optional(),
    totalFee: charge.shape.amount.optional(),
    enquiryCode: text.optional(),
    rollNumber: z.string().regex(/^\d{6}$/, 'Use exactly six digits.').optional(),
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
const verifiedRecord = z.strictObject({
  photo: photo.optional(),
  name: text,
  mobile,
  batchId: text,
  birthDate: date.optional(),
  address: z.string().trim().max(300).optional(),
  currentClass: z.string().trim().max(40).optional(),
  schoolName: z.string().trim().max(120).optional(),
  targetExam: z.string().trim().max(20).optional(),
  targetYear: z.coerce.number().int().min(2020).max(2100).optional(),
  guardianName: text.optional(),
  guardianMobile: mobile,
  guardianId: text.toUpperCase().optional(),
  fees: fees.optional(),
  totalFee: charge.shape.amount.optional(),
  discountAmount: z.string().optional(),
  discountReason: z.string().trim().max(200).optional(),
  discountApprovalId: z.string().uuid().optional(),
  workDraftId: z.string().uuid().optional(),
  enquiryCode: text.optional(),
}).refine(x => !!x.guardianId !== !!x.guardianName, 'Choose an existing parent or enter a new parent name.')
  .refine(x => !x.totalFee || Math.round(Number(x.totalFee)*100) ===
    x.fees?.reduce((n,f)=>n+Math.round(Number(f.amount)*100),0), 'Installments must add up to the total fee.');
type VerifiedRow = z.infer<typeof verifiedRecord>;
type Tx = Prisma.TransactionClient;
async function withProgramInstallments(client: Tx | typeof db, tenantId: string, x: VerifiedRow): Promise<VerifiedRow> {
  if (x.fees?.length) return x;
  const batch = await client.batch.findFirst({ where: { id: x.batchId, tenantId }, select: { program: true } });
  if (!batch) throw new BadRequestException('Choose a batch from this academy.');
  const program = await client.program.findUnique({ where: { tenantId_name: { tenantId, name: batch.program } },
    select: { standardFeePaise: true, installmentTemplate: true, status: true } });
  if (program?.status === 'CLOSED') throw new ConflictException('This program is closed to new admissions.');
  const rows = program?.installmentTemplate;
  if (!program?.standardFeePaise || !Array.isArray(rows) || !rows.length) return x;
  const discountPaise = x.discountAmount ? toPaise(x.discountAmount) : 0;
  const netFeePaise = program.standardFeePaise - discountPaise;
  if (netFeePaise <= 0) throw new BadRequestException('Discount must be below the program fee.');
  const fees = allocateTemplate(netFeePaise, rows as TemplateRow[]);
  const totalFee = (netFeePaise / 100).toFixed(2);
  if (x.totalFee && toPaise(x.totalFee) !== netFeePaise)
    throw new BadRequestException('Installments must equal the program fee after discount.');
  return { ...x, totalFee, fees };
}
async function admissionFeeTerms(client: Tx | typeof db, tenantId: string, actor: Auth, x: VerifiedRow) {
  const batch = await client.batch.findFirst({ where: { id: x.batchId, tenantId }, select: { program: true } });
  if (!batch) throw new BadRequestException('Choose a batch from this academy.');
  await client.$queryRaw`SELECT id FROM Program WHERE tenantId=${tenantId} AND name=${batch.program} FOR UPDATE`;
  const program = await client.program.findUnique({ where: { tenantId_name: { tenantId, name: batch.program } }, select: { standardFeePaise: true, status: true } });
  if (program?.status === 'CLOSED') throw new ConflictException('This program is closed to new admissions.');
  const listFeePaise = program?.standardFeePaise ?? null;
  const discountPaise = x.discountAmount ? toPaise(x.discountAmount) : 0;
  if (discountPaise && actor.role === 'STAFF' && !await can(actor, 'fees.discount'))
    throw new ForbiddenException('Discount permission is required.');
  let discountReason = x.discountReason ?? null;
  let discountApproverId: string | null = discountPaise && actor.role === 'ADMIN' && !x.discountApprovalId ? actor.userId : null;
  if (discountPaise && (!listFeePaise || discountPaise >= listFeePaise)) throw new BadRequestException('Discount must be below the program fee.');
  if (!listFeePaise && (discountPaise || x.discountApprovalId)) throw new ConflictException('Set the program standard fee first.');
  if (discountPaise && !x.discountApprovalId && !x.discountReason && actor.role === 'ADMIN') throw new BadRequestException('Give a reason for the discount.');
  if (x.discountApprovalId && discountPaise) {
    if (!x.discountApprovalId) throw new ForbiddenException('Academy Admin approval is required for this discount.');
    const approval = await client.admissionDiscountRequest.findFirst({ where: {
      id: x.discountApprovalId, tenantId, ...(actor.role === 'STAFF' ? { requesterId: actor.userId } : {}), batchId: x.batchId,
      studentMobileHash: discountMobileHash(tenantId, x.mobile), status: 'APPROVED', consumedAt: null,
      expiresAt: { gt: new Date() }, listFeePaise: listFeePaise!, discountPaise,
    }, select: { reason: true, approverId: true } });
    if (!approval) throw new ForbiddenException('Approved discount unavailable for this student and batch.');
    discountReason = approval.reason;
    discountApproverId = approval.approverId;
  } else if (actor.role === 'STAFF' && discountPaise) {
    throw new ForbiddenException('Academy Admin approval is required for this discount.');
  } else if (x.discountApprovalId) throw new BadRequestException('Approval ID does not match a staff discount.');
  const netFeePaise = listFeePaise == null ? null : listFeePaise - discountPaise;
  if (netFeePaise != null && (!x.totalFee || toPaise(x.totalFee) !== netFeePaise))
    throw new BadRequestException('Installments must equal the program fee after discount.');
  return { listFeePaise, discountPaise: listFeePaise == null ? null : discountPaise,
    netFeePaise, discountReason: discountPaise ? discountReason : null, discountApproverId };
}
async function admissionDraftAccess(client: Tx | typeof db, tenantId: string, actor: Auth, x: VerifiedRow) {
  if (!x.workDraftId) return;
  const row = await client.admissionWorkDraft.findFirst({ where: { id: x.workDraftId, tenantId, status: 'ACTIVE', ...(actor.role === 'STAFF' ? { ownerId: actor.userId } : {}) },
    select: { id: true, discountRequestId: true } });
  if (!row) throw new ConflictException('Admission draft was cancelled or is unavailable.');
  if (x.discountApprovalId && row.discountRequestId !== x.discountApprovalId) throw new ConflictException('Discount approval is not linked to this admission.');
}
function admin(a: Auth) {
  if (!a.tenantId || a.role !== 'ADMIN') throw new ForbiddenException();
  return a.tenantId;
}
async function admissionActor(a: Auth) {
  return requireRight(a, 'admissions.create');
}
async function audit(tx: Tx, a: Auth, action: string, before?: Record<string, unknown>, after?: Record<string, unknown>) {
  await tx.auditEvent.create({ data: { tenantId: admin(a), actorId: a.userId, action,
    oldValue: before ? JSON.stringify(before) : null, newValue: after ? JSON.stringify(after) : null } });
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
async function verifiedPreflight(tx: Tx, tenantId: string, x: VerifiedRow) {
  if (!(await tx.batch.findFirst({ where: { tenantId, id: x.batchId } })))
    throw new BadRequestException('Invalid batch');
  if (x.guardianId) {
    const parent = await tx.publicIdentity.findFirst({ where: {
      tenantId, kind: 'PID', code: x.guardianId,
      member: { role: 'PARENT', user: { mobile: x.guardianMobile, verified: true, pending: false, mobileVerifiedAt: { not: null } } },
    }, select: { memberId: true } });
    if (!parent?.memberId) throw new BadRequestException('Check the verified parent ID and mobile for this academy.');
    return parent.memberId;
  }
  return null;
}
const registrationCode = () => String(randomInt(100000, 1000000));
const registrationHash = (id: string, who: string, code: string) => authDigest('admission-code', id, who, code);
const registrationMatch = (hash: string, id: string, who: string, code: string) =>
  timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(registrationHash(id, who, code), 'hex'));
async function reserveRegistrationSms(tenantId: string, phone: string) {
  const key = authDigest('admission-sms-hour', tenantId, phone);
  const now = new Date(), until = new Date(now.getTime()+3600000);
  await db.$transaction(async tx => {
    await tx.$executeRaw`INSERT INTO RateBucket (\`key\`,\`count\`,\`until\`) VALUES (${key},1,${until})
      ON DUPLICATE KEY UPDATE \`count\`=IF(\`until\`<=${now},1,\`count\`+1),\`until\`=IF(\`until\`<=${now},${until},\`until\`)`;
    const bucket = await tx.rateBucket.findUniqueOrThrow({ where: { key } });
    if (bucket.count > 5) throw new HttpException('Too many codes for this number. Try again in one hour.', 429);
  });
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
async function admit(tx: Tx, a: Auth, x: Row, fromImport = false) {
  const tenantId = admin(a);
  if (x.rollNumber && !fromImport) throw new BadRequestException('Roll numbers are allocated automatically.');
  let parent = await preflight(tx, tenantId, x);
  async function create(name: string, email: string, mobile: string, role: 'STUDENT' | 'PARENT') {
    const user = await tx.user.create({
      data: { id: randomUUID(), name, email, mobile, pending: true, passwordHash: 'pending' },
    });
    return (await tx.membership.create({ data: { id: randomUUID(), tenantId, userId: user.id, role } }))
      .id;
  }
  const memberId = await create(x.name, x.email, x.mobile, 'STUDENT');
  const enrollment = await issueId(tx, tenantId, 'EID', memberId, undefined, 1, x.rollNumber);
  const studentId = randomUUID(),
    batchId = x.batchId;
  const admissionBatch = await tx.batch.findUniqueOrThrow({ where: { tenantId_id: { tenantId, id: batchId } }, select: { program: true } });
  await tx.student.create({
    data: {
      id: studentId,
      tenantId,
      memberId,
      batchId,
      enrollment,
      admissionProgram: admissionBatch.program,
      photo: x.photo ? await portrait(x.photo) : undefined,
      address: x.address,
      birthDate: x.birthDate,
      currentClass: x.currentClass,
      schoolName: x.schoolName,
      targetExam: x.targetExam,
      targetYear: x.targetYear,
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
    guardianId = await issueId(tx, tenantId, 'PID', parent, enrollment);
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
    if (process.env.NODE_ENV === 'production')
      throw new ForbiddenException('Use verified mobile registration.');
    const x = read(record, body);
    return transaction((tx) => admit(tx, a, x));
  }
  @Post('import') async bulk(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req),
      tenantId = admin(a);
    if (process.env.NODE_ENV === 'production')
      throw new ForbiddenException('Verified import is not enabled.');
    const { rows, commit } = read(
      z.strictObject({ rows: z.array(z.unknown()).min(1).max(500), commit: z.boolean() }),
      body,
    );
    const errors: string[] = [],
      invalid: number[] = [],
      valid: Row[] = [],
      seen = new Set<string>(),
      seenRolls = new Set<string>();
    for (const [i, row] of rows.entries()) {
      try {
        const x = read(record, row);
        if (x.photo) throw new BadRequestException('Upload portraits from the student profile.');
        if (x.enquiryCode) throw new BadRequestException('Convert enquiries individually.');
        if (x.rollNumber) {
          if (x.rollNumber === '000000' || seenRolls.has(x.rollNumber))
            throw new BadRequestException('Roll number is invalid or repeated in this file.');
          seenRolls.add(x.rollNumber);
          if (await db.publicIdentity.count({ where: { tenantId, kind: 'EID', code: x.rollNumber } }))
            throw new ConflictException('Roll number already belongs to a student in this academy.');
        }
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
      for (const row of valid) created.push(await admit(tx, a, row, true));
      return { errors, created };
    });
  }
  @Post('verification/send') async sendRegistrationCodes(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req), tenantId = await admissionActor(actor);
    const x = await withProgramInstallments(db, tenantId, read(verifiedRecord, body));
    await requireBatchRight(actor, 'admissions.create', x.batchId);
    await verifiedPreflight(db, tenantId, x);
    await admissionDraftAccess(db, tenantId, actor, x);
    await admissionFeeTerms(db, tenantId, actor, x);
    const id = randomBytes(32).toString('hex');
    const studentCode = registrationCode(), parentCode = registrationCode();
    await reserveRegistrationSms(tenantId, x.mobile);
    await reserveRegistrationSms(tenantId, x.guardianMobile);
    const studentDelivery = await deliver(db, tenantId, actor.userId, 'student-registration', x.mobile, studentCode);
    const parentDelivery = await deliver(db, tenantId, actor.userId, 'parent-registration', x.guardianMobile, parentCode);
    const now = Date.now();
    await db.registrationDraft.create({ data: {
      id, tenantId, actorId: actor.userId, payload: JSON.stringify(x),
      studentPhone: x.mobile, parentPhone: x.guardianMobile,
      studentCodeHash: registrationHash(id,'student','mockCode' in studentDelivery ? (studentDelivery.mockCode ?? studentCode) : studentCode),
      parentCodeHash: registrationHash(id,'parent','mockCode' in parentDelivery ? (parentDelivery.mockCode ?? parentCode) : parentCode),
      triesLeft: 5, expiresAt: new Date(now+300000), resendAt: new Date(now+60000),
      studentResendAt: new Date(now+60000), parentResendAt: new Date(now+60000),
    } });
    return { id, expiresInSeconds: 300, resendInSeconds: 60,
      developmentCode: 'mockCode' in studentDelivery && 'mockCode' in parentDelivery ? '123456' : undefined };
  }
  @Post('verification/resend') async resendRegistrationCodes(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req), tenantId = await admissionActor(actor);
    const { id, recipient } = read(z.strictObject({ id: z.string().regex(/^[a-f0-9]{64}$/), recipient: z.enum(['student', 'parent']) }), body);
    const now = new Date();
    const resendField = recipient === 'student' ? 'studentResendAt' : 'parentResendAt';
    const draft = await db.registrationDraft.findFirst({ where: { id, tenantId, actorId: actor.userId, expiresAt: { gt: now }, [resendField]: { lte: now } } });
    if (!draft) throw new ConflictException('Codes are unavailable or the resend wait has not ended.');
    const { batchId } = read(z.object({ batchId: text }), JSON.parse(draft.payload));
    await requireBatchRight(actor, 'admissions.create', batchId);
    const reserved = await db.registrationDraft.updateMany({ where: { id, tenantId, actorId: actor.userId, [resendField]: { lte: now }, expiresAt: { gt: now } }, data: { [resendField]: new Date(now.getTime()+60000) } });
    if (!reserved.count) throw new ConflictException('Codes were already resent.');
    const code = registrationCode();
    const phone = recipient === 'student' ? draft.studentPhone : draft.parentPhone;
    await reserveRegistrationSms(tenantId, phone);
    const delivery = await deliver(db, tenantId, actor.userId, recipient + '-registration', phone, code);
    const codeField = recipient === 'student' ? 'studentCodeHash' : 'parentCodeHash';
    const updated = await db.registrationDraft.updateMany({ where: { id, tenantId, actorId: actor.userId, expiresAt: { gt: new Date() } }, data: {
      [codeField]: registrationHash(id, recipient, 'mockCode' in delivery ? (delivery.mockCode ?? code) : code),
      ...(recipient === 'student' ? { studentVerifiedAt: null } : { parentVerifiedAt: null }),
    } });
    if (!updated.count) throw new ConflictException('Registration codes expired. Start again.');
    return { ok: true, recipient, expiresInSeconds: Math.max(0, Math.ceil((draft.expiresAt.getTime() - Date.now()) / 1000)), resendInSeconds: 60,
      developmentCode: 'mockCode' in delivery ? '123456' : undefined };
  }
  @Post('verification/complete') async completeRegistration(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req), tenantId = await admissionActor(actor);
    const { id, studentCode, parentCode } = read(z.strictObject({
      id: z.string().regex(/^[a-f0-9]{64}$/),
      studentCode: z.string().regex(/^\d{6}$/).optional(), parentCode: z.string().regex(/^\d{6}$/).optional(),
    }), body);
    const attempted = await db.registrationDraft.updateMany({ where: {
      id, tenantId, actorId: actor.userId, expiresAt: { gt: new Date() }, triesLeft: { gt: 0 },
    }, data: { triesLeft: { decrement: 1 } } });
    if (!attempted.count) throw new UnauthorizedException('Codes expired or too many attempts. Start again.');
    const draft = await db.registrationDraft.findUniqueOrThrow({ where: { id } });
    const savedRecord = JSON.parse(draft.payload) as { batchId: string };
    await requireBatchRight(actor, 'admissions.create', savedRecord.batchId);
    const studentValid = !!draft.studentVerifiedAt || (!!studentCode && registrationMatch(draft.studentCodeHash,id,'student',studentCode));
    const parentValid = !!draft.parentVerifiedAt || (!!parentCode && registrationMatch(draft.parentCodeHash,id,'parent',parentCode));
    if (!studentValid || !parentValid) {
      await db.registrationDraft.updateMany({ where: { id, tenantId, actorId: actor.userId, expiresAt: { gt: new Date() }, studentCodeHash: draft.studentCodeHash, parentCodeHash: draft.parentCodeHash }, data: {
        ...(studentValid && !draft.studentVerifiedAt ? { studentVerifiedAt: new Date() } : {}),
        ...(parentValid && !draft.parentVerifiedAt ? { parentVerifiedAt: new Date() } : {}),
      } });
      throw new UnauthorizedException(JSON.stringify({
        message: !studentValid && !parentValid ? 'Both OTPs are incorrect. Check the codes and try again.' : !studentValid ? 'Student OTP is incorrect. Parent OTP is valid.' : 'Parent OTP is incorrect. Student OTP is valid.',
        studentVerified: studentValid || !!draft.studentVerifiedAt,
        parentVerified: parentValid || !!draft.parentVerifiedAt,
      }));
    }
    return transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM RegistrationDraft WHERE id=${id} FOR UPDATE`;
      const current = await tx.registrationDraft.findFirst({ where: { id, tenantId, actorId: actor.userId, expiresAt: { gt: new Date() } } });
      if (!current || current.studentCodeHash !== draft.studentCodeHash || current.parentCodeHash !== draft.parentCodeHash || (!!current.studentVerifiedAt && !studentValid) || (!!current.parentVerifiedAt && !parentValid))
        throw new ConflictException('Codes changed. Start again.');
      const x = read(verifiedRecord, JSON.parse(current.payload));
      await admissionDraftAccess(tx, tenantId, actor, x);
      let parent = await verifiedPreflight(tx, tenantId, x);
      const feeTerms = await admissionFeeTerms(tx, tenantId, actor, x);
      const verifiedAt = new Date();
      const user = await tx.user.create({ data: {
        id: randomUUID(), name: x.name, mobile: x.mobile, verified: true, mobileVerifiedAt: verifiedAt,
        pending: false, passwordHash: 'awaiting-setup',
      } });
      const studentMember = await tx.membership.create({ data: { id: randomUUID(), tenantId, userId: user.id, role: 'STUDENT' } });
      const enrollment = await issueId(tx, tenantId, 'EID', studentMember.id);
      const admissionProgram = (await tx.batch.findUniqueOrThrow({ where: { tenantId_id: { tenantId, id: x.batchId } }, select: { program: true } })).program;
      const directDiscountProgram = actor.role === 'ADMIN' && feeTerms.discountPaise && !x.discountApprovalId ? admissionProgram : null;
      const student = await tx.student.create({ data: {
        id: randomUUID(), tenantId, memberId: studentMember.id, batchId: x.batchId, enrollment, admissionProgram,
        photo: x.photo ? await portrait(x.photo) : undefined, address: x.address, birthDate: x.birthDate,
        currentClass: x.currentClass, schoolName: x.schoolName, targetExam: x.targetExam, targetYear: x.targetYear,
        ...feeTerms,
        ...(directDiscountProgram ? {
          directDiscountProgram,
          directDiscountActorId: actor.userId, directDiscountAt: verifiedAt,
        } : {}),
      } });
      if (x.discountApprovalId) {
        const used = await tx.admissionDiscountRequest.updateMany({ where: { id: x.discountApprovalId, tenantId,
          ...(actor.role === 'STAFF' ? { requesterId: actor.userId } : {}), status: 'APPROVED', consumedAt: null, expiresAt: { gt: new Date() } },
          data: { status: 'CONSUMED', consumedAt: new Date(), studentId: student.id } });
        if (!used.count) throw new ConflictException('Discount approval has already been used.');
      }
      let guardianId = x.guardianId;
      if (!parent) {
        const guardianUser = await tx.user.create({ data: {
          id: randomUUID(), name: x.guardianName!, mobile: x.guardianMobile, verified: true,
          mobileVerifiedAt: verifiedAt, pending: false, passwordHash: 'awaiting-setup',
        } });
        const guardianMember = await tx.membership.create({ data: { id: randomUUID(), tenantId, userId: guardianUser.id, role: 'PARENT' } });
        parent = guardianMember.id;
        guardianId = await issueId(tx, tenantId, 'PID', parent, enrollment);
      }
      await tx.guardianLink.create({ data: { tenantId, memberId: parent, studentId: student.id } });
      await tx.enrollmentPeriod.create({ data: { tenantId, studentId: student.id, batchId: x.batchId, started: verifiedAt } });
      await schedule(tx, tenantId, student.id, x.fees || []);
      if (x.enquiryCode) {
        const changed = await tx.enquiry.updateMany({ where: { tenantId, code: x.enquiryCode, studentId: null }, data: { studentId: student.id, followUp: null } });
        if (!changed.count) throw new ConflictException('Enquiry unavailable or already admitted.');
      }
      await tx.registrationDraft.delete({ where: { id } });
      if (x.workDraftId) {
        if (!x.discountApprovalId) {
          const pendingApproval = await tx.admissionWorkDraft.findUnique({ where: { id: x.workDraftId }, select: { discountRequestId: true } });
          if (pendingApproval?.discountRequestId) await tx.admissionDiscountRequest.updateMany({ where: { id: pendingApproval.discountRequestId, tenantId, status: { in: ['PENDING','APPROVED'] } }, data: { status: 'CANCELLED' } });
        }
        const completed = await tx.admissionWorkDraft.updateMany({ where: { id: x.workDraftId, tenantId, status: 'ACTIVE' }, data: { status: 'COMPLETED', completedStudentId: student.id, payload: '' } });
        if (!completed.count) throw new ConflictException('Admission draft changed. Please retry.');
      }
      await tx.auditEvent.create({ data: { tenantId, actorId: actor.userId, action: 'VERIFIED_STUDENT_REGISTERED_' + enrollment } });
      if (feeTerms.discountPaise) await tx.auditEvent.create({ data: { tenantId, actorId: actor.userId, action: 'ADMISSION_DISCOUNT_APPLIED_' + enrollment } });
      return { id: student.id, enrollment, guardianId };
    });
  }
  @Get('next-roll') async nextRoll(@Req() req: Request) {
    const tenantId = await admissionActor(await auth(req));
    const counter = await db.identityCounter.findUnique({ where: { tenantId_kind: { tenantId, kind: 'EID' } } });
    const next = (counter?.lastNumber ?? 0) + 1;
    if (next > 999999) throw new ConflictException('Student roll number capacity reached.');
    return { rollNumber: String(next).padStart(6, '0') };
  }
  @Get('admission-programs') async admissionPrograms(@Req() req: Request) {
    const actor = await auth(req), tenantId = await admissionActor(actor);
    const allowed = await allowedBatches(actor, 'admissions.create');
    const [batches, programs] = await Promise.all([
      db.batch.findMany({ where: { tenantId, ...(allowed === undefined ? {} : { id: { in: allowed } }) }, select: { id: true, program: true }, take: 500 }),
      db.program.findMany({ where: { tenantId }, select: { name: true, standardFeePaise: true, registrationFeePaise: true, installmentTemplate: true, status: true }, take: 200 }),
    ]);
    const prices = new Map(programs.map(p => [p.name, p]));
    return batches.map(b => ({ batchId: b.id, program: b.program, standardFeePaise: prices.get(b.program)?.standardFeePaise ?? null, registrationFeePaise: prices.get(b.program)?.registrationFeePaise ?? null,
      installmentTemplate: prices.get(b.program)?.installmentTemplate ?? null, status: prices.get(b.program)?.status ?? 'OPEN' }));
  }
  @Get('my-admissions') async myAdmissions(@Req() req: Request, @Query() query: unknown) {
    const a = await auth(req);
    await admissionActor(a);
    const allowed = await allowedBatches(a, 'admissions.create');
    const { page } = read(z.object({ page: z.coerce.number().int().min(1).max(100000).default(1) }), query);
    const rows = await db.admissionWorkDraft.findMany({
      where: { tenantId: a.tenantId!, status: 'COMPLETED', completedStudentId: { not: null }, ...(allowed === undefined ? {} : { batchId: { in: allowed } }), ...(a.role === 'STAFF' ? { ownerId: a.userId } : {}) },
      select: { id: true, ownerId: true, completedStudentId: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' }, take: 21, skip: (page - 1) * 20,
    });
    const [students, owners] = await Promise.all([
      db.student.findMany({ where: { tenantId: a.tenantId!, id: { in: rows.flatMap(row => row.completedStudentId ? [row.completedStudentId] : []) }, deactivatedAt: null }, select: { id: true, enrollment: true, member: { select: { user: { select: { name: true } } } }, batch: { select: { name: true } } } }),
      db.user.findMany({ where: { id: { in: rows.map(row => row.ownerId) } }, select: { id: true, name: true } }),
    ]);
    const byStudent = new Map(students.map(row => [row.id, row]));
    const byOwner = new Map(owners.map(row => [row.id, row.name]));
    return rows.flatMap(row => { const student = row.completedStudentId ? byStudent.get(row.completedStudentId) : null;
      return student ? [{ id: student.id, enrollment: student.enrollment, name: student.member.user.name, batchName: student.batch.name, admittedAt: row.updatedAt, admittedBy: byOwner.get(row.ownerId) ?? 'Staff member', mine: row.ownerId === a.userId }] : []; });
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
    const students = await db.student.findMany({
      where: {
        ...where,
        OR: [
          { enrollment: term },
          { member: { user: { name: term } } },
          { member: { user: { mobile: term } } },
          { member: { identities: { some: { code: term } } } },
          { guardians: { some: { member: { identities: { some: { code: term } } } } } },
          { guardians: { some: { member: { user: { mobile: term } } } } },
          { batch: { name: term } },
        ],
      },
      select: {
        id: true,
        enrollment: true,
        history: { where: { ended: null }, orderBy: { started: 'asc' }, take: 1, select: { started: true } },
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
    const fees = students.length ? await db.installment.groupBy({
      by: ['studentId'],
      where: { tenantId: a.tenantId!, studentId: { in: students.map(student => student.id) }, archiveKey: '' },
      _sum: { paise: true },
    }) : [];
    const totalByStudent = new Map(fees.map(row => [row.studentId, row._sum.paise ?? 0]));
    return students.map(student => ({
      ...student,
      admittedAt: student.history[0]?.started ?? null,
      totalFeePaise: totalByStudent.get(student.id) ?? 0,
      history: undefined,
    }));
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
        admissionProgram: privateData,
        listFeePaise: privateData,
        discountPaise: privateData,
        netFeePaise: privateData,
        discountReason: privateData,
        batch: { select: batch },
        birthDate: privateData,
        address: privateData,
        currentClass: privateData,
        schoolName: privateData,
        targetExam: privateData,
        targetYear: privateData,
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
                    programName: true,
                    programFeePaise: true,
                    discountPaise: true,
                    netFeePaise: true,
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
    const attribution = a.role === 'ADMIN' ? await db.admissionWorkDraft.findFirst({ where: { tenantId: a.tenantId!, completedStudentId: id, status: 'COMPLETED' }, select: { ownerId: true, updatedAt: true } }) : null;
    const admittedBy = attribution ? await db.user.findUnique({ where: { id: attribution.ownerId }, select: { name: true } }) : null;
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
      admittedBy: admittedBy?.name ?? null,
      admittedAt: attribution?.updatedAt ?? null,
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
        z.strictObject({ guardianName: text, guardianMobile: mobile }),
        z.strictObject({ guardianId: text.toUpperCase(), guardianMobile: mobile }),
        z.strictObject({ batchId: text }),
        z.strictObject({ fees: fees.refine((v) => v.length > 0) }),
      ]),
      body,
    );
    return transaction(async (tx) => {
      if ('guardianName' in x || 'guardianId' in x) {
        await tx.$queryRaw`SELECT id FROM Student WHERE tenantId=${tenantId} AND id=${studentId} FOR UPDATE`;
      }
      const s = await tx.student.findFirst({ where: { tenantId, id: studentId, deactivatedAt: null } });
      if (!s) throw new NotFoundException();
      if ('address' in x) {
        const cleaned = x.photo ? await portrait(x.photo) : x.photo;
        await tx.student.update({
          where: { tenantId_id: { tenantId, id: studentId } },
          data: { address: x.address || null, photo: cleaned },
        });
        await audit(tx, a, 'STUDENT_CARD_UPDATED_' + s.enrollment,
          { address: s.address, photoPresent: !!s.photo },
          { address: x.address || null, photoPresent: x.photo === undefined ? !!s.photo : !!cleaned });
      } else if ('guardianName' in x) {
        const linked = await tx.guardianLink.findMany({
          where: { tenantId, studentId }, take: 2,
          select: { member: { select: { user: { select: { mobile: true } } } } },
        });
        if (linked.length !== 1) throw new ConflictException('Refresh the profile and check the linked guardians.');
        if (linked[0].member.user.mobile === x.guardianMobile)
          throw new BadRequestException('This mobile is already linked to this student.');
        const user = await tx.user.create({ data: {
          id: randomUUID(), name: x.guardianName, mobile: x.guardianMobile, pending: true, passwordHash: 'pending',
        } });
        const memberId = randomUUID();
        await tx.membership.create({ data: { id: memberId, tenantId, userId: user.id, role: 'PARENT' } });
        const guardianId = await issueId(tx, tenantId, 'PID', memberId, s.enrollment, 2);
        await tx.guardianLink.create({ data: { tenantId, studentId, memberId } });
        await audit(tx, a, 'GUARDIAN_CREATED_' + s.enrollment + '_' + guardianId);
        return { ok: true, guardianId };
      } else if ('guardianId' in x) {
        const memberId = 'guardianEmail' in x
          ? await guardian(tx, tenantId, x.guardianId, x.guardianEmail)
          : (await tx.publicIdentity.findFirst({
              where: { tenantId, kind: 'PID', code: x.guardianId, member: {
                role: 'PARENT', disabledAt: null, user: { mobile: x.guardianMobile, verified: true, pending: false, mobileVerifiedAt: { not: null } },
              } }, select: { memberId: true },
            }))?.memberId;
        if (!memberId) throw new BadRequestException('Check the verified parent ID and mobile for this academy.');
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
        await audit(tx, a, 'TRANSFER_' + s.enrollment, { batchId: s.batchId }, { batchId });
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
