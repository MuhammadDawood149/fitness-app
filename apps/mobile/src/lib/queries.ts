// Data loaded from the backend, cached by TanStack Query so screens share one copy.
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@easyfit/shared';
import { useAuth } from '@/auth/AuthProvider';
import { api } from './api';

export function createQueryClient() {
  // No automatic retries: a failed load shows a "Try again" button instead (D-43).
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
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
