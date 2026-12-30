// Progress and the daily check-in (FR-3.1 to FR-3.18). The formulas are in packages/shared.
import {
  addDays,
  CHECK_IN_DAYS_BACK,
  checkInRequestSchema,
  DEFAULT_WATER_GOAL,
  measurementRequestSchema,
  mondayOf,
  rangeQuerySchema,
  shouldSeeDoctor,
  streakOf,
  todayOnlyRequestSchema,
  waterRequestSchema,
  weeklyQuerySchema,
  weeklySummaryOf,
  type CheckInResponse,
  type CheckInsResponse,
  type MeasurementsResponse,
  type StreaksResponse,
  type Water,
  type WaterResponse,
  type WeeklySummary,
  type WeeklySummaryResponse,
  type WeeksResponse,
  type WeightsResponse,
} from '@easyfit/shared';
import type { Store } from '../deps.ts';
import type { App } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { dateParam, readBody, readQuery } from '../validate.ts';

/** Almost three years of measuring every day. */
const MEASUREMENTS_LIMIT = 1000;
/** Enough for the rule about the same pain in 3 check-ins in a row (FR-3.14). */
const PAIN_CHECK_INS = 3;

/** That day's water. A new day starts at 0 with the goal the user chose last (P3-D-6). */
export async function waterOn(store: Store, date: string): Promise<Water> {
  const latest = await store.latestWater(date);
  return {
    glasses: latest?.date === date ? latest.glasses : 0,
    goalGlasses: latest?.goalGlasses ?? DEFAULT_WATER_GOAL,
  };
}

/** Progress can't be logged ahead. */
function checkNotAhead(date: string, today: string) {
  if (date > today) {
    throw new ApiFailure(422, 'DATE_TOO_FAR', "You can't log a day in the future.", {
      field: 'date',
    });
  }
}

async function summaryOf(store: Store, week: string): Promise<WeeklySummary> {
  const sunday = addDays(week, 6);
  const [foodDays, workouts, plan, weights, checkIns] = await Promise.all([
    store.foodDaysBetween(week, sunday),
    store.workoutsBetween(week, sunday),
    store.planOn(sunday),
    store.allWeights(),
    store.checkInsBetween(week, sunday),
  ]);
  const withTargets = await Promise.all(
    foodDays.map(async (day) => {
      const target = (await store.currentTarget(day.date)) ?? (await store.firstTarget());
      return { ...day, targetKcal: target?.kcal ?? null };
    }),
  );
  return weeklySummaryOf(week, {
    foodDays: withTargets,
    workoutsDone: workouts.filter((workout) => workout.finishedAt !== null).length,
    plan,
    weights,
    checkIns,
  });
}

export function progressRoutes(app: App) {
  // The phone draws the ranges and the trend itself (P3-D-8).
  app.get('/progress/weight', async (c) =>
    c.json<WeightsResponse>({ weights: await c.var.store.allWeights() }),
  );

  // ---- Check-ins -------------------------------------------------------------------------

  app.put('/check-ins/:date', async (c) => {
    const { today, ...answers } = await readBody(c, checkInRequestSchema);
    const date = dateParam(c);
    checkNotAhead(date, today);
    if (date < addDays(today, -CHECK_IN_DAYS_BACK)) {
      throw new ApiFailure(422, 'CHECK_IN_TOO_OLD', 'Only the last 7 days can be changed.', {
        field: 'date',
      });
    }
    const { store } = c.var;
    await store.saveCheckIn({ date, ...answers });
    const latest = await store.latestCheckIns(date, PAIN_CHECK_INS);
    const [checkIn] = latest;
    if (checkIn?.date !== date) throw new Error('The saved check-in is gone');
    return c.json<CheckInResponse>({ checkIn, seeDoctor: shouldSeeDoctor(latest) });
  });

  app.get('/check-ins', async (c) => {
    const { from, to } = readQuery(c, rangeQuerySchema);
    return c.json<CheckInsResponse>({ checkIns: await c.var.store.checkInsBetween(from, to) });
  });

  // ---- Measurements and water ------------------------------------------------------------

  const measurements = async (store: Store): Promise<MeasurementsResponse> => ({
    measurements: await store.measurements(MEASUREMENTS_LIMIT),
  });
  app.get('/measurements', async (c) =>
    c.json<MeasurementsResponse>(await measurements(c.var.store)),
  );
  app.post('/measurements', async (c) => {
    const { today, ...measurement } = await readBody(c, measurementRequestSchema);
    checkNotAhead(measurement.date, today);
    await c.var.store.saveMeasurement(measurement);
    return c.json<MeasurementsResponse>(await measurements(c.var.store));
  });

  app.put('/water/:date', async (c) => {
    const { today, ...water } = await readBody(c, waterRequestSchema);
    const date = dateParam(c);
    checkNotAhead(date, today);
    await c.var.store.saveWater(date, water);
    return c.json<WaterResponse>({ water });
  });

  // ---- Streaks and weekly summaries: worked out when asked, never stored -----------------

  app.get('/streaks', async (c) => {
    const { today } = readQuery(c, todayOnlyRequestSchema);
    const days = await c.var.store.activeDays();
    return c.json<StreaksResponse>({
      food: streakOf(days.food, today),
      checkIn: streakOf(days.checkIn, today),
    });
  });

  app.get('/summaries/weekly', async (c) => {
    const { today, week } = readQuery(c, weeklyQuerySchema);
    const { store } = c.var;
    if (week !== undefined) {
      return c.json<WeeklySummaryResponse>({ summary: await summaryOf(store, week) });
    }
    const { food, checkIn, workout } = await store.activeDays();
    const weeks = new Set([...food, ...checkIn, ...workout].map(mondayOf));
    const past = [...weeks].filter((monday) => monday < mondayOf(today));
    return c.json<WeeksResponse>({ weeks: past.sort().reverse() });
  });
}
