// Changing a plan on the phone (FR-2.8, FR-2.10) and searching exercises (FR-2.2, T2-13).
import type { Exercise } from '@easyfit/shared';
import {
  closestDays,
  findExercises,
  move,
  newPlanExercise,
  setReps,
  setWeekday,
  swapExercise,
} from '@/gym/plan';

const exercise = (id: string, name: string, changes: Partial<Exercise> = {}): Exercise => ({
  id,
  name,
  isCustom: false,
  isHidden: false,
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  equipmentLevels: ['full_gym'],
  type: 'weight_reps',
  loadType: 'barbell',
  howTo: [],
  jointTags: [],
  ...changes,
});
const planned = { exerciseId: 'a', sets: 4, repMin: 6, repMax: 10, restSeconds: 120 };

it('moves an item, and leaves the ends alone', () => {
  expect(move(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
  expect(move(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
  expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  expect(move(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
});

it('never puts two workouts on one weekday: they swap', () => {
  const days = [{ weekday: 1 }, { weekday: 3 }, { weekday: null }, { weekday: null }];
  const weekdays = (index: number, weekday: number | null) =>
    setWeekday(days, index, weekday).map((day) => day.weekday);
  expect(weekdays(0, 3)).toEqual([3, 1, null, null]);
  expect(weekdays(0, 5)).toEqual([5, 3, null, null]);
  expect(weekdays(2, 1)).toEqual([null, 3, 1, null]);
  expect(weekdays(0, null)).toEqual([null, 3, null, null]); // the other empty days stay
});

it('keeps the rep range possible', () => {
  expect(setReps(planned, { repMin: 12 })).toMatchObject({ repMin: 12, repMax: 12 });
  expect(setReps(planned, { repMax: 5 })).toMatchObject({ repMin: 5, repMax: 5 });
  expect(setReps(planned, { repMin: 7 })).toMatchObject({ repMin: 7, repMax: 10 });
});

it('a swap keeps sets, reps and rest, unless reps become seconds', () => {
  const plank = exercise('p', 'Plank', { type: 'timed' });
  expect(swapExercise(planned, 'weight_reps', exercise('b', 'B'))).toEqual({
    ...planned,
    exerciseId: 'b',
  });
  expect(swapExercise(planned, 'weight_reps', plank)).toEqual(newPlanExercise(plank));
  expect(newPlanExercise(plank)).toMatchObject({ sets: 3, repMin: 20, repMax: 40 });
});

it('T2-13: finds by name, muscle and equipment, without hidden ones', () => {
  const all = [
    exercise('1', 'Barbell bench press'),
    exercise('2', 'Push-up', { equipmentLevels: ['full_gym', 'home_dumbbells', 'bodyweight'] }),
    exercise('3', 'Dumbbell floor press', { equipmentLevels: ['full_gym', 'home_dumbbells'] }),
    exercise('4', 'Dumbbell row', {
      primaryMuscle: 'back',
      equipmentLevels: ['full_gym', 'home_dumbbells'],
    }),
    exercise('5', 'Old press', { isHidden: true }),
  ];
  const find = (text: string, muscle: 'chest' | null, equipment: 'home_dumbbells' | null) =>
    findExercises(all, { text, muscle, equipment }).map((e) => e.id);
  expect(find('', 'chest', 'home_dumbbells')).toEqual(['2', '3']);
  expect(find(' PRESS ', null, null)).toEqual(['1', '3']);
  expect(find('press dumb', null, null)).toEqual(['3']);
});

it('offers the closest number of days there is a plan for (P2-D-3)', () => {
  const template = (daysPerWeek: number, equipment: 'full_gym' | 'bodyweight') => ({
    id: `${daysPerWeek}`,
    name: '',
    description: '',
    split: 'full_body' as const,
    level: 'beginner' as const,
    daysPerWeek,
    equipment,
  });
  const templates = [template(3, 'bodyweight'), template(4, 'bodyweight'), template(5, 'full_gym')];
  expect(closestDays(templates, 'bodyweight', 6)).toBe(4);
  expect(closestDays(templates, 'full_gym', 5)).toBe(5);
  expect(closestDays([], 'full_gym', 5)).toBe(5);
});
