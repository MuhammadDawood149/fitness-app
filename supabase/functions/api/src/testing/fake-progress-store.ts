// The progress part of the in-memory stand-in for Supabase. The real queries and functions are
// tested in the database (10_progress) and over HTTP (integration/api.itest.ts).
import type { CheckIn, Measurement, Water } from '@easyfit/shared';
import { sumDays, type ProgressStore } from '../progress/progress-store.ts';
import type { UserData } from './fake-deps.ts';

export interface ProgressData {
  checkIns: CheckIn[];
  measurements: Measurement[];
  water: (Water & { date: string })[];
}

const copy = <T>(value: T): T => structuredClone(value);
const newestFirst = <T extends { date: string }>(rows: T[]) =>
  copy(rows).sort((a, b) => b.date.localeCompare(a.date));
const replaceDay = <T extends { date: string }>(rows: T[], row: T) => [
  ...rows.filter(({ date }) => date !== row.date),
  copy(row),
];

export function fakeProgressStore(user: UserData): ProgressStore {
  const { progress: data } = user;
  const entries = () =>
    user.food.entries.filter(({ deletedAt }) => deletedAt === null).map(({ entry }) => entry);
  return {
    allWeights: async () =>
      user.weights
        .map(({ entryDate, weightKg }) => ({ date: entryDate, weightKg }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    saveCheckIn: async (checkIn) => {
      data.checkIns = replaceDay(data.checkIns, checkIn);
    },
    checkInsBetween: async (from, to) =>
      newestFirst(data.checkIns).filter(({ date }) => date >= from && date <= to),
    latestCheckIns: async (onOrBefore, limit) =>
      newestFirst(data.checkIns)
        .filter(({ date }) => date <= onOrBefore)
        .slice(0, limit),
    measurements: async (limit) => newestFirst(data.measurements).slice(0, limit),
    saveMeasurement: async (measurement) => {
      data.measurements = replaceDay(data.measurements, measurement);
    },
    latestWater: async (onOrBefore) =>
      newestFirst(data.water).find(({ date }) => date <= onOrBefore) ?? null,
    saveWater: async (date, water) => {
      data.water = replaceDay(data.water, { date, ...water });
    },
    activeDays: async () => ({
      food: [...new Set(entries().map(({ date }) => date))],
      checkIn: data.checkIns.map(({ date }) => date),
      workout: user.workouts.workouts.filter((w) => w.finishedAt).map(({ date }) => date),
    }),
    foodDaysBetween: async (from, to) =>
      sumDays(entries().filter(({ date }) => date >= from && date <= to)),
    planOn: async (date) => {
      const { plan } = user.workouts;
      const createdOn = plan?.createdAt.slice(0, 10) ?? '';
      if (!plan || createdOn > date) return null;
      return { createdOn, weekdays: plan.days.map((day) => day.weekday) };
    },
  };
}
