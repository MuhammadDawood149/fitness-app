// The workout that is going on, and finished ones until the backend has them (FR-2.19, NFR-2.2,
// NFR-2.3). Every change is written to the phone's encrypted database right away. They are not in
// the query cache, because that one updates the screen a moment later (as with the plan's draft).
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import type { ExerciseProgress, Workout } from '@easyfit/shared';
import { useAuth } from '@/auth/AuthProvider';
import { isRefusal, oneAtATime, useKeepSending } from '@/food/offline';
import { putWorkout, readWorkouts, removeWorkout } from '@/food/phone-copy';
import type { SavedProgress, SavedWeek } from '@/food/phone-copy';
import { api } from '@/lib/api';
import { PAST, PROGRESS, WEEK } from './keys';
import { progressWith, recordsOf } from './progress';
import type { ExerciseRecord } from './progress';
import { finishedWorkout } from './workout';
import type { Finished, KeptWorkout, Ongoing } from './workout';

type State = {
  /** Whose workouts these are. Null while they are being read. */
  userId: string | null;
  ongoing: Ongoing | null;
  finished: Finished[];
  /** The last change could not be written to the phone. */
  unsaved: boolean;
  /** The workout that was just finished, for its summary. */
  summary: { workout: Workout; records: ExerciseRecord[] } | null;
};
const EMPTY: State = { userId: null, ongoing: null, finished: [], unsaved: false, summary: null };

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
export const useWorkouts = () => useSyncExternalStore(subscribe, () => state);

function write(id: string, item: KeptWorkout) {
  if (!state.userId) return;
  putWorkout(state.userId, id, item).then(
    () => state.unsaved && set({ unsaved: false }),
    () => set({ unsaved: true }),
  );
}

export function startWorkout(workout: Ongoing) {
  set({ ongoing: workout, summary: null });
  write(workout.id, workout);
}

export function changeWorkout(change: (workout: Ongoing) => Ongoing) {
  if (!state.ongoing) return;
  const ongoing = change(state.ongoing);
  set({ ongoing });
  write(ongoing.id, ongoing);
}

/** Throws the workout that is going on away. */
export function discardWorkout() {
  if (!state.ongoing) return;
  void removeWorkout(state.ongoing.id).catch(() => undefined);
  set({ ongoing: null });
}

/** `before`: the progress without this workout, to find the records. */
export function finishWorkout(before: readonly ExerciseProgress[]) {
  if (!state.ongoing) return;
  const workout = finishedWorkout(state.ongoing);
  set({ ongoing: null, summary: { workout, records: recordsOf(before, workout) } });
  keepFinished(workout);
}

/** Keeps a finished workout until it is sent; also to send a change of one again. */
export function keepFinished(workout: Workout, refused = false) {
  const item: Finished = { kind: 'finished', workout, refused };
  const others = state.finished.filter((other) => other.workout.id !== workout.id);
  set({ finished: [...others, item] });
  write(workout.id, item);
}

export function dropFinished(id: string) {
  set({ finished: state.finished.filter((item) => item.workout.id !== id) });
  void removeWorkout(id).catch(() => undefined);
}

/** Sends the finished workouts. Stops at the first sign that there is no internet. */
function sendWorkouts(client: QueryClient, stillHere: () => boolean) {
  return oneAtATime(async () => {
    for (const item of state.finished) {
      if (item.refused) continue;
      if (!stillHere()) return;
      const { workout } = item;
      try {
        await api.saveWorkout(workout);
        if (!stillHere()) return; // it is sent again next time, which does no harm
        client.setQueryData<SavedProgress>(
          PROGRESS,
          (old) => old && { ...old, progress: progressWith(old.progress, workout) },
        );
        client.setQueryData<SavedWeek>(
          WEEK,
          (old) =>
            old && {
              ...old,
              workouts: [...old.workouts.filter(({ id }) => id !== workout.id), workout],
            },
        );
        // An answer that is on its way may be from before this workout was saved.
        for (const queryKey of [PROGRESS, WEEK])
          if (client.isFetching({ queryKey }) > 0) void client.invalidateQueries({ queryKey });
        void client.invalidateQueries({ queryKey: PAST });
        // It may have been changed in the meantime; then it is sent again.
        if (state.finished.includes(item)) dropFinished(workout.id);
      } catch (error) {
        if (!isRefusal(error)) return;
        // Never dropped silently: the Gym screen tells the user.
        if (stillHere() && state.finished.includes(item)) keepFinished(workout, true);
      }
    }
  });
}

/** Reads the workouts from the phone and sends the finished ones. Used once, in the root layout. */
export function useKeepWorkouts(ready: boolean) {
  const userId = useAuth().session?.user.id;
  const active = ready ? userId : undefined;
  const client = useQueryClient();

  useEffect(() => {
    if (!active) return;
    let here = true;
    void readWorkouts(active).then((kept) => {
      if (!here) return;
      set({
        ...EMPTY,
        userId: active,
        ongoing: kept.find((item) => item.kind === 'ongoing') ?? null,
        finished: kept
          .filter((item) => item.kind === 'finished')
          .sort((a, b) => Date.parse(a.workout.startedAt) - Date.parse(b.workout.startedAt)),
      });
    });
    return () => {
      here = false;
      set(EMPTY);
    };
  }, [active]);

  const { finished } = useWorkouts();
  useKeepSending(
    useCallback((stillHere) => sendWorkouts(client, stillHere), [client]),
    finished.some((item) => !item.refused),
  );
}
