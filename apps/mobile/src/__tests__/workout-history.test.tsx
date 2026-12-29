// Earlier workouts: looking at them, changing and deleting them, and the history of an exercise
// with its chart (FR-2.20, FR-2.21, FR-2.23, FR-2.24).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import { addDays, bestsOf } from '@easyfit/shared';
import type { Exercise, Workout } from '@easyfit/shared';
import { forgetUser, putWorkout, readWorkouts } from '@/food/phone-copy';
import { editedWorkout, otherMonth, toItems } from '@/gym/past';
import { localToday } from '@/lib/dates';
import { api, ApiError } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite'));

const USER = 'user-1';
const today = localToday();
const id = (n: number) => `4000000${n}-0000-4000-8000-000000000000`;
const exercise = (n: number, name: string, type: Exercise['type']): Exercise => ({
  id: id(n),
  name,
  isCustom: false,
  isHidden: false,
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  equipmentLevels: ['full_gym'],
  type,
  loadType: type === 'timed' ? 'bodyweight' : 'barbell',
  howTo: ['Push.'],
  jointTags: [],
});
const library = [exercise(1, 'Bench press', 'weight_reps'), exercise(4, 'Plank', 'timed')];
const at0 = `${today}T10:00:00.000Z`;
const set = (n: number, changes: Partial<Workout['sets'][number]> = {}) => ({
  id: `6000000${n}-0000-4000-8000-000000000000`,
  exerciseId: id(1),
  setNumber: n,
  completedAt: `${today}T10:0${n}:00.000Z`,
  weightKg: 60,
  reps: 5,
  seconds: null,
  ...changes,
});
const workout: Workout = {
  id: id(9),
  planDayId: null,
  name: 'Push day',
  date: today,
  startedAt: at0,
  finishedAt: `${today}T10:45:00.000Z`,
  note: 'Slept well',
  feel: 4,
  sets: [
    set(1),
    set(2),
    set(3, { exerciseId: id(4), setNumber: 1, weightKg: null, reps: null, seconds: 30 }),
  ],
};
const before = {
  exerciseId: id(1),
  lastDate: '2026-01-02',
  last: [{ weightKg: 50, reps: 5, seconds: null }],
  secondLast: [],
  bests: bestsOf([{ weightKg: 50, reps: 5, seconds: null }]),
};

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const seen = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

async function open(path: string) {
  await renderApp();
  await at('/home');
  await seen('Breakfast');
  await wait(50);
  await act(() => router.push(path as never));
}
async function openWorkout() {
  await open('/workout-history');
  await seen('Push day');
  await press(/^Push day/);
  await at('/past-workout');
  await seen('60 kg × 5, 60 kg × 5');
}

beforeEach(async () => {
  await forgetUser(USER);
  jest.clearAllMocks();
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
  api.exercises.mockResolvedValue({ exercises: library });
  api.exerciseProgress.mockResolvedValue({ progress: [before] });
  api.workouts.mockResolvedValue({ workouts: [workout] });
  api.workout.mockResolvedValue({ workout, progressBefore: [before] });
  api.saveWorkout.mockImplementation((saved) => Promise.resolve({ workout: saved }));
  api.deleteWorkout.mockResolvedValue({ done: true });
});

it('lists the workouts of a month and goes to the month before', async () => {
  await renderApp();
  await at('/home');
  await seen('Breakfast');
  await fireEvent.press(screen.getByRole('tab', { name: 'Gym' }));
  await press('Workout history');
  await at('/workout-history');
  await seen('Push day');
  const first = `${today.slice(0, 7)}-01`;
  expect(api.workouts).toHaveBeenCalledWith(first, addDays(otherMonth(first, 1), -1));
  expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();

  api.workouts.mockResolvedValue({ workouts: [] });
  await press('Previous month');
  await seen('No workouts in this month.');
  expect(api.workouts).toHaveBeenLastCalledWith(otherMonth(first, -1), addDays(first, -1));
});

it('shows one workout with its numbers, records, rating and note', async () => {
  await openWorkout();
  await seen('45 min');
  await seen('600 kg');
  await seen('30 s');
  await seen('Bench press: about 70 kg for 1 rep');
  await seen('It felt: Good');
  await seen('Slept well');
});

it('changes sets, date, rating and note, and asks for new hints (FR-2.20, FR-2.21)', async () => {
  await openWorkout();
  await press('Edit workout');
  await at('/edit-workout');
  await fireEvent.changeText(screen.getByLabelText('Set 1: Weight (kg)'), '');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Set 1: Weight (kg)'), '62.5');
  await press('Remove last set of Plank');
  await press('Add a set to Bench press');
  expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled(); // not in the future
  await press('Previous day');
  await fireEvent.press(screen.getByRole('radio', { name: 'Hard' }));
  await fireEvent.changeText(screen.getByLabelText('Note (optional)'), ' ');
  api.exerciseProgress.mockClear();
  await press('Save changes');
  await at('/past-workout');

  const sent = api.saveWorkout.mock.calls[0]?.[0] as Workout;
  const yesterday = addDays(today, -1);
  expect(sent).toMatchObject({
    ...{ id: workout.id, name: 'Push day', date: yesterday, feel: 2, note: null },
    startedAt: `${yesterday}T10:00:00.000Z`,
    finishedAt: `${yesterday}T10:45:00.000Z`,
  });
  expect(sent.sets.map((s) => [s.setNumber, s.weightKg, s.reps])).toEqual([
    [1, 62.5, 5],
    [2, 60, 5],
    [3, 60, 5],
  ]);
  await waitFor(() => expect(api.exerciseProgress).toHaveBeenCalled());
});

it('keeps the changes on the screen when there is no internet', async () => {
  await openWorkout();
  await press('Edit workout');
  await at('/edit-workout');
  await fireEvent.changeText(screen.getByLabelText('Set 1: Reps'), '8');
  api.saveWorkout.mockRejectedValue(new ApiError(0, 'NETWORK', 'offline'));
  await press('Save changes');
  await seen(/^Can't reach EasyFit/);
  expect(screen.getByLabelText('Set 1: Reps').props.value).toBe('8');
});

it('asks before deleting, and deletes', async () => {
  await openWorkout();
  await press('Delete this workout');
  await press('Keep it');
  expect(api.deleteWorkout).not.toHaveBeenCalled();
  await press('Delete this workout');
  api.workouts.mockResolvedValue({ workouts: [] });
  await press('Yes, delete it');
  await at('/workout-history');
  expect(api.deleteWorkout).toHaveBeenCalledWith(workout.id);
  await seen('No workouts in this month.');
});

describe('a workout that the backend refused', () => {
  beforeEach(async () => {
    api.workouts.mockResolvedValue({ workouts: [] });
    api.workout.mockRejectedValue(new ApiError(404, 'WORKOUT_NOT_FOUND', 'gone'));
    await putWorkout(USER, workout.id, { kind: 'finished', workout, refused: true });
  });

  it('is in the list, and can be corrected and saved', async () => {
    await open('/workout-history');
    await seen('Not sent yet');
    await press(/^Push day/);
    await seen('60 kg × 5, 60 kg × 5');
    await press('Edit workout');
    await at('/edit-workout');
    await press('Previous day');
    await press('Save changes');
    await at('/past-workout');
    await wait(50);
    expect(await readWorkouts(USER)).toHaveLength(0);
  });

  it('can be deleted, although the backend never had it', async () => {
    api.deleteWorkout.mockRejectedValue(new ApiError(404, 'WORKOUT_NOT_FOUND', 'gone'));
    await open('/workout-history');
    await press(/^Push day/);
    await at('/past-workout');
    await press('Delete this workout');
    await press('Yes, delete it');
    await at('/workout-history');
    await wait(50);
    expect(await readWorkouts(USER)).toHaveLength(0);
  });
});

describe('the history of an exercise (FR-2.24)', () => {
  const past = (n: number, date: string, weightKg: number) => ({
    sessionId: id(n),
    date,
    sets: [{ weightKg, reps: 5, seconds: null }],
  });

  it('shows the workouts, and the chart as words for screen readers', async () => {
    api.exerciseHistory.mockResolvedValue({
      workouts: [past(7, '2026-03-01', 57), past(6, '2026-02-01', 60), past(5, '2026-01-01', 50)],
    });
    await open(`/exercise?exerciseId=${id(1)}`);
    await waitFor(() =>
      expect(
        screen.getByLabelText(
          'Estimated one-rep max: 58.3 kg on January 1, 2026, 66.5 kg on March 1, 2026. Highest: 70 kg.',
        ),
      ).toBeOnTheScreen(),
    );
    await press(/^February 1, 2026/);
    await at('/past-workout');
    expect(api.workout).toHaveBeenCalledWith(id(6));
  });

  it('has no chart for a single workout', async () => {
    api.exerciseHistory.mockResolvedValue({ workouts: [past(5, '2026-01-01', 50)] });
    await open(`/exercise?exerciseId=${id(1)}`);
    await seen('50 kg × 5');
    expect(screen.queryByText('Estimated one-rep max')).toBeNull();
  });

  it('asks the backend nothing for an exercise that was never done', async () => {
    await open(`/exercise?exerciseId=${id(4)}`);
    await seen("You haven't done this exercise yet.");
    expect(api.exerciseHistory).not.toHaveBeenCalled();
  });
});

it('changes nothing in a workout that is saved without changes', () => {
  const items = toItems(workout, new Map(library.map((e) => [e.id, e])));
  const { date, feel, note } = workout;
  expect(editedWorkout(workout, { items, date, feel, note })).toEqual(workout);
});

it('knows the months around a month', () => {
  expect(otherMonth('2026-12-01', 1)).toBe('2027-01-01');
  expect(otherMonth('2026-02-01', 1)).toBe('2026-03-01');
  expect(otherMonth('2027-01-01', -1)).toBe('2026-12-01');
});
