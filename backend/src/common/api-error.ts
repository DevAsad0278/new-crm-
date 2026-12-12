export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'ACCESS_DENIED'
  | 'MODULE_NOT_SUBSCRIBED'
  | 'MODULE_SUSPENDED'
  | 'TENANT_NOT_FOUND'
  | 'TENANT_SUSPENDED'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR';

/** Throw this from services/controllers; the global filter renders `{code,message,fieldErrors,correlationId}`. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
  static unauthenticated(msg = 'Your session has expired or you are not signed in.') {
    return new ApiError(401, 'UNAUTHENTICATED', msg);
  }
  static denied(msg = 'You do not have permission to perform this action.') {
    return new ApiError(403, 'ACCESS_DENIED', msg);
  }
  static notFound(msg = 'Record not found.') {
    return new ApiError(404, 'NOT_FOUND', msg);
  }
  static validation(msg: string, fieldErrors?: Record<string, string>) {
    return new ApiError(400, 'VALIDATION_ERROR', msg, fieldErrors);
  }
}
