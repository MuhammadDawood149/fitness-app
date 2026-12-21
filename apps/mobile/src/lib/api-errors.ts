// Turns a backend error into a translation key the screen can show.
import type { TranslationKey } from '@/i18n';
import { ApiError } from './api';

const keyByCode: Partial<Record<ApiError['code'], TranslationKey>> = {
  NETWORK: 'common.networkError',
  INVALID_TODAY: 'errors.invalidToday',
  UNAUTHORIZED: 'errors.unauthorized',
  VALIDATION: 'errors.validation',
  TERMS_NOT_ACCEPTED: 'errors.termsNotAccepted',
  STEP_NOT_ALLOWED: 'errors.stepNotAllowed',
  ONBOARDING_INCOMPLETE: 'errors.stepNotAllowed',
};

export function apiErrorKey(error: unknown): TranslationKey {
  if (error instanceof ApiError) return keyByCode[error.code] ?? 'common.genericError';
  return 'common.genericError';
}
