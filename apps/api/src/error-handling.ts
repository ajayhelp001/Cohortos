import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';
import type { Request, Response, NextFunction } from 'express';

const internalMessage = 'The server could not complete your request. Please try again.';
const serviceMessages = {
  smsConfiguration: 'Check SMS configuration.',
  smsNotConfigured: 'Live SMS is not configured.',
  verifiedMobileRequired: 'A verified mobile is required. Contact your administrator.',
  smsUnconfirmed: 'SMS request unconfirmed. Check the provider dashboard before retrying.',
  testCredentials: 'Check the institute test credentials.',
  sandboxUnavailable: 'Sandbox order unavailable. Check test keys and try again later.',
} as const;

// Only explicitly vetted, fixed service messages may be returned for a 5xx.
export class PublicServiceError extends HttpException {
  constructor(public readonly reason: keyof typeof serviceMessages) {
    super(serviceMessages[reason], reason === 'smsUnconfirmed' ? 502 : 503);
  }
}

export function errorCategory(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && /^P\d{4}$/.test(error.code)) {
    if (error.code === 'P2028') {
      const message = error.message.toLowerCase();
      if (message.includes('unable to start a transaction')) return 'P2028_ACQUIRE_TIMEOUT';
      if (message.includes('expired transaction') || message.includes('already closed')) return 'P2028_EXPIRED_TRANSACTION';
    }
    return error.code;
  }
  if (error instanceof Prisma.PrismaClientInitializationError) return 'database_initialization';
  if (error instanceof Prisma.PrismaClientValidationError) return 'database_validation';
  if (error instanceof Prisma.PrismaClientUnknownRequestError) return 'database_unknown';
  if (error instanceof PublicServiceError) return error.reason;
  if (error instanceof SyntaxError) return 'syntax_error';
  return 'internal_error';
}

export function logBackgroundError(event: 'auth_cleanup_failed' | 'exam_deadline_failed', error: unknown) {
  console.error(JSON.stringify({ event, category: errorCategory(error) }));
}

function requestId(res: Response) {
  if (typeof res.locals.requestId !== 'string') res.locals.requestId = randomUUID();
  return res.locals.requestId as string;
}

export function identifyRequest(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Request-ID', requestId(res));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
}

function registeredRoute(req: Request) {
  const path: unknown = req.route?.path;
  return typeof path === 'string' && /^\/[A-Za-z0-9_/:.-]{0,180}$/.test(path) ? path : undefined;
}

export function sendError(req: Request, res: Response, exception: unknown, trustedMiddleware = false) {
  if (res.headersSent) { res.end(); return; }
  const id = requestId(res);
  res.setHeader('X-Request-ID', id);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const route = registeredRoute(req);
  const proposed = exception instanceof HttpException ? exception.getStatus() : 500;
  const status = Number.isInteger(proposed) && proposed >= 400 && proposed <= 599 ? proposed : 500;
  let message = status >= 500 ? internalMessage : STATUS_CODES[status] || 'Request failed.';
  if (exception instanceof PublicServiceError) {
    message = serviceMessages[exception.reason];
  } else if (exception instanceof HttpException && status < 500 && (route || trustedMiddleware)) {
    const response = exception.getResponse();
    let decoded: unknown = response;
    if (typeof response === 'string' && response.startsWith('{')) {
      try { decoded = JSON.parse(response); } catch { /* keep normal string detail */ }
    }
    const detail = typeof decoded === 'string' ? decoded : (decoded as { message?: unknown }).message;
    if (typeof decoded === 'object' && decoded !== null && 'studentVerified' in decoded && 'parentVerified' in decoded) {
      res.status(status).json({ statusCode: status, message: detail, studentVerified: (decoded as { studentVerified: boolean }).studentVerified, parentVerified: (decoded as { parentVerified: boolean }).parentVerified, requestId: id });
      return;
    }
    // Controller messages are authored validation/domain messages. Never serialize the entire response or cause.
    if (typeof detail === 'string' && detail.length <= 2000) message = detail;
  }
  if (status >= 500) {
    const method = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'].includes(req.method) ? req.method : 'OTHER';
    console.error(JSON.stringify({ event: 'request_failed', requestId: id, method, route: route || 'unmatched', status, category: errorCategory(exception) }));
  }
  res.status(status).json({ statusCode: status, message, requestId: id });
}

export function bodyParserError(error: unknown) {
  const type = (error as { type?: unknown } | null)?.type;
  switch (type) {
    case 'entity.too.large': return new HttpException('Request body is too large.', 413);
    case 'encoding.unsupported':
    case 'charset.unsupported': return new HttpException('Unsupported request encoding.', 415);
    case 'entity.parse.failed':
    case 'request.aborted':
    case 'request.size.invalid': return new HttpException('Invalid request body.', 400);
    default: return new HttpException(internalMessage, 500);
  }
}

@Catch()
export class SafeExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    sendError(http.getRequest<Request>(), http.getResponse<Response>(), exception);
  }
}
