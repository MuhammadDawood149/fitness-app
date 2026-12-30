// Progress and the daily check-in (Phase 3 SRS section 3): the fixed formulas, so the charts, the
// weekly summary and later the coach always agree (NFR-3.5), and what the routes accept and answer.
import { z } from 'zod';
import { addDays, isoDateSchema } from './dates.ts';
import { todaySchema, weightKgSchema } from './requests.ts';

// ---- Fixed lists (never free text, so Phase 5 can count them) ------------------------------

export const symptoms = ['bloating', 'acidity', 'constipation', 'loose_stools', 'nausea'] as const;
export const symptomSchema = z.enum(symptoms);
export type Symptom = z.infer<typeof symptomSchema>;

export const severities = ['mild', 'moderate', 'strong'] as const;
export const severitySchema = z.enum(severities);
export type Severity = z.infer<typeof severitySchema>;

export const bodyParts = [
  'knee',
  'lower_back',
  'shoulder',
  'elbow',
  'wrist',
  'neck',
  'other',
] as const;
export const bodyPartSchema = z.enum(bodyParts);
export type BodyPart = z.infer<typeof bodyPartSchema>;

export const sides = ['left', 'right', 'both'] as const;
export const sideSchema = z.enum(sides);
export type Side = z.infer<typeof sideSchema>;

// ---- Requests ------------------------------------------------------------------------------

/** Check-ins can be added and changed for today and this many days before (FR-3.12). */
export const CHECK_IN_DAYS_BACK = 7;

const rating = z.int().min(1).max(5);
const noRepeats =
  <T>(key: (item: T) => string) =>
  (items: T[]) =>
    new Set(items.map(key)).size === items.length;

export const painSchema = z.object({
  bodyPart: bodyPartSchema,
  /** Empty for parts without sides, such as the neck. */
  side: sideSchema.nullable(),
  level: z.int().min(1).max(10),
  duringWorkout: z.boolean(),
  /** The workout it started in, when known. */
  sessionId: z.uuid().nullable(),
});
export type Pain = z.infer<typeof painSchema>;

/** The answers of one day (FR-3.8 to FR-3.11). */
export const checkInAnswersSchema = z.object({
  energy: rating,
  sleepHours: z.number().min(0).max(14).multipleOf(0.5),
  sleepQuality: rating,
  mood: rating,
  note: z.string().trim().min(1).max(500).nullable(),
  symptoms: z.array(z.object({ symptom: symptomSchema, severity: severitySchema })).refine(
    noRepeats((item: { symptom: Symptom }) => item.symptom),
    { message: 'Each symptom at most once' },
  ),
  pains: z
    .array(painSchema)
    .max(20)
    .refine(
      noRepeats((pain: Pain) => `${pain.bodyPart} ${pain.side}`),
      {
        message: 'Each place at most once',
      },
    ),
});
export type CheckInAnswers = z.infer<typeof checkInAnswersSchema>;

/** PUT /check-ins/:date */
export const checkInRequestSchema = checkInAnswersSchema.extend({ today: todaySchema });

/** GET /check-ins?from=&to= */
export const rangeQuerySchema = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .refine(({ from, to }) => from <= to && to <= addDays(from, 366), {
    path: ['to'],
    message: 'Must be at most a year after from',
  });

export const measures = ['waist', 'hips', 'chest', 'neck', 'arm', 'thigh'] as const;
export type Measure = (typeof measures)[number];

/** In cm with 1 decimal, like the height. */
const measureSchema = z
  .number()
  .min(10)
  .max(250)
  .refine((cm) => Math.abs(cm * 10 - Math.round(cm * 10)) < 1e-6, {
    message: 'Must have at most 1 decimal place',
  });
const measureFields = {
  waist: measureSchema.nullable(),
  hips: measureSchema.nullable(),
  chest: measureSchema.nullable(),
  neck: measureSchema.nullable(),
  arm: measureSchema.nullable(),
  thigh: measureSchema.nullable(),
};

/** POST /measurements: replaces what was saved for that date; empty = not measured. */
export const measurementRequestSchema = z
  .object({ today: todaySchema, date: isoDateSchema, ...measureFields })
  .refine((body) => measures.some((measure) => body[measure] !== null), {
    message: 'Send at least one measurement',
  });

export const DEFAULT_WATER_GOAL = 8;
export const MAX_GLASSES = 30;
export const GLASS_ML = 250;

/** PUT /water/:date */
export const waterSchema = z.object({
  glasses: z.int().min(0).max(MAX_GLASSES),
  goalGlasses: z.int().min(1).max(MAX_GLASSES),
});
export type Water = z.infer<typeof waterSchema>;
export const waterRequestSchema = waterSchema.extend({ today: todaySchema });

/** GET /summaries/weekly?today=&week= – `week` is a Monday; without it, the list of weeks. */
export const weeklyQuerySchema = z.object({
  today: todaySchema,
  week: isoDateSchema
    .refine((date) => weekdayOfDate(date) === 1, { message: 'Must be a Monday' })
    .optional(),
});

// ---- Answers -------------------------------------------------------------------------------

export const checkInSchema = checkInAnswersSchema.extend({ date: z.string() });
export type CheckIn = z.infer<typeof checkInSchema>;
export const checkInsResponseSchema = z.object({ checkIns: z.array(checkInSchema) });
export type CheckInsResponse = z.infer<typeof checkInsResponseSchema>;

/** seeDoctor: show the suggestion to see a doctor or physiotherapist (FR-3.14). */
export const checkInResponseSchema = z.object({ checkIn: checkInSchema, seeDoctor: z.boolean() });
export type CheckInResponse = z.infer<typeof checkInResponseSchema>;

export const measurementSchema = z.object({ date: z.string(), ...measureFields });
export type Measurement = z.infer<typeof measurementSchema>;
/** Newest first. */
export const measurementsResponseSchema = z.object({ measurements: z.array(measurementSchema) });
export type MeasurementsResponse = z.infer<typeof measurementsResponseSchema>;
export const waterResponseSchema = z.object({ water: waterSchema });
export type WaterResponse = z.infer<typeof waterResponseSchema>;

export const dayWeightSchema = z.object({ date: z.string(), weightKg: weightKgSchema });
export type DayWeight = z.infer<typeof dayWeightSchema>;
/** GET /progress/weight: every weight, oldest first. The trend needs them all (P3-D-8). */
export const weightsResponseSchema = z.object({ weights: z.array(dayWeightSchema) });
export type WeightsResponse = z.infer<typeof weightsResponseSchema>;

export const streakSchema = z.object({ current: z.int(), longest: z.int() });
export type Streak = z.infer<typeof streakSchema>;
export const streaksResponseSchema = z.object({ food: streakSchema, checkIn: streakSchema });
export type StreaksResponse = z.infer<typeof streaksResponseSchema>;

export const weeklySummarySchema = z.object({
  /** The Monday of the week. */
  week: z.string(),
  daysLogged: z.int(),
  /** Averages are empty when there is nothing to average. */
  averageKcal: z.int().nullable(),
  averageTargetKcal: z.int().nullable(),
  averageProteinG: z.int().nullable(),
  workoutsDone: z.int(),
  /** Empty without a plan in that week. */
  workoutsPlanned: z.int().nullable(),
  weightChangeKg: z.number().nullable(),
  checkIns: z.int(),
  averageEnergy: z.number().nullable(),
  averageSleepHours: z.number().nullable(),
  commonSymptom: symptomSchema.nullable(),
});
export type WeeklySummary = z.infer<typeof weeklySummarySchema>;
export const weeklySummaryResponseSchema = z.object({ summary: weeklySummarySchema });
export type WeeklySummaryResponse = z.infer<typeof weeklySummaryResponseSchema>;
/** The Mondays of past weeks with something in them, newest first (FR-3.18). */
export const weeksResponseSchema = z.object({ weeks: z.array(z.string()) });
export type WeeksResponse = z.infer<typeof weeksResponseSchema>;

// ---- Days and weeks ------------------------------------------------------------------------

/** 1 = Monday ... 7 = Sunday. */
export function weekdayOfDate(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

/** The Monday of the week with this date. */
export const mondayOf = (date: string) => addDays(date, 1 - weekdayOfDate(date));

// ---- 3.1 Trend weight ----------------------------------------------------------------------

/** How much of the difference to a new weight the trend takes over. */
const TREND_STEP = 0.1;
/** The weekly change needs this many days of data. */
const TREND_DAYS = 7;

/**
 * The trend on each day with a weight, oldest first. Between two of them it stays the same.
 * Not rounded; round only what is shown.
 */
export function trendOf(weights: readonly DayWeight[]): DayWeight[] {
  let trend: number | null = null;
  return weights.map(({ date, weightKg }) => {
    trend = trend === null ? weightKg : trend + TREND_STEP * (weightKg - trend);
    return { date, weightKg: trend };
  });
}

/** The trend on a date: that of the last weight on or before it. */
export function trendOn(trend: readonly DayWeight[], date: string): number | null {
  return trend.filter((point) => point.date <= date).at(-1)?.weightKg ?? null;
}

const round1 = (value: number) => Math.round(value * 10) / 10 || 0; // never -0

/** FR-3.3: the change of the trend in the last 7 days; empty before there are 7 days of data. */
export function weeklyChange(trend: readonly DayWeight[], today: string): number | null {
  const now = trendOn(trend, today);
  const before = trendOn(trend, addDays(today, -TREND_DAYS));
  return now === null || before === null ? null : round1(now - before);
}

// ---- 3.3 Streaks ---------------------------------------------------------------------------

/** Missed days in one Monday-to-Sunday week that keep the streak. */
const FREE_DAYS_A_WEEK = 1;

/**
 * Counts the days on which something was done. One missed day a week is free, a second one in
 * the same week ends the streak, and today only counts once it is done.
 */
export function streakOf(dates: Iterable<string>, today: string): Streak {
  const done = new Set(dates);
  const first = [...done].sort()[0];
  let current = 0;
  let longest = 0;
  let missed = 0;
  if (first === undefined) return { current, longest };
  for (let date = first; date <= today; date = addDays(date, 1)) {
    if (weekdayOfDate(date) === 1) missed = 0;
    if (done.has(date)) {
      if (current === 0) missed = 0; // days before a new streak don't count against it
      current += 1;
      longest = Math.max(longest, current);
    } else if (date !== today) {
      missed += 1;
      if (missed > FREE_DAYS_A_WEEK) current = 0;
    }
  }
  return { current, longest };
}

// ---- FR-3.14 See a doctor ------------------------------------------------------------------

const STRONG_PAIN = 7;
const SAME_PAIN_CHECK_INS = 3;

/** `latest`: the check-in and those before it, newest first. */
export function shouldSeeDoctor(latest: readonly Pick<CheckIn, 'pains'>[]): boolean {
  const [now, ...before] = latest.slice(0, SAME_PAIN_CHECK_INS);
  if (!now) return false;
  if (now.pains.some((pain) => pain.level >= STRONG_PAIN)) return true;
  if (before.length < SAME_PAIN_CHECK_INS - 1) return false;
  return now.pains.some(({ bodyPart }) =>
    before.every((checkIn) => checkIn.pains.some((pain) => pain.bodyPart === bodyPart)),
  );
}

// ---- 3.2 Weekly summary --------------------------------------------------------------------

export type WeekFacts = {
  /** One for each day with at least one food entry. */
  foodDays: readonly { date: string; kcal: number; proteinG: number; targetKcal: number | null }[];
  workoutsDone: number;
  /** The plan at the end of the week: when it was made, and the weekdays of its days. */
  plan: { createdOn: string; weekdays: readonly (number | null)[] } | null;
  /** All weights up to that week, oldest first. */
  weights: readonly DayWeight[];
  checkIns: readonly CheckIn[];
};

function average(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}
const rounded = (value: number | null, round: (value: number) => number) =>
  value === null ? null : round(value);

/** The symptom on the most days; a tie goes to the one that was there most recently. */
function commonSymptomOf(checkIns: readonly CheckIn[]): Symptom | null {
  const found = new Map<Symptom, { days: number; last: string }>();
  for (const { date, symptoms: list } of checkIns)
    for (const { symptom } of list) {
      const old = found.get(symptom);
      found.set(symptom, {
        days: (old?.days ?? 0) + 1,
        last: old && old.last > date ? old.last : date,
      });
    }
  const [most] = [...found].sort(([, a], [, b]) => b.days - a.days || b.last.localeCompare(a.last));
  return most?.[0] ?? null;
}

/** `week` is a Monday. Days with nothing logged are left out, not counted as zero. */
export function weeklySummaryOf(week: string, facts: WeekFacts): WeeklySummary {
  const { foodDays, plan, checkIns } = facts;
  const trend = trendOf(facts.weights);
  const start = trendOn(trend, addDays(week, -1));
  const end = trendOn(trend, addDays(week, 6));
  const targets = foodDays.flatMap((day) => (day.targetKcal === null ? [] : [day.targetKcal]));
  return {
    week,
    daysLogged: foodDays.length,
    averageKcal: rounded(average(foodDays.map((day) => day.kcal)), Math.round),
    averageTargetKcal: rounded(average(targets), Math.round),
    averageProteinG: rounded(average(foodDays.map((day) => day.proteinG)), Math.round),
    workoutsDone: facts.workoutsDone,
    // In the week the plan was made, days that were already over don't count.
    workoutsPlanned:
      plan &&
      plan.weekdays.filter(
        (weekday) => weekday === null || addDays(week, weekday - 1) >= plan.createdOn,
      ).length,
    weightChangeKg: start === null || end === null ? null : round1(end - start),
    checkIns: checkIns.length,
    averageEnergy: rounded(average(checkIns.map((day) => day.energy)), round1),
    averageSleepHours: rounded(average(checkIns.map((day) => day.sleepHours)), round1),
    commonSymptom: commonSymptomOf(checkIns),
  };
}

// ---- Inches --------------------------------------------------------------------------------

const CM_PER_INCH = 2.54;
/** 32 in -> 81.3 cm (T3-12). */
export const inchesToCm = (inches: number) => round1(inches * CM_PER_INCH);
/** 81.3 cm -> 32 in, to 1 decimal. */
export const cmToInches = (cm: number) => round1(cm / CM_PER_INCH);
