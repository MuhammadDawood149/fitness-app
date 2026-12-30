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
  UNDER_16: 'errors.under16',
  CUSTOM_TARGET_MUST_BE_REPLACED: 'errors.customMustBeReplaced',
  DATE_TOO_FAR: 'errors.dateTooFar',
  CHECK_IN_TOO_OLD: 'errors.checkInTooOld',
  FOOD_NOT_FOUND: 'errors.foodNotFound',
  ENTRY_NOT_FOUND: 'errors.entryNotFound',
  GYM_ANSWERS_MISSING: 'errors.gymAnswersMissing',
  EXERCISE_NOT_FOUND: 'errors.exerciseNotFound',
  TEMPLATE_NOT_FOUND: 'errors.templateNotFound',
  PLAN_NOT_FOUND: 'errors.planNotFound',
  WORKOUT_NOT_FOUND: 'errors.workoutNotFound',
  SUGGESTION_NOT_FOUND: 'errors.suggestionClosed',
  SUGGESTION_CLOSED: 'errors.suggestionClosed',
  CANNOT_UNDO: 'errors.cannotUndo',
};

export function apiErrorKey(error: unknown): TranslationKey {
  if (error instanceof ApiError) return keyByCode[error.code] ?? 'common.genericError';
  return 'common.genericError';
}

const REFUSALS = ['BELOW_MINIMUM', 'TOO_FAR_BELOW_TDEE', 'ABOVE_MAXIMUM'] as const;
type Refusal = (typeof REFUSALS)[number];

/**
 * A refused custom calorie target (FR-0.16): which message to show and the limit to put in it,
 * or null if the error is something else.
 */
export function customTargetRefusal(error: unknown): { code: Refusal; limitKcal: number } | null {
  if (
    error instanceof ApiError &&
    (REFUSALS as readonly string[]).includes(error.code) &&
    error.limitKcal !== undefined
  ) {
    return { code: error.code as Refusal, limitKcal: error.limitKcal };
  }
  return null;
}
