// Suggestions from the backend, and the answers to them. Every answer sends back everything the
// screens show (P5-D-6). They are not kept on the phone: without internet there are none.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SuggestionsResponse, WatchedFood } from '@easyfit/shared';
import { PLAN } from '@/gym/keys';
import { loadPlan } from '@/gym/queries';
import { api } from '@/lib/api';
import { useToday } from '@/lib/dates';
import { useUpdateMe } from '@/lib/queries';

const HALF_HOUR = 30 * 60 * 1000;
export const SUGGESTIONS = ['suggestions'];

/** Asks for the daily run (FR-5.1). The backend only does it once a day; later it just answers. */
export function useSuggestions(enabled = true) {
  const today = useToday();
  return useQuery({
    queryKey: [...SUGGESTIONS, today],
    queryFn: api.runSuggestions,
    staleTime: HALF_HOUR,
    enabled,
  });
}

/** Is the user keeping an eye on this food? Without asking the backend. */
export function useWatchedFood(foodId: string): WatchedFood | undefined {
  return useSuggestions(false).data?.watched.find((food) => food.foodId === foodId);
}

/** One change, such as approving. The plan and the target may be different after it. */
export function useSuggestionChange<T>(send: (value: T) => Promise<SuggestionsResponse>) {
  const client = useQueryClient();
  const today = useToday();
  const me = useUpdateMe();
  return useMutation({
    mutationFn: send,
    onSuccess: (answer) => {
      client.setQueryData([...SUGGESTIONS, today], answer);
      // Not awaited: the answer is saved, also if the internet stops now.
      void me.refresh();
      if (client.getQueryData(PLAN))
        void client.prefetchQuery({ queryKey: PLAN, queryFn: loadPlan });
    },
    // Something is different from what the screen shows, such as an answer from another phone.
    onError: () => void client.invalidateQueries({ queryKey: SUGGESTIONS }),
  });
}
