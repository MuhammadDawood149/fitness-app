// What the API routes send back (SRS section 6). The app can parse responses with these schemas.
import { z } from 'zod';
import {
  activityLevelSchema,
  equipmentSchema,
  experienceSchema,
  goalSchema,
  languageSchema,
  paceSchema,
  planChoiceSchema,
  sexSchema,
  unitSystemSchema,
  weightDisplaySchema,
} from './enums.ts';

/**
 * Which safety limit decided a calculated calorie number, so the app can say so in plain words:
 * - LOSS_CAP: the loss was limited to 25% below TDEE.
 * - MINIMUM: raised to the minimum for this body type (T-7).
 * - TDEE_CAP: a loss target was capped at TDEE, because the minimum was above it (D-6).
 * - NO_SAFE_LOSS: TDEE is under 1,200, so the target is 1,200; suggest talking to a doctor (D-6).
 * - MAXIMUM: lowered to 5,000 kcal (D-32).
 */
export const limitAppliedSchema = z.enum([
  'LOSS_CAP',
  'MINIMUM',
  'TDEE_CAP',
  'NO_SAFE_LOSS',
  'MAXIMUM',
]);
export type LimitApplied = z.infer<typeof limitAppliedSchema>;

export const profileSchema = z.object({
  displayName: z.string(),
  sex: sexSchema,
  dateOfBirth: z.string(),
  unitSystem: unitSystemSchema.nullable(),
  heightCm: z.number().nullable(),
  activityLevel: activityLevelSchema.nullable(),
  goal: goalSchema.nullable(),
  pace: paceSchema.nullable(),
  targetWeightKg: z.number().nullable(),
  onboardingStep: z.int(),
  onboardingCompletedAt: z.string().nullable(),
  termsAcceptedAt: z.string(),
  disclaimerAcceptedAt: z.string().nullable(),
  /** A default, for copies the app saved before this field existed. */
  weightDisplay: weightDisplaySchema.default('number'),
  /** Empty until the app has saved it once. */
  language: languageSchema.nullable().default(null),
});
export type Profile = z.infer<typeof profileSchema>;

export const weightEntrySchema = z.object({ entryDate: z.string(), weightKg: z.number() });
export type WeightEntry = z.infer<typeof weightEntrySchema>;

export const gymSchema = z.object({
  trains: z.boolean(),
  daysPerWeek: z.int().nullable(),
  experience: experienceSchema.nullable(),
  equipment: equipmentSchema.nullable(),
  planChoice: planChoiceSchema.nullable(),
  limitsNote: z.string().nullable(),
});
export type Gym = z.infer<typeof gymSchema>;

/** A saved daily target. `limitApplied` is only set for calculated targets. */
export const targetSchema = z.object({
  validFrom: z.string(),
  kcal: z.int(),
  proteinG: z.int(),
  carbsG: z.int(),
  fatG: z.int(),
  isCustom: z.boolean(),
  limitApplied: limitAppliedSchema.nullable(),
  /** "Prefer not to say": the targets may be slightly less precise (section 4). */
  lessPrecise: z.boolean(),
});
export type Target = z.infer<typeof targetSchema>;

/** GET /me */
export const meResponseSchema = z.object({
  profile: profileSchema.nullable(),
  currentWeight: weightEntrySchema.nullable(),
  gym: gymSchema.nullable(),
  target: targetSchema.nullable(),
  onboarding: z.object({ step: z.int(), completed: z.boolean() }),
});
export type MeResponse = z.infer<typeof meResponseSchema>;

/** PATCH /onboarding/step: the step to show next (FR-0.7). */
export const onboardingStepResponseSchema = z.object({ onboardingStep: z.int() });

/** POST /targets/preview: calculated, not saved (FR-0.15). */
export const targetsPreviewResponseSchema = z.object({
  kcal: z.int(),
  proteinG: z.int(),
  carbsG: z.int(),
  fatG: z.int(),
  /** Rounded to whole kcal, for messages like "your daily energy use is about 1,950 kcal". */
  tdee: z.int(),
  limitApplied: limitAppliedSchema.nullable(),
  lessPrecise: z.boolean(),
});
export type TargetsPreviewResponse = z.infer<typeof targetsPreviewResponseSchema>;

/** Routes that answer with the user's target: complete, custom target, profile, weights. */
export const targetResponseSchema = z.object({
  needsConfirm: z.literal(false),
  target: targetSchema.nullable(),
});

/**
 * PATCH /profile and POST /weights when the user has a custom target that would be replaced:
 * nothing was saved; ask, then resend with confirmReplaceCustom (D-13, D-33).
 * canKeepCustom = false: the custom target would break a safety limit, so only "replace" works.
 */
export const needsConfirmResponseSchema = z.object({
  needsConfirm: z.literal(true),
  canKeepCustom: z.boolean(),
});

export const changeResponseSchema = z.discriminatedUnion('needsConfirm', [
  targetResponseSchema,
  needsConfirmResponseSchema,
]);
export type ChangeResponse = z.infer<typeof changeResponseSchema>;

/** PUT /gym-preferences */
export const gymResponseSchema = z.object({ gym: gymSchema });

/** DELETE /account and POST /onboarding/under-16 */
export const deletedResponseSchema = z.object({ deleted: z.literal(true) });
