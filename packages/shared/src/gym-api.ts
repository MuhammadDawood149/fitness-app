// What the gym routes accept and send back (Phase 2 SRS section 4).
import { z } from 'zod';
import { isoDateSchema } from './dates.ts';
import { equipmentSchema } from './enums.ts';
import {
  exerciseTypeSchema,
  jointSchema,
  loadTypeSchema,
  muscleSchema,
  splitSchema,
  templateLevelSchema,
} from './gym.ts';
import { todaySchema } from './requests.ts';

const nameSchema = z.string().trim().min(1).max(60);
/** 1 = Monday ... 7 = Sunday */
const weekdaySchema = z.int().min(1).max(7);
/** A moment, as the phone or the database writes it. */
const momentSchema = z.iso.datetime({ offset: true });

const allDifferent = (values: readonly unknown[]) => new Set(values).size === values.length;

// ---- Exercises ---------------------------------------------------------------------------

/** POST /exercises: a custom exercise (FR-2.3). */
export const customExerciseRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    primaryMuscle: muscleSchema,
    equipmentLevels: z.array(equipmentSchema).min(1).max(3).refine(allDifferent),
    type: exerciseTypeSchema,
    loadType: loadTypeSchema,
  })
  .refine((body) => (body.type === 'weight_reps') === (body.loadType !== 'bodyweight'), {
    path: ['loadType'],
    message: "Doesn't fit the type",
  });
export type CustomExerciseRequest = z.infer<typeof customExerciseRequestSchema>;

export const exerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  isCustom: z.boolean(),
  /** Not offered any more, but plans and past workouts can still show it. */
  isHidden: z.boolean(),
  primaryMuscle: muscleSchema,
  secondaryMuscles: z.array(muscleSchema),
  equipmentLevels: z.array(equipmentSchema),
  type: exerciseTypeSchema,
  loadType: loadTypeSchema,
  howTo: z.array(z.string()),
  /** The same steps in Urdu (FR-7.9); empty or missing: only in English. */
  howToUr: z.array(z.string()).optional(),
  jointTags: z.array(jointSchema),
});
export type Exercise = z.infer<typeof exerciseSchema>;

/** GET /exercises: the whole library and the user's own; the phone searches it (P2-D-31). */
export const exercisesResponseSchema = z.object({ exercises: z.array(exerciseSchema) });
export type ExercisesResponse = z.infer<typeof exercisesResponseSchema>;

/** POST /exercises */
export const exerciseResponseSchema = z.object({ exercise: exerciseSchema });
export type ExerciseResponse = z.infer<typeof exerciseResponseSchema>;

// ---- Sets --------------------------------------------------------------------------------

/** The numbers of a set: reps with or without weight, or seconds (FR-2.15). */
const setNumbersSchema = z.object({
  weightKg: z.number().min(0).max(500).nullable(),
  reps: z.int().min(0).max(100).nullable(),
  seconds: z.int().min(0).max(3600).nullable(),
});

export const loggedSetSchema = setNumbersSchema.extend({
  id: z.uuid(),
  exerciseId: z.uuid(),
  setNumber: z.int().min(1).max(30), // P2-D-16
  completedAt: momentSchema,
});
export type LoggedSet = z.infer<typeof loggedSetSchema>;

/**
 * GET /exercises/progress: for each exercise the user has done, what the hints and records need
 * (FR-2.13, FR-2.22, FR-2.23). It is on the phone before a workout starts, so it works offline.
 */
export const exerciseProgressSchema = z.object({
  exerciseId: z.string(),
  lastDate: z.string(),
  last: z.array(setNumbersSchema),
  /** Empty if it was done only once. */
  secondLast: z.array(setNumbersSchema),
  bests: z.object({
    oneRepMaxKg: z.number().nullable(),
    heaviestKg: z.number().nullable(),
    repsAt: z.record(z.string(), z.number()),
  }),
});
export type ExerciseProgress = z.infer<typeof exerciseProgressSchema>;

export const progressResponseSchema = z.object({ progress: z.array(exerciseProgressSchema) });
export type ProgressResponse = z.infer<typeof progressResponseSchema>;

/** GET /exercises/:id/history: finished workouts with this exercise, newest first (FR-2.24). */
export const exerciseHistoryResponseSchema = z.object({
  workouts: z.array(
    z.object({ sessionId: z.string(), date: z.string(), sets: z.array(setNumbersSchema) }),
  ),
});
export type ExerciseHistoryResponse = z.infer<typeof exerciseHistoryResponseSchema>;

// ---- Templates and plans -----------------------------------------------------------------

/** GET /templates?days=&equipment= (FR-2.5) */
export const templatesQuerySchema = z.object({
  days: z.coerce.number().int().min(2).max(6).optional(),
  equipment: equipmentSchema.optional(),
});
export type TemplatesQuery = z.infer<typeof templatesQuerySchema>;

/** An exercise in a plan or template. For timed exercises, reps are seconds (P2-D-13). */
const planExerciseSchema = z
  .object({
    exerciseId: z.uuid(),
    sets: z.int().min(1).max(10),
    repMin: z.int().min(1).max(3600),
    repMax: z.int().min(1).max(3600),
    restSeconds: z.int().min(0).max(600),
  })
  .refine((exercise) => exercise.repMin <= exercise.repMax, {
    path: ['repMax'],
    message: 'Must not be below repMin',
  });
export type PlanExercise = z.infer<typeof planExerciseSchema>;

export const templateSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  split: splitSchema,
  daysPerWeek: z.int(),
  equipment: equipmentSchema,
  level: templateLevelSchema,
});
export type Template = z.infer<typeof templateSchema>;

export const templatesResponseSchema = z.object({ templates: z.array(templateSchema) });
export type TemplatesResponse = z.infer<typeof templatesResponseSchema>;

/** GET /templates/:id */
export const templateResponseSchema = z.object({
  template: templateSchema.extend({
    days: z.array(z.object({ name: z.string(), exercises: z.array(planExerciseSchema) })),
  }),
});
export type TemplateResponse = z.infer<typeof templateResponseSchema>;

/** GET /plans/suggestion (FR-2.6). `fewerDays`: fewer than the user chose; the app says why. */
export const suggestionResponseSchema = z.object({
  template: templateSchema,
  fewerDays: z.boolean(),
});
export type SuggestionResponse = z.infer<typeof suggestionResponseSchema>;

/** POST /plans: one weekday for each day of the template, in order (FR-2.7, FR-2.10). */
export const newPlanRequestSchema = z.object({
  templateId: z.uuid(),
  weekdays: z.array(weekdaySchema).min(1).max(7).refine(allDifferent, {
    message: 'A weekday can only have one workout',
  }),
});
export type NewPlanRequest = z.infer<typeof newPlanRequestSchema>;

/** PATCH /plans/:id: the whole plan as it should be. A new day has no id (FR-2.8). */
export const planRequestSchema = z.object({
  name: nameSchema,
  days: z
    .array(
      z.object({
        id: z.uuid().optional(),
        name: nameSchema,
        weekday: weekdaySchema.nullable(),
        exercises: z.array(planExerciseSchema).max(30),
      }),
    )
    .min(1)
    .max(7)
    .refine((days) => allDifferent(days.flatMap((day) => day.weekday ?? [])), {
      message: 'A weekday can only have one workout',
    })
    .refine((days) => allDifferent(days.flatMap((day) => day.id ?? [])), {
      message: 'A day is there twice',
    }),
});
export type PlanRequest = z.infer<typeof planRequestSchema>;

export const planSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Days from before this don't count as missed. */
  createdAt: momentSchema,
  /** The last day of a lighter week (FR-5.4). The default is for copies saved before Phase 5. */
  lightUntil: z.string().nullable().default(null),
  days: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      weekday: z.int().nullable(),
      exercises: z.array(planExerciseSchema),
    }),
  ),
});
export type Plan = z.infer<typeof planSchema>;

/** POST /plans, GET /plans/active (null = no plan yet), PATCH /plans/:id */
export const planResponseSchema = z.object({ plan: planSchema.nullable() });
export type PlanResponse = z.infer<typeof planResponseSchema>;

// ---- Workouts ----------------------------------------------------------------------------

export const workoutSchema = z.object({
  id: z.uuid(),
  /** Empty when that day is no longer in the plan. */
  planDayId: z.uuid().nullable(),
  name: nameSchema,
  date: isoDateSchema,
  startedAt: momentSchema,
  /** Empty while the workout is going on. */
  finishedAt: momentSchema.nullable(),
  note: z.string().trim().min(1).max(500).nullable(),
  feel: z.int().min(1).max(5).nullable(), // FR-2.21
  sets: z.array(loggedSetSchema).max(300),
});
export type Workout = z.infer<typeof workoutSchema>;

/**
 * PUT /sessions/:id: the whole workout with all its sets (P2-D-30). Sending it again is safe,
 * and changes what was saved.
 */
export const workoutRequestSchema = workoutSchema
  .omit({ id: true })
  .extend({ today: todaySchema })
  .refine((body) => !body.finishedAt || Date.parse(body.finishedAt) >= Date.parse(body.startedAt), {
    path: ['finishedAt'],
    message: 'Must not be before startedAt',
  })
  .refine((body) => allDifferent(body.sets.map((set) => set.id)), {
    path: ['sets'],
    message: 'A set is there twice',
  });
export type WorkoutRequest = z.infer<typeof workoutRequestSchema>;

/** PUT /sessions/:id */
export const workoutResponseSchema = z.object({ workout: workoutSchema });
export type WorkoutResponse = z.infer<typeof workoutResponseSchema>;

/** GET /sessions/:id: with the numbers from before this workout, for its records (FR-2.18). */
export const workoutDetailResponseSchema = z.object({
  workout: workoutSchema,
  progressBefore: z.array(exerciseProgressSchema),
});
export type WorkoutDetailResponse = z.infer<typeof workoutDetailResponseSchema>;

/** GET /sessions?from=&to=: at most 62 days (FR-2.20). */
export const workoutsQuerySchema = z.object({ from: isoDateSchema, to: isoDateSchema }).refine(
  ({ from, to }) => {
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    return days >= 0 && days <= 62;
  },
  { path: ['to'], message: 'Must be 0 to 62 days after from' },
);

export const workoutsResponseSchema = z.object({ workouts: z.array(workoutSchema) });
export type WorkoutsResponse = z.infer<typeof workoutsResponseSchema>;
