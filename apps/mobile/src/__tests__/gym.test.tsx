// The Gym screens: getting a plan, looking at it, editing it, and the exercise library (FR-2.2 to
// FR-2.11, FR-2.25, FR-2.26; test cases T2-1, T2-2, T2-5, T2-13 and T2-14 of the Phase 2 SRS).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import { weekdayOf } from '@easyfit/shared';
import type { Exercise, NewPlanRequest, Plan, PlanRequest, Template } from '@easyfit/shared';
import { forgetUser, readSaved } from '@/food/phone-copy';
import { localToday } from '@/lib/dates';
import { api, ApiError, completedMe, fullGym } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite'));

const id = (n: number) => `4000000${n}-0000-4000-8000-000000000000`;
const exercise = (n: number, name: string, changes: Partial<Exercise> = {}): Exercise => ({
  id: id(n),
  name,
  isCustom: false,
  isHidden: false,
  primaryMuscle: 'chest',
  secondaryMuscles: ['triceps'],
  equipmentLevels: ['full_gym'],
  type: 'weight_reps',
  loadType: 'barbell',
  howTo: ['Lie down.', 'Push up.'],
  jointTags: [],
  ...changes,
});
const AT_HOME = ['full_gym', 'home_dumbbells'] as Exercise['equipmentLevels'];
const library = [
  exercise(1, 'Bench press'),
  exercise(2, 'Dumbbell floor press', { equipmentLevels: AT_HOME }),
  exercise(3, 'Dumbbell row', { equipmentLevels: AT_HOME, primaryMuscle: 'back' }),
  exercise(4, 'Plank', { type: 'timed', loadType: 'bodyweight', primaryMuscle: 'core' }),
];
const bench = { exerciseId: id(1), sets: 3, repMin: 6, repMax: 10, restSeconds: 120 };
const plank = { exerciseId: id(4), sets: 3, repMin: 20, repMax: 40, restSeconds: 90 };

const template = (n: number, name: string, days: number, changes = {}): Template => ({
  id: `template-${n}`,
  name,
  description: 'The whole body.',
  split: 'full_body',
  daysPerWeek: days,
  equipment: 'full_gym',
  level: 'beginner',
  ...changes,
});
const fullBody = template(1, 'Full body A/B', 3);
const upperLower = template(2, 'Upper/Lower', 4);
const templateDays = ['Full body A', 'Full body B', 'Full body A again'].map((name) => ({
  name,
  exercises: [bench, plank],
}));

const today = weekdayOf(localToday());
const other = (today % 7) + 1;
const planWith = (weekdays: number[]): Plan => ({
  id: id(8),
  name: 'Full body A/B',
  createdAt: new Date().toISOString(), // so no day counts as missed
  lightUntil: null,
  days: templateDays.slice(0, weekdays.length).map((day, i) => ({
    ...day,
    id: `5000000${i}-0000-4000-8000-000000000000`,
    weekday: weekdays[i] ?? null,
  })),
});

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const pick = (name: string, index = 0) => {
  const found = screen.getAllByRole('radio', { name })[index];
  if (!found) throw new Error(`No "${name}"`);
  return fireEvent.press(found);
};
const seen = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
const at = (path: string) => waitFor(() => expect(screen).toHavePathname(path));

async function openGym() {
  await renderApp();
  await at('/home');
  await seen('Breakfast');
  await fireEvent.press(screen.getByRole('tab', { name: 'Gym' }));
  await at('/gym');
}

beforeEach(async () => {
  await forgetUser('user-1');
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
  api.exercises.mockResolvedValue({ exercises: library });
  api.templates.mockResolvedValue({ templates: [fullBody, upperLower] });
  api.template.mockResolvedValue({ template: { ...fullBody, days: templateDays } });
  api.planSuggestion.mockResolvedValue({ template: fullBody, fewerDays: false });
  api.createPlan.mockImplementation(({ weekdays }: NewPlanRequest) =>
    Promise.resolve({ plan: planWith(weekdays) }),
  );
  api.savePlan.mockImplementation((planId: string, body: PlanRequest) =>
    Promise.resolve({
      plan: { id: planId, name: body.name, days: body.days.map((d, i) => ({ id: id(i), ...d })) },
    }),
  );
});

describe('getting a plan', () => {
  it('T2-1, T2-5: suggests one with the reason, on Mon, Wed and Fri', async () => {
    await openGym();
    await seen('Choose your plan');
    await press('Choose a plan');
    await at('/choose-plan');
    await seen('Because you chose 3 days a week, beginner, full gym.');
    await waitFor(() => expect(screen.getAllByText('Full body A/B')).toHaveLength(2));
    await fireEvent.press(screen.getAllByText('Full body A/B')[0] as never);
    await at('/plan-preview');
    await seen('Full body B');
    expect(screen.getAllByText('3 × 6–10 reps')).toHaveLength(3);
    expect(screen.getAllByText('3 × 20–40 seconds')).toHaveLength(3);

    await press('Use this plan');
    await at('/gym');
    expect(api.createPlan).toHaveBeenCalledWith({
      templateId: fullBody.id,
      weekdays: [1, 3, 5],
    });
    await seen('Wednesday');
    expect(screen.getByLabelText('Monday, Full body A')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tuesday, Rest day')).toBeOnTheScreen();
  });

  it('lets the user choose other weekdays; two workouts swap', async () => {
    await openGym();
    await act(() => router.push('/plan-preview?templateId=template-1'));
    await seen('Full body B');
    await pick('Wednesday', 0);
    await press('Use this plan');
    await at('/gym');
    expect(api.createPlan).toHaveBeenCalledWith({
      templateId: fullBody.id,
      weekdays: [3, 1, 5],
    });
  });

  it('T2-2: says why the plan has fewer days', async () => {
    const gym = { ...fullGym, daysPerWeek: 6 };
    api.me.mockResolvedValue({ ...completedMe(), gym });
    api.planSuggestion.mockResolvedValue({ template: upperLower, fewerDays: true });
    await openGym();
    await seen('Choose your plan');
    await press('Choose a plan');
    await waitFor(() =>
      expect(screen.getAllByText(/^Starting with 4 days gives your body time/)).toHaveLength(2),
    );
  });

  it('filters the templates by days and equipment (FR-2.5)', async () => {
    const gym = { ...fullGym, planChoice: 'template' as const };
    api.me.mockResolvedValue({ ...completedMe(), gym });
    await openGym();
    await seen('Choose your plan');
    await press('Choose a plan');
    await seen('Full body A/B');
    expect(screen.queryByText('Suggested for you')).toBeNull();
    expect(screen.queryByText('Upper/Lower')).toBeNull();
    await pick('4');
    await seen('Upper/Lower');
    await pick('Bodyweight only');
    await seen(/^There is no plan for this many days/);
  });

  it('T2-14: a "Not yet" user answers the gym questions, then chooses a plan', async () => {
    const notYet = {
      trains: false,
      daysPerWeek: null,
      experience: null,
      equipment: null,
      planChoice: null,
      limitsNote: null,
    };
    api.me.mockResolvedValue({ ...completedMe(), gym: notYet });
    api.saveGym.mockImplementation(async () => {
      api.me.mockResolvedValue(completedMe());
      return { gym: fullGym };
    });
    await openGym();
    expect(api.activePlan).not.toHaveBeenCalled();
    await press('Start training');
    await at('/start-training');
    for (const answer of ['3', 'Beginner', 'Full gym', 'Suggest one for me']) await pick(answer);
    await press('Save');
    await at('/choose-plan');
    expect(api.saveGym).toHaveBeenCalledWith(
      expect.objectContaining({ trains: true, daysPerWeek: 3, equipment: 'full_gym' }),
    );
    await seen('Suggested for you');
  });
});

describe('the plan', () => {
  it("shows today's workout on Home, and the limits note on Gym (FR-2.11, FR-2.26)", async () => {
    const gym = { ...fullGym, limitsNote: 'sore knee' };
    api.me.mockResolvedValue({ ...completedMe(), gym });
    api.activePlan.mockResolvedValue({ plan: planWith([today]) });
    await renderApp();
    await seen("Today's workout");
    expect(screen.getByText('Full body A')).toBeOnTheScreen();
    expect(screen.getByText('2 exercises')).toBeOnTheScreen();
    await press("Today's workout, Full body A");
    await at('/gym');
    await seen('Keep in mind: sore knee');
    // The headline is today's workout.
    expect(screen.getAllByRole('header')[0]).toHaveTextContent('Full body A');
  });

  it('T2-5: shows a rest day', async () => {
    api.activePlan.mockResolvedValue({ plan: planWith([other]) });
    await renderApp();
    await seen('Rest day');
  });

  it('is on the phone: no new request at the next start, and it shows offline', async () => {
    api.activePlan.mockResolvedValue({ plan: planWith([today]) });
    const first = await renderApp();
    await seen('Full body A');
    await waitFor(async () =>
      expect((await readSaved('user-1', localToday())).map((s) => s.queryKey[1])).toContain('plan'),
    );
    await first.unmount();

    api.activePlan.mockClear();
    api.day.mockRejectedValue(new ApiError(0, 'NETWORK', 'offline'));
    await renderApp();
    await seen('Full body A');
    expect(api.activePlan).not.toHaveBeenCalled();
  });

  it('opens an exercise with its steps (FR-2.1)', async () => {
    api.activePlan.mockResolvedValue({ plan: planWith([today]) });
    await openGym();
    await seen('Bench press');
    await press('Bench press');
    await at('/exercise');
    await seen('Main muscle: Chest');
    expect(screen.getByText('2. Push up.')).toBeOnTheScreen();
  });
});

describe('editing the plan (FR-2.8)', () => {
  const plan = planWith([1, 3]);
  async function openEditor(gym = fullGym) {
    api.me.mockResolvedValue({ ...completedMe(), gym });
    api.activePlan.mockResolvedValue({ plan });
    await openGym();
    await seen('Edit plan');
    await press('Edit plan');
    await at('/edit-plan');
  }

  it('changes names, order, weekdays and numbers, and saves them together', async () => {
    await openEditor();
    await fireEvent.changeText(screen.getByLabelText('Plan name'), 'Mine');
    await press('Move Full body B up');
    await press('Edit Full body B');
    await at('/edit-day');
    await pick('Monday'); // Full body A has it, so they swap
    await press('Bench press');
    await press('Sets: more');
    await press('Reps to: more');
    await press('Rest: less');
    await press('Move Bench press down');
    await press('Done');
    await at('/edit-plan');
    expect(api.savePlan).not.toHaveBeenCalled();
    await press('Save plan');
    await at('/gym');
    const [first, second] = plan.days;
    expect(api.savePlan).toHaveBeenCalledWith(plan.id, {
      name: 'Mine',
      days: [
        {
          ...second,
          weekday: 1,
          exercises: [plank, { ...bench, sets: 4, repMax: 11, restSeconds: 105 }],
        },
        { ...first, weekday: 3 },
      ],
    });
    await seen('Mine');
  });

  it('T2-13: a swap offers the same muscle with the equipment at home', async () => {
    await openEditor({ ...fullGym, equipment: 'home_dumbbells' });
    await press('Edit Full body A');
    await press('Bench press');
    await press('Swap Bench press');
    await at('/exercises');
    await seen('Dumbbell floor press');
    expect(screen.queryByText('Dumbbell row')).toBeNull();
    expect(screen.queryByText('Bench press')).toBeNull();
    await press('Dumbbell floor press');
    await at('/edit-day');
    await seen('Dumbbell floor press');
    await press('Done');
    await press('Save plan');
    await waitFor(() =>
      expect(api.savePlan.mock.calls[0]?.[1].days[0].exercises).toEqual([
        { ...bench, exerciseId: id(2) },
        plank,
      ]),
    );
  });

  it('adds a day with an exercise of the user’s own, and removes a day (FR-2.3)', async () => {
    const own = exercise(9, 'My press', { isCustom: true, howTo: [], loadType: 'machine' });
    api.createExercise.mockResolvedValue({ exercise: own });
    await openEditor();
    await press('Remove Full body B');
    await press('Add a day');
    await at('/edit-day');
    await press('Add an exercise');
    await at('/exercises');
    await press('Create your own exercise');
    await at('/custom-exercise');
    await fireEvent.changeText(screen.getByLabelText('Name'), 'My press');
    for (const answer of ['Chest', 'A gym', 'Weight and reps', 'Machine or cable'])
      await pick(answer);
    await press('Save exercise');
    await at('/edit-day');
    await seen('My press');
    expect(api.createExercise).toHaveBeenCalledWith({
      name: 'My press',
      primaryMuscle: 'chest',
      equipmentLevels: ['full_gym'],
      type: 'weight_reps',
      loadType: 'machine',
    });
    await press('Done');
    await press('Save plan');
    await waitFor(() =>
      expect(api.savePlan.mock.calls[0]?.[1].days).toEqual([
        plan.days[0],
        {
          name: 'Day 2',
          weekday: null,
          exercises: [{ exerciseId: own.id, sets: 3, repMin: 10, repMax: 15, restSeconds: 90 }],
        },
      ]),
    );
  });

  it('asks before throwing changes away', async () => {
    await openEditor();
    await press('Remove Full body B');
    await press('Back');
    await seen("Your changes aren't saved yet. Leave without saving?");
    await press('Keep editing');
    expect(screen).toHavePathname('/edit-plan');
    await press('Back');
    await press('Leave without saving');
    await at('/gym');
    expect(api.savePlan).not.toHaveBeenCalled();
    expect(screen.getAllByText('Full body B')[0]).toBeOnTheScreen();
  });

  it('leaves without a question if nothing changed, and keeps changes when saving fails', async () => {
    api.savePlan.mockRejectedValue(new ApiError(0, 'NETWORK', 'offline'));
    await openEditor();
    await press('Back');
    await at('/gym');
    await press('Edit plan');
    await press('Remove Full body B');
    await press('Save plan');
    await seen(/^Can't reach EasyFit/);
    expect(screen).toHavePathname('/edit-plan');
    expect(screen.queryByText('Full body B')).toBeNull();
  });
});

it('searches the library from the Gym screen (FR-2.2)', async () => {
  await openGym();
  await press('All exercises');
  await seen('Bench press');
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'dumb');
  expect(screen.queryByText('Bench press')).toBeNull();
  await press('Dumbbell row');
  await at('/exercise');
  await seen('Main muscle: Back');
});
