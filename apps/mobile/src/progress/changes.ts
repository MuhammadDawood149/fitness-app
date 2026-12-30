// Saving weights, check-ins, measurements and water, also without internet (NFR-3.3). Everything
// goes the same way: it is written to the phone's encrypted database and shown at once, then
// sent. Without internet it is sent later. As with workouts, these are not in the query cache.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import type {
  CheckInsResponse,
  DayResponse,
  MeasurementsResponse,
  WeightsResponse,
} from '@easyfit/shared';
import { useAuth } from '@/auth/AuthProvider';
import { changeDay } from '@/food/change-day';
import { isRefusal, oneAtATime, useKeepSending } from '@/food/offline';
import { putChange, readChanges, removeChange } from '@/food/phone-copy';
import { api, ApiError } from '@/lib/api';
import { changeId, newestFirst, oldestFirst, withDay } from './change';
import type { Change, ChangeOf } from './change';
import { CHECK_INS, MEASUREMENTS, STREAKS, WEEKS, WEIGHTS } from './keys';

/** `userId` is null while the changes are being read from the phone. */
type State = { userId: string | null; changes: Change[] };
const EMPTY: State = { userId: null, changes: [] };

let state = EMPTY;
const listeners = new Set<() => void>();
function set(change: Partial<State>) {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
/** What isn't sent yet. */
export const useChanges = () => useSyncExternalStore(subscribe, () => state.changes);

export function useChangesOf<K extends Change['kind']>(kind: K): ChangeOf<K>[] {
  return useChanges().filter((change): change is ChangeOf<K> => change.kind === kind);
}

function keep(change: Change) {
  const id = changeId(change);
  set({ changes: [...state.changes.filter((other) => changeId(other) !== id), change] });
  // If the phone can't write it, it is still shown and sent while the app is open.
  if (state.userId) void putChange(state.userId, id, change).catch(() => undefined);
}

export function dropChange(change: Pick<Change, 'kind' | 'date'>) {
  const id = changeId(change);
  set({ changes: state.changes.filter((other) => changeId(other) !== id) });
  if (state.userId) void removeChange(state.userId, id).catch(() => undefined);
}

/** Changes a list in the cache, and asks for it again: a day may have changed elsewhere too. */
async function update<T>(client: QueryClient, queryKey: QueryKey, change: (old: T) => T) {
  // An answer that was asked for before the change must not overwrite it.
  await client.cancelQueries({ queryKey });
  client.setQueryData<T>(queryKey, (old) => old && change(old));
  void client.invalidateQueries({ queryKey });
}

async function send(client: QueryClient, change: Change) {
  const { kind, date, body } = change;
  if (kind === 'weight') {
    await api.saveWeight(body.weightKg, body.replaceTarget, date);
    await update<WeightsResponse>(client, WEIGHTS, ({ weights }) => ({
      weights: oldestFirst(withDay(weights, { date, weightKg: body.weightKg })),
    }));
    void client.invalidateQueries({ queryKey: ['me'] }); // the target may be a new one
  } else if (kind === 'checkIn') {
    const { checkIn } = await api.saveCheckIn(date, body);
    await update<CheckInsResponse>(client, CHECK_INS, ({ checkIns }) => ({
      checkIns: newestFirst(withDay(checkIns, checkIn)),
    }));
    await changeDay(client, date, (day: DayResponse) => ({ ...day, checkedIn: true }));
    void client.invalidateQueries({ queryKey: STREAKS });
  } else if (kind === 'measurement') {
    const answer = await api.saveMeasurement(body);
    await update<MeasurementsResponse>(client, MEASUREMENTS, () => answer);
  } else {
    const { water } = await api.saveWater(date, body);
    await changeDay(client, date, (day: DayResponse) => ({ ...day, water }));
  }
  void client.invalidateQueries({ queryKey: WEEKS });
  void client.invalidateQueries({ queryKey: ['progress', 'week'] });
}

const isRefused = (error: unknown) =>
  isRefusal(error) || (error instanceof ApiError && error.code === 'CHECK_IN_TOO_OLD');
const mustAsk = (error: unknown) =>
  error instanceof ApiError && error.code === 'CUSTOM_TARGET_MUST_BE_REPLACED';

/** Sends what is waiting. Stops at the first sign that there is no internet. */
function sendChanges(client: QueryClient, stillHere: () => boolean) {
  return oneAtATime(async () => {
    for (const change of state.changes) {
      // Skips those that were changed again while an earlier one was sent.
      if (change.problem || !state.changes.includes(change)) continue;
      if (!stillHere()) return;
      try {
        await send(client, change);
        // Not if it was changed in the meantime: then the newer one is sent too.
        if (stillHere() && state.changes.includes(change)) dropChange(change);
      } catch (error) {
        const problem = mustAsk(error) ? 'askTarget' : isRefused(error) ? 'refused' : null;
        if (!problem) return;
        // Never dropped silently: Home tells the user (P3-D-3).
        if (stillHere() && state.changes.includes(change)) keep({ ...change, problem });
      }
    }
  });
}

/** Saves something about a day. It is on the screen at once. */
export function useSaveChange() {
  const client = useQueryClient();
  return useCallback(
    (change: Change) => {
      const { userId } = state;
      keep(change);
      void sendChanges(client, () => state.userId === userId);
    },
    [client],
  );
}

/** Reads what isn't sent yet and sends it. Used once, in the root layout. */
export function useKeepChanges(ready: boolean) {
  const userId = useAuth().session?.user.id;
  const active = ready ? userId : undefined;
  const client = useQueryClient();

  useEffect(() => {
    if (!active) return;
    let here = true;
    void readChanges(active).then((changes) => {
      if (here) set({ userId: active, changes });
    });
    return () => {
      here = false;
      set(EMPTY);
    };
  }, [active]);

  const waiting = useChanges().some((change) => !change.problem);
  useKeepSending(
    useCallback((stillHere) => sendChanges(client, stillHere), [client]),
    waiting,
  );
}
