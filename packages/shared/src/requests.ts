// What each API route accepts (SRS section 6). The backend checks every request against these,
// and the app uses the same schemas to check answers before sending them.
// Field names are camelCase here; the database uses snake_case.
import { z } from 'zod';
import { isoDateSchema } from './dates.ts';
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

// ---- Single fields -----------------------------------------------------------------------

/** The phone's local date (D-12). The backend only accepts it within one day of its own (D-35). */
export const todaySchema = isoDateSchema;

/** True when a number has at most 1 decimal place, allowing for floating-point noise. */
const hasAtMost1Decimal = (value: number) => Math.abs(value * 10 - Math.round(value * 10)) < 1e-6;

/** A metric number stored to 1 decimal place (FR-0.10), within the database's range. */
const metric1Decimal = (min: number, max: number) =>
  z
    .number()
    .min(min)
    .max(max)
    .refine(hasAtMost1Decimal, { message: 'Must have at most 1 decimal place' });

export const displayNameSchema = z.string().trim().min(1).max(50); // D-27
export const heightCmSchema = metric1Decimal(120, 230);
export const weightKgSchema = metric1Decimal(30, 300);
export const limitsNoteSchema = z.string().trim().max(500); // D-27

/** Pace is needed for lose and gain, and not allowed for maintain (FR-0.12). */
function checkPace(
  value: { goal: string; pace?: string | null | undefined },
  ctx: z.RefinementCtx,
) {
  const needsPace = value.goal !== 'maintain';
  if (needsPace && !value.pace) {
    ctx.addIssue({ code: 'custom', path: ['pace'], message: 'A pace is needed for this goal' });
  }
  if (!needsPace && value.pace) {
    ctx.addIssue({ code: 'custom', path: ['pace'], message: 'Maintain has no pace' });
  }
}

/** The gym details asked at Step 6 (FR-0.19 to FR-0.21). */
export const gymDetailsSchema = z.object({
  daysPerWeek: z.int().min(2).max(6),
  experience: experienceSchema,
  equipment: equipmentSchema,
  planChoice: planChoiceSchema,
  limitsNote: limitsNoteSchema.nullish(),
});
export type GymDetails = z.infer<typeof gymDetailsSchema>;

// ---- PATCH /onboarding/step: one schema per step, chosen by `step` --------------------------

const step1Schema = z.object({
  step: z.literal(1),
  today: todaySchema,
  displayName: displayNameSchema,
  sex: sexSchema,
  dateOfBirth: isoDateSchema,
});

const step2Schema = z.object({
  step: z.literal(2),
  today: todaySchema,
  unitSystem: unitSystemSchema,
  heightCm: heightCmSchema,
  weightKg: weightKgSchema,
});

const step3Schema = z.object({
  step: z.literal(3),
  today: todaySchema,
  activityLevel: activityLevelSchema,
});

const step4Schema = z
  .object({
    step: z.literal(4),
    today: todaySchema,
    goal: goalSchema,
    pace: paceSchema.nullish(),
    targetWeightKg: weightKgSchema.nullish(), // optional (FR-0.13)
  })
  .superRefine(checkPace);

const step5Schema = z.object({
  step: z.literal(5),
  today: todaySchema,
  trains: z.boolean(),
});

const step6Schema = gymDetailsSchema.extend({
  step: z.literal(6),
  today: todaySchema,
});

export const onboardingStepRequestSchema = z.discriminatedUnion('step', [
  step1Schema,
  step2Schema,
  step3Schema,
  step4Schema,
  step5Schema,
  step6Schema,
]);
export type OnboardingStepRequest = z.infer<typeof onboardingStepRequestSchema>;

// ---- Other routes ------------------------------------------------------------------------

/** GET /me?today=YYYY-MM-DD */
export const meQuerySchema = z.object({ today: todaySchema });

/** POST /onboarding/under-16 (D-3, D-4) */
export const under16RequestSchema = z.object({
  today: todaySchema,
  dateOfBirth: isoDateSchema,
});

/** POST /targets/preview: every formula input, nothing is saved. */
export const targetsPreviewRequestSchema = z
  .object({
    today: todaySchema,
    sex: sexSchema,
    dateOfBirth: isoDateSchema,
    heightCm: heightCmSchema,
    weightKg: weightKgSchema,
    activityLevel: activityLevelSchema,
    goal: goalSchema,
    pace: paceSchema.nullish(),
  })
  .superRefine(checkPace);
export type TargetsPreviewRequest = z.infer<typeof targetsPreviewRequestSchema>;

/** POST /onboarding/complete: the guidance notice must be accepted (FR-0.14). */
export const onboardingCompleteRequestSchema = z.object({
  today: todaySchema,
  disclaimerAccepted: z.literal(true),
});

/**
 * PATCH /profile: any of the answers, at least one. Goal and pace are checked against the
 * saved profile by the backend, because only one of them may be sent.
 * confirmReplaceCustom: left out = ask first, true = replace, false = keep (D-33).
 */
export const profilePatchRequestSchema = z
  .object({
    today: todaySchema,
    confirmReplaceCustom: z.boolean().optional(),
    displayName: displayNameSchema.optional(),
    sex: sexSchema.optional(),
    dateOfBirth: isoDateSchema.optional(),
    unitSystem: unitSystemSchema.optional(),
    heightCm: heightCmSchema.optional(),
    activityLevel: activityLevelSchema.optional(),
    goal: goalSchema.optional(),
    pace: paceSchema.nullable().optional(),
    targetWeightKg: weightKgSchema.nullable().optional(),
    weightDisplay: weightDisplaySchema.optional(), // FR-3.4
    language: languageSchema.optional(), // FR-7.3
  })
  .refine(
    (body) => Object.keys(body).some((key) => key !== 'today' && key !== 'confirmReplaceCustom'),
    { message: 'Send at least one answer to change' },
  );
export type ProfilePatchRequest = z.infer<typeof profilePatchRequestSchema>;

/**
 * POST /weights: a weight; same ask-first rule as PATCH /profile (D-13, D-33). `date` is the day it
 * was logged, if that isn't today: it may have waited on the phone for internet (NFR-3.3).
 */
export const weightRequestSchema = z
  .object({
    today: todaySchema,
    date: isoDateSchema.optional(),
    weightKg: weightKgSchema,
    confirmReplaceCustom: z.boolean().optional(),
  })
  .refine(({ today, date }) => date === undefined || date <= today, {
    path: ['date'],
    message: 'Must not be after today',
  });
export type WeightRequest = z.infer<typeof weightRequestSchema>;

/** PUT /targets/custom: the safety limits are checked by the backend (FR-0.16). */
export const customTargetRequestSchema = z.object({
  today: todaySchema,
  kcal: z.int().positive(),
});

/** DELETE /targets/custom: go back to the calculated target. */
export const todayOnlyRequestSchema = z.object({ today: todaySchema });

/** PUT /gym-preferences: "not yet" has no details; "yes" needs them all (D-28). */
export const gymPreferencesRequestSchema = z.discriminatedUnion('trains', [
  z.object({ trains: z.literal(false) }),
  gymDetailsSchema.extend({ trains: z.literal(true) }),
]);
export type GymPreferencesRequest = z.infer<typeof gymPreferencesRequestSchema>;

/** DELETE /account: the user must type DELETE (FR-0.24). */
export const deleteAccountRequestSchema = z.object({ confirm: z.literal('DELETE') });
