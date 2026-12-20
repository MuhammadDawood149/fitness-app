// One way to fail: throw an ApiFailure anywhere in a route, and app.onError turns it into the
// shared error shape { "error": { "code", "message", ... } } (SRS section 6).
import type { ApiErrorCode } from '@easyfit/shared';

export type FailureStatus = 400 | 401 | 403 | 404 | 409 | 422 | 500;

export class ApiFailure extends Error {
  constructor(
    readonly status: FailureStatus,
    readonly code: ApiErrorCode,
    message: string,
    readonly extra: { field?: string; limitKcal?: number } = {},
  ) {
    super(message);
    this.name = 'ApiFailure';
  }
}
