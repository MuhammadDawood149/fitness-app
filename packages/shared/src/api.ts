// Shapes of API responses, shared by the app and the backend.
// This file must stay plain TypeScript: no Node-only or Deno-only imports (SRS section 7).
import { z } from 'zod';

/** GET /health always answers with exactly this. */
export const healthResponseSchema = z.object({ ok: z.literal(true) });
export type HealthResponse = z.infer<typeof healthResponseSchema>;

/**
 * Every error code the API can return. The app shows a translated message for each one.
 * - VALIDATION / INVALID_TODAY: 400, a field is missing or wrong (`field` names it).
 * - UNAUTHORIZED: 401, no valid sign-in token.
 * - UNDER_16, TERMS_NOT_ACCEPTED: 403, the user may not create a profile (FR-0.9, D-2).
 * - STEP_NOT_ALLOWED, ONBOARDING_ALREADY_COMPLETE, ONBOARDING_INCOMPLETE, PROFILE_EXISTS,
 *   CUSTOM_TARGET_MUST_BE_REPLACED: 409, the request doesn't fit the user's current state.
 * - BELOW_MINIMUM, TOO_FAR_BELOW_TDEE, ABOVE_MAXIMUM: 422, a custom target was refused
 *   (`limitKcal` is the number to show, FR-0.16).
 * - DATE_TOO_FAR: 422, a day after tomorrow can't be logged (FR-1.30).
 * - CHECK_IN_TOO_OLD: 422, a check-in of more than 7 days ago can't be changed (FR-3.12).
 * - FORBIDDEN: 403, only admins may do this (FR-1.6).
 * - SUGGESTION_CLOSED: 409, it was already answered or has expired (FR-5.8).
 * - CANNOT_UNDO: 409, too long ago or changed again since (FR-5.10).
 * - GYM_ANSWERS_MISSING: 409, a plan can't be suggested before the gym questions (FR-2.6).
 * - FOOD_NOT_FOUND, ENTRY_NOT_FOUND, EXERCISE_NOT_FOUND, TEMPLATE_NOT_FOUND, PLAN_NOT_FOUND,
 *   WORKOUT_NOT_FOUND, SUGGESTION_NOT_FOUND, NOT_FOUND: 404. INTERNAL: 500.
 */
export const apiErrorCodes = [
  'VALIDATION',
  'INVALID_TODAY',
  'UNAUTHORIZED',
  'UNDER_16',
  'TERMS_NOT_ACCEPTED',
  'STEP_NOT_ALLOWED',
  'ONBOARDING_ALREADY_COMPLETE',
  'ONBOARDING_INCOMPLETE',
  'PROFILE_EXISTS',
  'CUSTOM_TARGET_MUST_BE_REPLACED',
  'BELOW_MINIMUM',
  'TOO_FAR_BELOW_TDEE',
  'ABOVE_MAXIMUM',
  'DATE_TOO_FAR',
  'CHECK_IN_TOO_OLD',
  'FORBIDDEN',
  'FOOD_NOT_FOUND',
  'ENTRY_NOT_FOUND',
  'GYM_ANSWERS_MISSING',
  'EXERCISE_NOT_FOUND',
  'TEMPLATE_NOT_FOUND',
  'PLAN_NOT_FOUND',
  'WORKOUT_NOT_FOUND',
  'SUGGESTION_NOT_FOUND',
  'SUGGESTION_CLOSED',
  'CANNOT_UNDO',
  'NOT_FOUND',
  'INTERNAL',
] as const;
export type ApiErrorCode = (typeof apiErrorCodes)[number];

/**
 * Every error from the API uses this one shape (SRS section 6), e.g.
 * { "error": { "code": "UNDER_16", "message": "..." } }
 */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(apiErrorCodes),
    message: z.string(),
    /** For VALIDATION errors: the field that failed, e.g. "heightCm" (SRS section 6). */
    field: z.string().optional(),
    /** For a refused custom target: the limit to show the user (FR-0.16, T-8). */
    limitKcal: z.int().optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
