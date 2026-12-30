// Suggestions the user approves (Phase 5 SRS): what the routes accept and answer. The rules that
// find patterns run only on the backend (functions/api/src/suggestions/engine.ts).
import { z } from 'zod';
import { goalSchema } from './enums.ts';
import { bodyPartSchema, symptomSchema } from './progress.ts';
import { todaySchema } from './requests.ts';

/** Changing sets or reps is only asked for in the coach's chat, so it comes with it (P5-D-5). */
export const proposalTypes = [
  'swap_exercise',
  'lighter_week',
  'watch_food',
  'adjust_calories',
] as const;
export const proposalTypeSchema = z.enum(proposalTypes);
export type ProposalType = z.infer<typeof proposalTypeSchema>;

/** Unanswered proposals expire after this many days (FR-5.8). */
export const PROPOSAL_DAYS = 14;
/** "Later" hides a proposal for this many days. */
export const LATER_DAYS = 3;
/** For undo (FR-5.10), "not related" (FR-5.3) and before the same thing is proposed again. */
export const QUIET_DAYS = 30;
/** How long a food is left out, and a lighter week lasts. */
export const TRY_DAYS = 7;
export const MAX_CALORIE_STEP = 300;

// ---- What is found and proposed ------------------------------------------------------------

/** Days with and without the food, and on how many the symptom came that day or the next. */
export const foodEvidenceSchema = z.object({
  daysWith: z.int(),
  symptomWith: z.int(),
  daysWithout: z.int(),
  symptomWithout: z.int(),
});
export type FoodEvidence = z.infer<typeof foodEvidenceSchema>;

export const painEvidenceSchema = z.object({
  /** Of the last sessions with the exercise, how many had the pain that day or the next. */
  sessions: z.int(),
  painSessions: z.int(),
});

export const patternFindingSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('food_symptom'),
    foodId: z.string(),
    foodName: z.string(),
    symptom: symptomSchema,
    /** False for a food eaten almost every day: there is nothing to compare it with. */
    comparable: z.boolean(),
    evidence: foodEvidenceSchema,
  }),
  z.object({
    kind: z.literal('exercise_pain'),
    exerciseId: z.string(),
    bodyPart: bodyPartSchema,
    /** Strong pain, or pain that stayed after a swap: only a professional can help (FR-5.16). */
    seeProfessional: z.boolean(),
    evidence: painEvidenceSchema,
  }),
]);
export type PatternFinding = z.infer<typeof patternFindingSchema>;

/** One change, with everything the card shows: before, after and why (FR-5.5, NFR-5.4). */
export const proposedChangeSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('swap_exercise'),
    fromExerciseId: z.uuid(),
    toExerciseId: z.uuid(),
    bodyPart: bodyPartSchema,
    evidence: painEvidenceSchema,
  }),
  z.object({
    type: z.literal('lighter_week'),
    evidence: z.object({ sessions: z.int(), hardSessions: z.int(), averageEnergy: z.number() }),
  }),
  z.object({
    type: z.literal('watch_food'),
    foodId: z.uuid(),
    foodName: z.string(),
    symptom: symptomSchema,
    evidence: foodEvidenceSchema,
  }),
  z
    .object({
      type: z.literal('adjust_calories'),
      fromKcal: z.int(),
      toKcal: z.int(),
      evidence: z.object({ goal: goalSchema, trendChangeKg: z.number(), daysLogged: z.int() }),
    })
    .refine(({ fromKcal, toKcal }) => Math.abs(toKcal - fromKcal) <= MAX_CALORIE_STEP, {
      message: `At most ${MAX_CALORIE_STEP} kcal at once`,
    }),
]);
export type ProposedChange = z.infer<typeof proposedChangeSchema>;

// ---- Requests ------------------------------------------------------------------------------

export const suggestionSettingsSchema = z.object({
  enabled: z.boolean(),
  /** The types that are on. */
  types: z.array(proposalTypeSchema).refine((types) => new Set(types).size === types.length, {
    message: 'Each type at most once',
  }),
});
export type SuggestionSettings = z.infer<typeof suggestionSettingsSchema>;
/** PUT /suggestions/settings */
export const suggestionSettingsRequestSchema = suggestionSettingsSchema.extend({
  today: todaySchema,
});

/** PUT /watched-foods/:id: the user starts a try themselves (section 7, Patterns). */
export const watchFoodRequestSchema = z.object({ today: todaySchema, symptom: symptomSchema });

// ---- Answers -------------------------------------------------------------------------------

export const proposalStatusSchema = z.enum([
  'open',
  'applied',
  'declined',
  'expired',
  'withdrawn',
  'undone',
]);
export type ProposalStatus = z.infer<typeof proposalStatusSchema>;

/** Why an approved change was not made (FR-5.7). */
export const withdrawnReasonSchema = z.enum(['changed', 'unsafe']);
export type WithdrawnReason = z.infer<typeof withdrawnReasonSchema>;

export const proposalSchema = z.object({
  id: z.string(),
  change: proposedChangeSchema,
  status: proposalStatusSchema,
  createdOn: z.string(),
  decidedOn: z.string().nullable(),
  withdrawnReason: withdrawnReasonSchema.nullable(),
  canUndo: z.boolean(),
});
export type Proposal = z.infer<typeof proposalSchema>;

const symptomDaysSchema = z.object({ days: z.int(), withSymptom: z.int() });
export const watchedFoodSchema = z.object({
  foodId: z.string(),
  foodName: z.string(),
  symptom: symptomSchema,
  startedOn: z.string(),
  /** The last day of the try. */
  tryUntil: z.string(),
  /** Days with a check-in before and during the try; empty until it is over (FR-5.15). */
  result: z
    .object({ before: symptomDaysSchema, during: symptomDaysSchema, daysEaten: z.int() })
    .nullable(),
});
export type WatchedFood = z.infer<typeof watchedFoodSchema>;

/** Every suggestion route answers with everything the screens show (P5-D-6). */
export const suggestionsResponseSchema = z.object({
  settings: suggestionSettingsSchema,
  /** Waiting for an answer now, newest first; not the ones put off with "Later". */
  open: z.array(proposalSchema),
  /** Answered, expired or withdrawn, newest first. */
  decided: z.array(proposalSchema),
  patterns: z.array(
    z.object({ id: z.string(), foundOn: z.string(), finding: patternFindingSchema }),
  ),
  watched: z.array(watchedFoodSchema),
});
export type SuggestionsResponse = z.infer<typeof suggestionsResponseSchema>;

// ---- Lighter week --------------------------------------------------------------------------

/** One third fewer sets, at least one (section 3.4). */
export const lighterSets = (sets: number) => Math.max(1, Math.round((sets * 2) / 3));

/** The sets to do on a date: fewer while a lighter week is on. */
export function setsOn(date: string, sets: number, plan: { lightUntil: string | null } | null) {
  return plan?.lightUntil && date <= plan.lightUntil ? lighterSets(sets) : sets;
}
