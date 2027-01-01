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
import { HttpException, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, raw } from 'express';
import { CheckoutController } from './tuition/checkout.controller';
import type { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import { approvedOrigin } from './security';
import { Admissions } from './admissions';
import { AdmissionDiscounts } from './admission-discounts';
import { AdmissionWorkDrafts } from './admission-work-drafts';
import { Intake } from './intake';
import { StaffRoles } from './staff-roles';
import { Access, db } from './access';
import { cleanupAuth } from './auth-challenges';
import { drainMailOutbox } from './mail-outbox';
import { MailController } from './mail-controller';
import { BrevoWebhookController } from './brevo-webhook.controller';
import { WorkspaceController } from './workspace.controller';
import { SettingsController } from './settings.controller';
import { ManagementController } from './management.controller';
import { KycController } from './kyc.controller';
import { CompanyAuditController } from './company-audit.controller';
import { PartnersController } from './partners.controller';
import { PlanCatalogueController } from './plan-catalogue.controller';
import { PricingQuoteController } from './pricing-quote';
import { PricingCorrectionController } from './pricing-correction';
import { PublicPlansController } from './public-plans.controller';
import { SalesLeadsController } from './sales-leads.controller';
import { Offers } from './offers';
import { BillingPeriodController } from './billing-period';
import { CompanyInvoiceDraftController } from './company-invoice-drafts';
import { CompanyBillingProfileController } from './company-billing-profile';
import { runAuditIntegrity } from './audit-integrity';
import { assertProductionSafety, ProductionGuardError } from './production-guard';
import { assertRuntimeDatabase } from './database-guard';
import { bodyParserError, errorCategory, identifyRequest, logBackgroundError, SafeExceptionFilter, sendError } from './error-handling';
@Injectable()
class AuthCleanup implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  async onModuleInit() {
    await cleanupAuth(db);
    this.timer = setInterval(() => {
      if (!this.running) this.running = cleanupAuth(db)
        .catch(error => logBackgroundError('auth_cleanup_failed', error))
        .finally(() => { this.running = undefined; });
    }, 60000);
    this.timer.unref();
  }
  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }
}
@Injectable()
class MailDelivery implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  onModuleInit() {
    this.timer = setInterval(() => {
      if (!this.running) this.running = drainMailOutbox(db)
        .catch(error => console.error(JSON.stringify({ event: 'mail_delivery_failed', category: errorCategory(error) })))
        .then(() => { this.running = undefined; });
    }, 30000);
    this.timer.unref();
  }
  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }
}
@Module({
  providers: [AuthCleanup, MailDelivery],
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
    KycController,
    CompanyAuditController,
    PartnersController,
    PlanCatalogueController,
    PricingQuoteController,
    PricingCorrectionController,
    PublicPlansController,
    SalesLeadsController,
    Offers,
    BillingPeriodController,
    CompanyInvoiceDraftController,
    CompanyBillingProfileController,
    AcademicsController,
    SyllabusController,
    FacultyController,
    TimetableController,
    AttendanceController,
    StudentStatusController,
    Access,
    MailController,
    BrevoWebhookController,
    Intake,
    StaffRoles,
    Admissions,
    AdmissionDiscounts,
    AdmissionWorkDrafts,
  ],
})
class AppModule {}
async function main() {
  const secret = process.env.JWT_SECRET || '';
  const key = Buffer.from(process.env.INTEGRATION_KEY || '', 'hex');
  if (secret.length < 32 || secret === 'REPLACE_ME' || key.length !== 32 ||
      !/^[0-9a-f]{64}$/i.test(process.env.INTEGRATION_KEY || '') || secret === process.env.INTEGRATION_KEY) {
    throw new ProductionGuardError('API startup blocked: configure JWT_SECRET and a distinct 32-byte hexadecimal INTEGRATION_KEY.');
  }
  let origin: string;
  try {
    origin = approvedOrigin(process.env.APP_ORIGIN, process.env.NODE_ENV === 'production');
  } catch {
    throw new ProductionGuardError('API startup blocked: configure the exact APP_ORIGIN; production requires HTTPS.');
  }
  await assertRuntimeDatabase(db);
  await assertProductionSafety(db);
  // Framework exception logging can print raw Prisma errors and request data.
  // The shared filter and fixed startup/job events provide the runtime diagnostics.
  const app = await NestFactory.create(AppModule, { bodyParser: false, logger: false, abortOnError: false });
  app.useGlobalFilters(new SafeExceptionFilter());
  const express = app.getHttpAdapter().getInstance();
  express.disable('x-powered-by');
  // The API is loopback-only and Next supplies the client socket address.
  express.set('trust proxy', (address: string, hop: number) =>
    hop === 0 && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address),
  );
  app.use(identifyRequest);
  app.use(cookieParser());
  const signedBody = raw({ type: 'application/json', limit: '64kb', inflate: false });
  const isSignedWebhook = (req: Request) => req.method === 'POST' && req.path === '/tuition/sandbox/webhook';
  const isBrevoWebhook = (req: Request) => req.method === 'POST' && req.path === '/mail/webhook/brevo';
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!isSignedWebhook(req) && !isBrevoWebhook(req) && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin !== origin) {
      sendError(req, res, new HttpException('Origin not allowed', 403), true);
      return;
    }
    next();
  });
  const importBody = json({ limit: '1mb' }), kycBody = json({ limit: '7mb' }),
    standardBody = json(), brevoBody = json({ limit: '64kb' });
  app.use((req: Request, res: Response, next: NextFunction) =>
    (isSignedWebhook(req) ? signedBody : isBrevoWebhook(req) ? brevoBody : req.path === '/students/import' ? importBody : /^\/kyc\/[^/]+\/documents$/.test(req.path) ? kycBody : standardBody)(req, res, error => {
      if (error) sendError(req, res, bodyParserError(error), true);
      else next();
    }),
  );
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 4000), '127.0.0.1');
  const checkAudit = () => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
    if (hour >= 2) void runAuditIntegrity(db, true).then(result => {
      if (result?.status === 'FAILED') console.error(JSON.stringify({ event: 'audit_integrity_failed' }));
    }).catch(() => console.error(JSON.stringify({ event: 'audit_integrity_job_failed' })));
  };
  checkAudit();
  setInterval(checkAudit, 60 * 60 * 1000).unref();
  console.log(JSON.stringify({ event: 'api_started' }));
}
main().catch(async (error: unknown) => {
  console.error(error instanceof ProductionGuardError
    ? error.message
    : JSON.stringify({ event: 'api_startup_failed', category: errorCategory(error) }));
  await db.$disconnect().catch(() => {});
  process.exitCode = 1;
});
