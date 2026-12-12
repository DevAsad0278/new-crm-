import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ApiError, ApiErrorCode } from './api-error';

const CODE_BY_STATUS: Record<number, ApiErrorCode> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHENTICATED',
  403: 'ACCESS_DENIED',
  404: 'NOT_FOUND',
  429: 'RATE_LIMITED',
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    const correlationId = `corr_${randomBytes(4).toString('hex')}`;
    let status = 500;
    let code: ApiErrorCode = 'SERVER_ERROR';
    let message = 'An unexpected error occurred.';
    let fieldErrors: Record<string, string> | undefined;

    if (exception instanceof ApiError) {
      status = exception.status;
      code = exception.code;
      message = exception.message;
      fieldErrors = exception.fieldErrors;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = CODE_BY_STATUS[status] ?? 'SERVER_ERROR';
      const body = exception.getResponse() as any;
      message = typeof body === 'string' ? body : Array.isArray(body?.message) ? body.message[0] : body?.message ?? exception.message;
      fieldErrors = body?.fieldErrors;
    } else {
      this.logger.error(`${correlationId} ${(exception as Error)?.stack ?? exception}`);
    }
    res.status(status).json({ code, message, fieldErrors, correlationId });
  }
}
