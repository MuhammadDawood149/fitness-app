// Earlier workouts: reading, changing and deleting them (FR-2.20, FR-2.24). These need internet,
// except that a workout that isn't sent yet can be read from the phone.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { addDays } from '@easyfit/shared';
import type { Exercise, Workout, WorkoutDetailResponse } from '@easyfit/shared';
import { oneAtATime } from '@/food/offline';
import { api, ApiError } from '@/lib/api';
import { PAST, PROGRESS, WEEK } from './keys';
import { recordsOf } from './progress';
import type { WorkoutItem } from './workout';
import { dropFinished, useWorkouts } from './workouts';

const MINUTE = 60 * 1000;

/** The first day of the month before (-1) or after (1). */
export function otherMonth(first: string, step: 1 | -1): string {
  return `${addDays(first, step === 1 ? 31 : -1).slice(0, 7)}-01`;
}

/** The workouts of a month, newest first, also the ones that aren't sent yet. */
export function useMonth(first: string) {
  const { finished } = useWorkouts();
  const last = addDays(otherMonth(first, 1), -1);
  const query = useQuery({
    queryKey: [...PAST, 'month', first],
    queryFn: () => api.workouts(first, last),
    staleTime: 5 * MINUTE,
  });
  const waiting = finished
    .map((item) => item.workout)
    .filter(({ date }) => date >= first && date <= last);
  const sent = (query.data?.workouts ?? []).filter((w) => !waiting.some(({ id }) => id === w.id));
  const workouts = [...sent, ...waiting].sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
  );
  return { query, workouts, waitingIds: new Set(waiting.map(({ id }) => id)) };
}

/** One workout with its records. The records are only known for a workout that was sent. */
export function usePastWorkout(id: string) {
  const { userId, finished } = useWorkouts();
  const waiting = finished.find((item) => item.workout.id === id)?.workout;
  const query = useQuery({
    queryKey: [...PAST, 'workout', id],
    queryFn: () => api.workout(id),
    staleTime: 5 * MINUTE,
    enabled: userId !== null && !waiting,
  });
  const workout = waiting ?? query.data?.workout;
  const records =
    !waiting && query.data ? recordsOf(query.data.progressBefore, query.data.workout) : [];
  return { query, workout, records };
}

export const useExerciseHistory = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: [...PAST, 'exercise', id],
    queryFn: () => api.exerciseHistory(id),
    staleTime: 5 * MINUTE,
    enabled,
  });

/** An old workout can change every later hint and record, so all of them are asked for again. */
function askAgain(client: QueryClient, deletedId?: string) {
  void client.invalidateQueries({ queryKey: PROGRESS });
  void client.invalidateQueries({ queryKey: WEEK });
  void client.invalidateQueries({
    queryKey: PAST,
    predicate: ({ queryKey }) => deletedId === undefined || !queryKey.includes(deletedId),
  });
}

// Both wait their turn, so a workout that is being sent can't arrive after its change.
export function useSaveWorkout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (workout: Workout) =>
      oneAtATime(async () => {
        await api.saveWorkout(workout);
        // Shown until the backend's answer with the new records is there.
        client.setQueryData<WorkoutDetailResponse>([...PAST, 'workout', workout.id], (old) => ({
          workout,
          progressBefore: old?.progressBefore ?? [],
        }));
        dropFinished(workout.id);
      }),
    onSuccess: () => askAgain(client),
  });
}

export function useDeleteWorkout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      oneAtATime(async () => {
        await api.deleteWorkout(id).catch((error: unknown) => {
          // Never sent, or deleted before: then it only has to go from the phone.
          if (!(error instanceof ApiError && error.code === 'WORKOUT_NOT_FOUND')) throw error;
        });
        dropFinished(id);
      }),
    onSuccess: (_done, id) => askAgain(client, id),
  });
}

/** The sets of a workout, one exercise after another, in the order they were done. */
export function setsByExercise(workout: Workout): { exerciseId: string; sets: Workout['sets'] }[] {
  const sets = [...workout.sets].sort(
    (a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt) || a.setNumber - b.setNumber,
  );
  return [...new Set(sets.map((set) => set.exerciseId))].map((exerciseId) => ({
    exerciseId,
    sets: sets
      .filter((set) => set.exerciseId === exerciseId)
      .sort((a, b) => a.setNumber - b.setNumber),
  }));
}

/** A saved workout as exercises that can be changed. The plan's numbers aren't known any more. */
export function toItems(workout: Workout, library: ReadonlyMap<string, Exercise>): WorkoutItem[] {
  return setsByExercise(workout).map(({ exerciseId, sets }) => ({
    exerciseId,
    type:
      library.get(exerciseId)?.type ??
      (sets.some((set) => set.seconds !== null) ? 'timed' : 'bodyweight_reps'),
    ...{ sets: sets.length, repMin: 0, repMax: 0, restSeconds: 0 },
    rows: sets.map(({ id, weightKg, reps, seconds, completedAt }) => ({
      ...{ id, weightKg, reps, seconds, completedAt },
    })),
  }));
}

/** Puts the changes in the workout. On another date, its times move along. */
export function editedWorkout(
  workout: Workout,
  changes: { items: readonly WorkoutItem[]; date: string } & Pick<Workout, 'feel' | 'note'>,
): Workout {
  const { items, date, feel, note } = changes;
  const moved = Date.parse(date) - Date.parse(workout.date);
  const at = (moment: string) => new Date(Date.parse(moment) + moved).toISOString();
  const end = workout.finishedAt ?? workout.startedAt;
  return {
    ...workout,
    ...{ date, feel, note },
    startedAt: at(workout.startedAt),
    finishedAt: at(end),
    sets: items.flatMap(({ exerciseId, rows }) =>
      rows.map(({ completedAt, ...row }, i) => ({
        ...row,
        exerciseId,
        setNumber: i + 1,
        completedAt: at(completedAt ?? end),
      })),
    ),
  };
}
