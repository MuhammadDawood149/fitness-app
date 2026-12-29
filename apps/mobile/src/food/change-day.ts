import type { QueryClient } from '@tanstack/react-query';
import type { DayResponse } from '@easyfit/shared';
import { dayKey, RECENT } from './keys';

/** Changes a day on the phone; if that day was never loaded, it is loaded when needed. */
export async function changeDay(
  client: QueryClient,
  date: string,
  change: (day: DayResponse) => DayResponse,
) {
  const queryKey = dayKey(date);
  // An answer that was asked for before the change must not overwrite it.
  await client.cancelQueries({ queryKey });
  const wasFresh = (client.getQueryState(queryKey)?.dataUpdatedAt ?? 0) > 0;
  client.setQueryData<DayResponse>(queryKey, (day) => (day ? change(day) : day));
  // Only a copy from the phone so far (or nothing): the rest of the day must still be loaded.
  if (!wasFresh) void client.invalidateQueries({ queryKey });
  // The list on the screen shouldn't jump; it is fresh the next time it opens.
  void client.invalidateQueries({ queryKey: RECENT, refetchType: 'none' });
}
