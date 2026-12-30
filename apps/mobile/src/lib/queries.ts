// Data loaded from the backend, cached by TanStack Query so screens share one copy.
import { useEffect } from 'react';
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@easyfit/shared';
import { useAuth } from '@/auth/AuthProvider';
import { FAVOURITES, MINE, RECENT, SYSTEM, WAITING } from '@/food/keys';
import { EXERCISES, PLAN, PROGRESS, WEEK } from '@/gym/keys';
import { CHECK_INS, MEASUREMENTS, STREAKS, WEIGHTS } from '@/progress/keys';
import { api } from './api';
import { forgetSavedMe, readSavedMe, saveMe } from './saved-me';

export function createQueryClient() {
  // No automatic retries: a failed load shows a "Try again" button instead (D-43).
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // The food diary and the plan stay in memory while the app is open: without internet it can't be loaded
  // again (NFR-1.4). Search results are still forgotten after a while.
  for (const queryKey of [
    ['suggestions'],
    ...[['day'], RECENT, FAVOURITES, MINE, SYSTEM, WAITING],
    ...[EXERCISES, PLAN, PROGRESS, WEEK],
    ...[WEIGHTS, CHECK_INS, MEASUREMENTS, STREAKS],
  ])
    client.setQueryDefaults(queryKey, { gcTime: Infinity });
  return client;
}

/** The cache key for the signed-in user's /me, so two accounts on one phone never mix. */
export function useMeKey() {
  const { session } = useAuth();
  return ['me', session?.user.id ?? null] as const;
}

/** Everything about the signed-in user: profile, weight, gym answers, target, onboarding step. */
export function useMe() {
  const { session } = useAuth();
  const key = useMeKey();
  return useQuery({ queryKey: key, queryFn: api.me, enabled: session !== null });
}

/**
 * Keeps a copy of /me on the phone so Home opens without waiting for the backend (NFR-0.2, D-57).
 * The fresh answer replaces it as soon as it arrives. Only finished users are saved: during
 * onboarding the step must come from the backend. Used once, in the root layout.
 */
export function useSavedMe() {
  const { loading, session } = useAuth();
  const userId = session?.user.id;
  const client = useQueryClient();
  const { data, dataUpdatedAt } = useMe();

  useEffect(() => {
    if (!userId) return;
    void readSavedMe(userId).then((saved) => {
      const key = ['me', userId];
      // updatedAt 0 marks it as old, so it is never mistaken for a fresh answer.
      if (saved && client.getQueryState(key) && client.getQueryData(key) === undefined)
        client.setQueryData(key, saved, { updatedAt: 0 });
    });
  }, [userId, client]);

  useEffect(() => {
    if (userId && data?.onboarding.completed && dataUpdatedAt > 0) void saveMe(userId, data);
  }, [userId, data, dataUpdatedAt]);

  useEffect(() => {
    if (!loading && !userId) void forgetSavedMe();
  }, [loading, userId]);
}

/** Changes the cached /me straight away (before the backend is asked again). */
export function useUpdateMe() {
  const client = useQueryClient();
  const key = useMeKey();
  return {
    set: (change: (me: MeResponse) => MeResponse) =>
      client.setQueryData<MeResponse>(key, (me) => (me ? change(me) : me)),
    refresh: () => client.invalidateQueries({ queryKey: key }),
  };
}
