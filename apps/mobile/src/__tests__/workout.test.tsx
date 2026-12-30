// Logging a workout, also without internet (FR-2.11 to FR-2.23; test cases T2-6 to T2-11 and T2-15
// of the Phase 2 SRS).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { addDays, bestsOf, weekdayOf } from '@easyfit/shared';
import type { Exercise, ExerciseProgress, Plan, SetNumbers, Workout } from '@easyfit/shared';
import { RETRY_MS } from '@/food/offline';
import { forgetUser, readWorkouts } from '@/food/phone-copy';
import { dayState } from '@/gym/progress';
import { localToday } from '@/lib/dates';
import { api, ApiError, completedMe, fullProfile } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite'));
const mockNotifications = {
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn<Promise<string>, [{ trigger: { date: number } }]>(
    async () => 'rest',
  ),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
};
jest.mock('expo-notifications', () => mockNotifications);
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  requireOptionalNativeModule: (name: string) =>
    name === 'ExpoNotificationScheduler'
      ? {}
      : jest.requireActual('expo').requireOptionalNativeModule(name),
}));

const USER = 'user-1';
const today = localToday();
const id = (n: number) => `4000000${n}-0000-4000-8000-000000000000`;
const exercise = (n: number, name: string, changes: Partial<Exercise> = {}): Exercise => ({
  id: id(n),
  name,
  isCustom: false,
  isHidden: false,
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  equipmentLevels: ['full_gym'],
  type: 'weight_reps',
  loadType: 'barbell',
  howTo: ['Push.'],
  jointTags: [],
  ...changes,
});
const library = [
  exercise(1, 'Bench press'),
  exercise(2, 'Incline press'),
  exercise(4, 'Plank', { type: 'timed', loadType: 'bodyweight', primaryMuscle: 'core' }),
];
const day: Plan['days'][number] = {
  id: id(7),
  name: 'Day A',
  weekday: weekdayOf(today),
  exercises: [
    { exerciseId: id(1), sets: 2, repMin: 8, repMax: 12, restSeconds: 120 },
    { exerciseId: id(4), sets: 1, repMin: 20, repMax: 40, restSeconds: 90 },
  ],
};
const plan: Plan = {
  id: id(8),
  name: 'Full body',
  createdAt: '2026-01-01T08:00:00Z',
  lightUntil: null,
  days: [day],
};
const sets = (weightKg: number, ...reps: number[]): SetNumbers[] =>
  reps.map((r) => ({ weightKg, reps: r, seconds: null }));
const past = (last: SetNumbers[], secondLast: SetNumbers[] = []): ExerciseProgress => ({
  exerciseId: id(1),
  lastDate: '2026-01-02',
  last,
  secondLast,
  bests: bestsOf([...last, ...secondLast]),
});

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const tick = (n: number) => fireEvent.press(screen.getByRole('checkbox', { name: `Set ${n}` }));
const seen = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const valueOf = (label: string) => screen.getByLabelText(label).props.value as string;
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const offline = () => Promise.reject(new ApiError(0, 'NETWORK', 'offline'));

async function start() {
  const app = await renderApp();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Start Day A' })).toBeEnabled());
  await wait(50);
  await press('Start Day A');
  await at('/workout');
  await seen(/^2 × 8–12/);
  return app;
}

beforeEach(async () => {
  await forgetUser(USER);
  jest.clearAllMocks();
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
  api.exercises.mockResolvedValue({ exercises: library });
  api.activePlan.mockResolvedValue({ plan });
  api.exerciseProgress.mockResolvedValue({ progress: [past(sets(40, 12, 12))] });
});

it('T2-6, T2-9: is filled in from last time, with a hint, and one tap confirms', async () => {
  await start();
  expect(valueOf('Set 1: Weight (kg)')).toBe('40');
  expect(valueOf('Set 1: Reps')).toBe('12');
  await seen('Last time: 40 kg × 12, 40 kg × 12');
  await seen('Try +2.5 kg');
  await tick(1);
  expect(screen.getByRole('checkbox', { name: 'Set 1' })).toBeChecked();
  const [kept] = await readWorkouts(USER);
  expect(kept?.kind === 'ongoing' && kept.items[0]?.rows[0]?.completedAt).toBeTruthy();
});

it('T2-9, T2-15: shows and takes lb', async () => {
  api.me.mockResolvedValue({
    ...completedMe(),
    profile: { ...fullProfile, unitSystem: 'imperial' },
  });
  api.exerciseProgress.mockResolvedValue({ progress: [past(sets(100, 12, 12))] });
  await start();
  expect(valueOf('Set 1: Weight (lb)')).toBe('220.5');
  await seen('Try +5 lb');
});

it('T2-10: says to stay or drop after two times below the range', async () => {
  api.exerciseProgress.mockResolvedValue({ progress: [past(sets(40, 6, 6), sets(40, 6, 6))] });
  await start();
  await seen('Stay at this weight, or drop about 10%');
});

it('T2-7: a whole workout without internet is sent once, with its records (T2-11)', async () => {
  api.exerciseProgress.mockResolvedValue({ progress: [past(sets(50, 5, 5))] });
  await start();
  api.saveWorkout.mockImplementation(offline);
  await type('Set 1: Weight (kg)', '60');
  expect(valueOf('Set 2: Weight (kg)')).toBe('60'); // the next set follows
  await tick(1);
  await tick(2);
  await press('Next exercise');
  await tick(1);
  await press('Finish workout');
  await at('/workout-summary');
  await seen('Bench press: about 70 kg for 1 rep');
  await seen('600 kg');
  await fireEvent.press(screen.getByRole('radio', { name: 'Good' }));
  await press('Done');
  await at('/gym');
  await seen(/^1 workout is saved on your phone/);
  await waitFor(() => expect(screen.getByLabelText(/Day A.*Done/)).toBeOnTheScreen());

  api.saveWorkout.mockClear();
  api.saveWorkout.mockImplementation((workout: Workout) => Promise.resolve({ workout }));
  await wait(RETRY_MS + 100);
  await waitFor(() => expect(screen.queryByText(/saved on your phone/)).toBeNull());
  expect(api.saveWorkout).toHaveBeenCalledTimes(1);
  const sent = api.saveWorkout.mock.calls[0]?.[0] as Workout;
  expect(sent).toMatchObject({ planDayId: id(7), name: 'Day A', date: today, feel: 4 });
  expect(sent.sets.map((s) => [s.setNumber, s.weightKg, s.reps, s.seconds])).toEqual([
    [1, 60, 5, null],
    [2, 60, 5, null],
    [1, null, null, 20],
  ]);
  expect(await readWorkouts(USER)).toHaveLength(0);
  await wait(RETRY_MS * 2);
  expect(api.saveWorkout).toHaveBeenCalledTimes(1);
});

it('T2-8: goes on after the app was closed, with every confirmed set', async () => {
  const app = await start();
  await tick(1);
  await wait(50);
  await app.unmount();
  await renderApp();
  await seen('Your workout is going on');
  await press('Continue');
  await at('/workout');
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Set 1' })).toBeChecked());
  expect(screen.getByRole('checkbox', { name: 'Set 2' })).not.toBeChecked();
});

it('rests after a set, with an alert for when the screen is off (FR-2.17)', async () => {
  await start();
  await tick(1);
  const from = Date.now();
  await seen('Rest 2:00');
  await wait(50);
  const last = () => mockNotifications.scheduleNotificationAsync.mock.lastCall?.[0].trigger.date;
  expect(Math.abs((last() ?? 0) - from - 120_000)).toBeLessThan(2000);
  await press('15 seconds more');
  await seen(/^Rest 2:1\d$/);
  await wait(50);
  expect(Math.abs((last() ?? 0) - from - 135_000)).toBeLessThan(2000);
  mockNotifications.cancelScheduledNotificationAsync.mockClear();
  await press('Skip');
  await wait(50);
  expect(screen.queryByText(/^Rest \d/)).toBeNull();
  expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalled();
});

it('adds sets, swaps an exercise and keeps the sets that are done (FR-2.16)', async () => {
  await start();
  await press('Add a set');
  await tick(1);
  await press('Swap Bench press');
  await at('/exercises');
  await press('Incline press');
  await at('/workout');
  await seen(/^First time/);
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  expect(screen.getByRole('checkbox', { name: 'Set 1' })).toBeDisabled(); // no weight yet
  await type('Set 1: Weight (kg)', '20');
  await tick(1);
  await press('Next exercise');
  await press('Finish workout');
  await seen("2 sets aren't done yet. Finish anyway?");
  await press('Finish');
  await at('/workout-summary');
  await waitFor(() => expect(api.saveWorkout).toHaveBeenCalled());
  const sent = api.saveWorkout.mock.calls[0]?.[0] as Workout;
  expect(sent.sets.map((s) => [s.exerciseId, s.weightKg])).toEqual([
    [id(1), 40],
    [id(2), 20],
  ]);
});

it('saves nothing for a workout without a set', async () => {
  await start();
  await press('Next exercise');
  await press('Finish workout');
  await press('Yes, delete it');
  await at('/gym');
  await wait(50);
  expect(api.saveWorkout).not.toHaveBeenCalled();
  expect(await readWorkouts(USER)).toHaveLength(0);
});

it('shows a workout the backend refuses, and never drops it silently', async () => {
  api.saveWorkout.mockRejectedValue(new ApiError(400, 'DATE_TOO_FAR', 'too far'));
  await start();
  await tick(1);
  await press('Next exercise');
  await press('Finish workout');
  await press('Finish');
  await at('/workout-summary');
  await press('Done');
  await at('/gym');
  await seen(/^Day A .* couldn't be sent/);
  expect(await readWorkouts(USER)).toHaveLength(1);
  await press('Delete this workout');
  await waitFor(() => expect(screen.queryByText(/couldn't be sent/)).toBeNull());
});

describe('done, missed or still to come (section 6)', () => {
  const sunday = '2026-12-27';
  const tuesday = { ...day, weekday: 2 };
  const week = { workouts: [], complete: true };
  const done = { planDayId: tuesday.id, date: sunday } as Workout;
  it.each([
    ['missed', tuesday, plan, week, sunday],
    ['open', tuesday, plan, week, addDays(sunday, -5)],
    ['open', tuesday, plan, { ...week, complete: false }, sunday],
    ['open', { ...tuesday, weekday: null }, plan, week, sunday],
    ['open', tuesday, { ...plan, createdAt: '2026-12-25T08:00:00Z' }, week, sunday],
    ['done', tuesday, plan, { ...week, workouts: [done] }, sunday],
    ['open', tuesday, plan, { ...week, workouts: [done] }, addDays(sunday, 1)],
  ] as const)('%s', (state, planDay, ofPlan, workouts, date) =>
    expect(dayState(planDay, ofPlan, workouts, date)).toBe(state),
  );
});
