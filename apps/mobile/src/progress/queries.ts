// Progress as the screens show it: the backend's answer, or the copy on the phone, together with
// what isn't sent yet.
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { addDays, trendOf, trendOn, weeklyChange } from '@easyfit/shared';
import type { CheckIn, DayResponse, DayWeight } from '@easyfit/shared';
import { api } from '@/lib/api';
import { newestFirst, oldestFirst, withDay } from './change';
import { useChangesOf } from './changes';
import { CHECK_INS, MEASUREMENTS, STREAKS, weekKey, WEEKS, WEIGHTS } from './keys';

const MINUTE = 60 * 1000;
/** Enough earlier check-ins to notice a pain that stays (FR-3.14). */
export const CHECK_IN_DAYS = 60;

export function useWeights() {
  const query = useQuery({ queryKey: WEIGHTS, queryFn: api.weights, staleTime: MINUTE });
  const waiting = useChangesOf('weight').filter(({ problem }) => problem !== 'refused');
  const saved = query.data?.weights ?? [];
  const weights = oldestFirst(
    waiting.reduce<DayWeight[]>(
      (all, { date, body }) => withDay(all, { date, weightKg: body.weightKg }),
      saved,
    ),
  );
  return { query, weights };
}

/** The trend, its value now and its change in 7 days (section 3.1). */
export function useTrend(today: string) {
  const { query, weights } = useWeights();
  const trend = trendOf(weights);
  return {
    query,
    weights,
    trend,
    nowKg: trendOn(trend, today),
    changeKg: weeklyChange(trend, today),
  };
}

/** The check-ins of the last weeks, newest first. */
export function useCheckIns(today: string) {
  const query = useQuery({
    queryKey: CHECK_INS,
    queryFn: () => api.checkIns(addDays(today, -CHECK_IN_DAYS), today),
    staleTime: MINUTE,
  });
  const waiting = useChangesOf('checkIn').filter(({ problem }) => !problem);
  const checkIns = newestFirst(
    waiting.reduce<CheckIn[]>(
      (all, { date, body }) => withDay(all, { date, ...body }),
      query.data?.checkIns ?? [],
    ),
  );
  return { query, checkIns };
}

/** Newest first. */
export function useMeasurements() {
  const query = useQuery({
    queryKey: MEASUREMENTS,
    queryFn: api.measurements,
    staleTime: MINUTE,
  });
  const waiting = useChangesOf('measurement').filter(({ problem }) => !problem);
  const measurements = newestFirst(
    waiting.reduce((all, { body }) => withDay(all, body), query.data?.measurements ?? []),
  );
  return { query, measurements };
}

/** The water and check-in of a day, with what isn't sent yet. */
export function useDayProgress(day: DayResponse | undefined) {
  const water = useChangesOf('water').find(({ date }) => date === day?.date);
  const checkIn = useChangesOf('checkIn').find(({ date }) => date === day?.date);
  return useMemo(
    () =>
      day && {
        water: water && !water.problem ? water.body : day.water,
        checkedIn: day.checkedIn || (checkIn !== undefined && !checkIn.problem),
      },
    [day, water, checkIn],
  );
}

export const useStreaks = () => useQuery({ queryKey: STREAKS, queryFn: api.streaks });
/** The past weeks with something in them, newest first. */
export const useWeeks = (enabled = true) =>
  useQuery({ queryKey: WEEKS, queryFn: api.weeks, enabled });
export const useWeekSummary = (monday: string | undefined) =>
  useQuery({
    queryKey: weekKey(monday ?? ''),
    queryFn: () => api.weekSummary(monday ?? ''),
    enabled: monday !== undefined,
  });
