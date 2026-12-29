// A workout while it is going on, as plain data (FR-2.13 to FR-2.19). Every function gives back a
// new one and leaves the old one as it was.
import { uuid } from 'expo';
import { z } from 'zod';
import { exerciseTypeSchema, loggedSetSchema, workoutSchema } from '@easyfit/shared';
import type {
  Exercise,
  ExerciseType,
  LoggedSet,
  Plan,
  PlanExercise,
  SetNumbers,
  Workout,
} from '@easyfit/shared';
import { newPlanExercise, removeAt, replaceAt, swapExercise } from './plan';

/** The most sets of one exercise in a workout (P2-D-16). */
const MAX_SETS = 30;

/** A set that is planned, or done if it has a time. */
const setRowSchema = loggedSetSchema
  .pick({ id: true, weightKg: true, reps: true, seconds: true })
  .extend({ completedAt: loggedSetSchema.shape.completedAt.nullable() });
export type SetRow = z.infer<typeof setRowSchema>;

const itemSchema = z.object({
  exerciseId: z.uuid(),
  type: exerciseTypeSchema,
  sets: z.number(),
  repMin: z.number(),
  repMax: z.number(),
  restSeconds: z.number(),
  rows: z.array(setRowSchema),
});
export type WorkoutItem = z.infer<typeof itemSchema>;

const ongoingSchema = workoutSchema
  .pick({ id: true, planDayId: true, name: true, date: true, startedAt: true })
  .extend({
    kind: z.literal('ongoing'),
    items: z.array(itemSchema),
    /** The exercise that is shown. */
    current: z.number(),
    /** When the rest is over, in milliseconds; it may be in the past. */
    restEndsAt: z.number().nullable(),
  });
export type Ongoing = z.infer<typeof ongoingSchema>;

const finishedSchema = z.object({
  kind: z.literal('finished'),
  workout: workoutSchema,
  /** The backend said no; sending it again won't help. */
  refused: z.boolean(),
});
export type Finished = z.infer<typeof finishedSchema>;

/** What is kept in the phone's database. */
export const keptWorkoutSchema = z.discriminatedUnion('kind', [ongoingSchema, finishedSchema]);
export type KeptWorkout = z.infer<typeof keptWorkoutSchema>;

/** The sets of the last time an exercise was done; empty if never. */
export type LastSets = (exerciseId: string) => readonly SetNumbers[];

function newRow(type: ExerciseType, repMin: number, numbers: SetNumbers | undefined): SetRow {
  const timed = type === 'timed';
  return {
    id: uuid.v4(),
    weightKg: timed ? null : (numbers?.weightKg ?? null),
    reps: timed ? null : (numbers?.reps ?? repMin),
    seconds: timed ? (numbers?.seconds ?? repMin) : null,
    completedAt: null,
  };
}

/** An exercise with its sets, filled in with last time's numbers (FR-2.13, FR-2.14). */
function newItem(
  { exerciseId, sets, repMin, repMax, restSeconds }: PlanExercise,
  type: ExerciseType,
  last: readonly SetNumbers[],
): WorkoutItem {
  const rows = Array.from({ length: sets }, (_, i) =>
    newRow(type, repMin, last[i] ?? last[last.length - 1]),
  );
  return { exerciseId, type, sets, repMin, repMax, restSeconds, rows };
}

export function newWorkout(
  day: Plan['days'][number],
  library: ReadonlyMap<string, Exercise>,
  last: LastSets,
  date: string,
): Ongoing {
  return {
    kind: 'ongoing',
    id: uuid.v4(),
    planDayId: day.id,
    name: day.name,
    date,
    startedAt: new Date().toISOString(),
    items: day.exercises.flatMap((planned) => {
      const exercise = library.get(planned.exerciseId);
      return exercise ? [newItem(planned, exercise.type, last(exercise.id))] : [];
    }),
    current: 0,
    restEndsAt: null,
  };
}

/** Can this set be confirmed? A weight exercise needs its weight. */
export function isComplete(type: ExerciseType, row: SetRow): boolean {
  if (type === 'timed') return row.seconds !== null;
  return row.reps !== null && (type !== 'weight_reps' || row.weightKg !== null);
}

export const doneRows = (item: WorkoutItem) => item.rows.filter((row) => row.completedAt !== null);
export const isDone = (item: WorkoutItem) =>
  item.rows.length > 0 && item.rows.every((row) => row.completedAt !== null);

export const changeItem = (
  workout: Ongoing,
  index: number,
  change: (item: WorkoutItem) => WorkoutItem,
): Ongoing => ({
  ...workout,
  items: workout.items.map((item, i) => (i === index ? change(item) : item)),
});

/** Changes numbers of a set. The next sets follow if they had the same weight. */
export function changeRow(
  item: WorkoutItem,
  index: number,
  change: Partial<SetNumbers>,
): WorkoutItem {
  const old = item.rows[index];
  if (!old) return item;
  const { weightKg } = change;
  const rows = item.rows.map((row, i) => {
    if (i === index) return { ...row, ...change };
    const follows = i > index && row.completedAt === null && row.weightKg === old.weightKg;
    return weightKg !== undefined && follows ? { ...row, weightKg } : row;
  });
  return { ...item, rows };
}

/** Confirms a set, or opens it again to change it. Confirming starts the rest (FR-2.17). */
export function toggleRow(workout: Ongoing, itemIndex: number, rowIndex: number): Ongoing {
  const item = workout.items[itemIndex];
  const row = item?.rows[rowIndex];
  if (!item || !row) return workout;
  if (row.completedAt === null && !isComplete(item.type, row)) return workout;
  const now = Date.now();
  const completedAt = row.completedAt === null ? new Date(now).toISOString() : null;
  const next = changeItem(workout, itemIndex, (old) => ({
    ...old,
    rows: replaceAt(old.rows, rowIndex, { ...row, completedAt }),
  }));
  const rests = completedAt !== null && item.restSeconds > 0 && !next.items.every(isDone);
  return { ...next, restEndsAt: rests ? now + item.restSeconds * 1000 : null };
}

export const canAddRow = (workout: Ongoing, { exerciseId }: WorkoutItem) =>
  workout.items
    .filter((item) => item.exerciseId === exerciseId)
    .reduce((sum, item) => sum + item.rows.length, 0) < MAX_SETS;

/** One more set, with the numbers of the last one. */
export const addRow = (item: WorkoutItem): WorkoutItem => ({
  ...item,
  rows: [...item.rows, newRow(item.type, item.repMin, item.rows[item.rows.length - 1])],
});

/** Takes the last set away, unless it is done. */
export const removeRow = (item: WorkoutItem): WorkoutItem =>
  item.rows[item.rows.length - 1]?.completedAt === null
    ? { ...item, rows: item.rows.slice(0, -1) }
    : item;

/** One more exercise at the end, and shows it. */
export const addItem = (workout: Ongoing, exercise: Exercise, last: LastSets): Ongoing => ({
  ...workout,
  items: [...workout.items, newItem(newPlanExercise(exercise), exercise.type, last(exercise.id))],
  current: workout.items.length,
});

export function removeItem(workout: Ongoing, index: number): Ongoing {
  const items = removeAt(workout.items, index);
  return { ...workout, items, current: Math.max(0, Math.min(workout.current, items.length - 1)) };
}

/** Another exercise for the sets that aren't done yet. Sets that are done stay (NFR-2.3). */
export function swapItem(
  workout: Ongoing,
  index: number,
  exercise: Exercise,
  last: LastSets,
): Ongoing {
  const old = workout.items[index];
  if (!old) return workout;
  const done = doneRows(old);
  const planned = swapExercise(old, old.type, exercise);
  const next = newItem(planned, exercise.type, last(exercise.id));
  if (done.length === 0) return { ...workout, items: replaceAt(workout.items, index, next) };
  const left = Math.max(1, old.rows.length - done.length);
  const items = [...workout.items];
  items.splice(index, 1, { ...old, rows: done }, { ...next, rows: next.rows.slice(0, left) });
  return { ...workout, items, current: index + 1 };
}

const FORGOTTEN_MS = 60 * 60 * 1000;

/**
 * The finished workout, with only the sets that were done. If the user forgot to finish it, it
 * ended with the last set.
 */
export function finishedWorkout(workout: Ongoing, now = Date.now()): Workout {
  const counts = new Map<string, number>();
  const sets = workout.items.flatMap(({ exerciseId, rows }) =>
    rows.flatMap(({ completedAt, ...row }): LoggedSet[] => {
      if (completedAt === null) return [];
      const setNumber = (counts.get(exerciseId) ?? 0) + 1;
      counts.set(exerciseId, setNumber);
      return [{ ...row, completedAt, exerciseId, setNumber }];
    }),
  );
  const lastSet = Math.max(0, ...sets.map((set) => Date.parse(set.completedAt)));
  const end = lastSet > 0 && now - lastSet > FORGOTTEN_MS ? lastSet : now;
  const { id, planDayId, name, date, startedAt } = workout;
  return {
    ...{ id, planDayId, name, date, startedAt },
    // The phone's clock may have been set back.
    finishedAt: new Date(Math.max(end, Date.parse(startedAt))).toISOString(),
    note: null,
    feel: null,
    sets,
  };
}
