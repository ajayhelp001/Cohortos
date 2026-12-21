import 'dotenv/config';
import 'reflect-metadata';
import { ExamNoticesController } from './results/exam-notices.controller';
import { CameraController } from './results/camera.controller';
import { PapersController } from './results/papers.controller';
import { ResultsController } from './results/results.controller';
import { RefundController } from './tuition/refund.controller';
import { TuitionController } from './tuition/tuition.controller';
import { AttendanceController } from './attendance/attendance.controller';
import { StudentStatusController } from './student-status.controller';
import { AcademicsController } from './academics.controller';
import { SyllabusController } from './syllabus.controller';
import { TimetableController } from './timetable.controller';
import { FacultyController } from './faculty.controller';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, raw } from 'express';
import { CheckoutController } from './tuition/checkout.controller';
import type { Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import { approvedOrigin } from './security';
import { Admissions } from './admissions';
import { Intake } from './intake';
import { Access } from './access';
import { WorkspaceController } from './workspace.controller';
import { SettingsController } from './settings.controller';
import { ManagementController } from './management.controller';
const secret = process.env.JWT_SECRET || '';
const key = Buffer.from(process.env.INTEGRATION_KEY || '', 'hex');
if (
  secret.length < 32 ||
  secret === 'REPLACE_ME' ||
  key.length !== 32 ||
  !/^[0-9a-f]{64}$/i.test(process.env.INTEGRATION_KEY || '') ||
  secret === process.env.INTEGRATION_KEY
)
  throw new Error('Configure JWT_SECRET and a 32-byte hexadecimal INTEGRATION_KEY');
const secure = process.env.NODE_ENV === 'production';
const origin = approvedOrigin(process.env.APP_ORIGIN, secure);
@Module({
  controllers: [
    WorkspaceController,
    ResultsController,
    PapersController,
    ExamNoticesController,
    CameraController,
    SettingsController,
    TuitionController,
    RefundController,
    CheckoutController,
    ManagementController,
    AcademicsController,
    SyllabusController,
    FacultyController,
    TimetableController,
    AttendanceController,
    StudentStatusController,
    Access,
    Intake,
    Admissions,
  ],
})
class AppModule {}
async function main() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.use(cookieParser());
  const signedBody = raw({ type: 'application/json', limit: '64kb', inflate: false });
  const isWebhook = (req: Request) =>
    req.method === 'POST' && req.path === '/tuition/sandbox/webhook';
  app.use((req: Request, res: Response, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!isWebhook(req) && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin !== origin) {
      res.status(403).json({ message: 'Origin not allowed' });
      return;
    }
    next();
  });
  const importBody = json({ limit: '1mb' }),
    standardBody = json();
  app.use((req: Request, res: Response, next: () => void) =>
    (isWebhook(req) ? signedBody : req.path === '/students/import' ? importBody : standardBody)(req, res, next),
  );
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 4000), '127.0.0.1');
}
main().catch(() => {
  console.error('API startup failed. Check database connectivity and server configuration.');
  process.exitCode = 1;
});
