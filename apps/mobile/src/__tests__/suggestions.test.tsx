// Suggestions the user approves (Phase 5 SRS, the part without AI).
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router, type Href } from 'expo-router';
import {
  addDays,
  proposalTypes,
  weekdayOf,
  type Exercise,
  type Food,
  type PatternFinding,
  type Plan,
  type Proposal,
  type ProposedChange,
  type SuggestionsResponse,
} from '@easyfit/shared';
import { forgetUser } from '@/food/phone-copy';
import { localToday } from '@/lib/dates';
import { api, ApiError, completedMe, fullProfile, noSuggestions } from '@/testing/mock-api';
import { auth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite'));

const today = localToday();
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const seen = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
async function open(path: Href) {
  await renderApp();
  await seen('Breakfast');
  await act(async () => router.push(path));
}

const exercise = (n: number, name: string): Exercise => ({
  id: uuid(n),
  name,
  primaryMuscle: 'quads',
  secondaryMuscles: [],
  equipmentLevels: ['full_gym'],
  type: 'weight_reps',
  loadType: 'barbell',
  howTo: [],
  jointTags: [],
  isCustom: false,
  isHidden: false,
});
const swap: ProposedChange = {
  type: 'swap_exercise',
  fromExerciseId: uuid(1),
  toExerciseId: uuid(2),
  bodyPart: 'knee',
  evidence: { sessions: 3, painSessions: 2 },
};
const calories: ProposedChange = {
  type: 'adjust_calories',
  fromKcal: 1800,
  toKcal: 1700,
  evidence: { goal: 'lose', trendChangeKg: 0.1, daysLogged: 19 },
};
const chana: PatternFinding = {
  kind: 'food_symptom',
  foodId: uuid(5),
  foodName: 'Chana',
  symptom: 'bloating',
  comparable: true,
  evidence: { daysWith: 6, symptomWith: 5, daysWithout: 14, symptomWithout: 2 },
};
const proposal = (change: ProposedChange, extra: Partial<Proposal> = {}): Proposal => ({
  id: uuid(70),
  change,
  status: 'open',
  createdOn: today,
  decidedOn: null,
  withdrawnReason: null,
  canUndo: false,
  ...extra,
});
const applied = (change: ProposedChange) =>
  proposal(change, { status: 'applied', decidedOn: today, canUndo: true });
const answer = (part: Partial<SuggestionsResponse>): SuggestionsResponse => ({
  ...noSuggestions,
  ...part,
});

beforeEach(async () => {
  await forgetUser('user-1');
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
  api.exercises.mockResolvedValue({ exercises: [exercise(1, 'Squat'), exercise(2, 'Deadlift')] });
});

describe('on Home', () => {
  it('FR-5.5, T5-6: shows before, after and why; Approve changes it', async () => {
    api.runSuggestions.mockResolvedValue(answer({ open: [proposal(swap)] }));
    api.answerProposal.mockResolvedValue(answer({ decided: [applied(swap)] }));
    await renderApp();
    await seen('Replace Squat');
    expect(screen.getByText('Deadlift')).toBeOnTheScreen();
    await seen('Knee: pain after 2 of the last 3 workouts with Squat.');
    await seen('A possible link, not a diagnosis.');
    expect(api.answerProposal).not.toHaveBeenCalled(); // FR-5.6

    api.activePlan.mockClear();
    await press('Approve');
    await seen(/You can undo this for 30 days/);
    expect(api.answerProposal).toHaveBeenCalledWith(uuid(70), 'approve');
    expect(screen.queryByText('Replace Squat')).toBeNull();
    await waitFor(() => expect(api.activePlan).toHaveBeenCalled()); // the new plan
  });

  it.each([
    ['Later', 'later'],
    ['No, thanks', 'decline'],
  ])('"%s" only hides it', async (label, kind) => {
    api.runSuggestions.mockResolvedValue(answer({ open: [proposal(calories)] }));
    api.answerProposal.mockResolvedValue(noSuggestions);
    await renderApp();
    await seen('Eat a little less');
    expect(screen.getByText('1,700 kcal')).toBeOnTheScreen();
    await press(label);
    await waitFor(() => expect(screen.queryByText('Eat a little less')).toBeNull());
    expect(api.answerProposal).toHaveBeenCalledWith(uuid(70), kind);
  });

  it.each([
    ['number', /moved 0.1 kg in 3 weeks. You logged 19 of 21 days/],
    ['hidden', /hardly changed in 3 weeks. You logged 19 of 21 days/],
  ] as const)('FR-3.4: with the weight shown as "%s"', async (weightDisplay, why) => {
    api.me.mockResolvedValue({ ...completedMe(), profile: { ...fullProfile, weightDisplay } });
    api.runSuggestions.mockResolvedValue(answer({ open: [proposal(calories)] }));
    await renderApp();
    await seen(why);
  });

  it('T5-7: says why nothing was changed', async () => {
    api.runSuggestions.mockResolvedValue(answer({ open: [proposal(calories)] }));
    api.answerProposal.mockResolvedValue(
      answer({
        decided: [
          proposal(calories, { status: 'withdrawn', decidedOn: today, withdrawnReason: 'unsafe' }),
        ],
      }),
    );
    await renderApp();
    await seen('Eat a little less');
    await press('Approve');
    await seen(/outside the safe range/);
  });

  it('keeps the card and says so when there is no internet', async () => {
    api.runSuggestions.mockResolvedValue(answer({ open: [proposal(calories)] }));
    api.answerProposal.mockRejectedValue(new ApiError(0, 'NETWORK', 'offline'));
    await renderApp();
    await seen('Eat a little less');
    await press('Approve');
    await seen(/internet|connection/);
    expect(screen.getByText('Eat a little less')).toBeOnTheScreen();
  });
});

describe('the Suggestions screen', () => {
  it('T5-1, T5-2, T5-5: shows possible links with their counts', async () => {
    const roti: PatternFinding = { ...chana, foodId: uuid(6), foodName: 'Roti', comparable: false };
    const knee: PatternFinding = {
      kind: 'exercise_pain',
      exerciseId: uuid(1),
      bodyPart: 'knee',
      seeProfessional: true,
      evidence: { sessions: 3, painSessions: 1 },
    };
    const patterns = [chana, roti, knee].map((finding, i) => ({
      id: uuid(80 + i),
      foundOn: today,
      finding,
    }));
    api.runSuggestions.mockResolvedValue(answer({ patterns }));
    await open('/suggestions');
    await seen(/Bloating on 5 of the 6 days you ate Chana .* 2 of 14 days without it/);
    await seen('A possible link, not a diagnosis.');
    await seen(/Roti, but you eat it almost every day. So it can't be compared/);
    await seen(/show it to a doctor or physiotherapist/);
    expect(screen.getAllByRole('button', { name: 'Try 7 days without it' })).toHaveLength(1);

    const watched = {
      ...{ foodId: uuid(5), foodName: 'Chana', symptom: 'bloating' as const, result: null },
      ...{ startedOn: today, tryUntil: addDays(today, 6) },
    };
    api.watchFood.mockResolvedValue(answer({ patterns, watched: [watched] }));
    await press('Try 7 days without it');
    await seen(/Try without it until/);
    expect(api.watchFood).toHaveBeenCalledWith(uuid(5), 'bloating');

    api.dismissPattern.mockResolvedValue(noSuggestions);
    const [first] = screen.getAllByRole('button', { name: 'Not related' });
    if (first) await fireEvent.press(first);
    await seen(/Nothing to decide now/);
    expect(api.dismissPattern).toHaveBeenCalledWith(uuid(80));
  });

  it('FR-5.10: undoes a change, and explains when it cannot', async () => {
    api.runSuggestions.mockResolvedValue(answer({ decided: [applied(calories)] }));
    await open('/suggestions');
    await seen('Before: 1,800 kcal. Suggested: 1,700 kcal.');
    api.undoProposal.mockRejectedValueOnce(new ApiError(409, 'CANNOT_UNDO', ''));
    await press('Undo: Eat a little less');
    await seen(/can't be undone any more/);
    api.undoProposal.mockResolvedValue(
      answer({ decided: [proposal(calories, { status: 'undone', decidedOn: today })] }),
    );
    await press('Undo: Eat a little less');
    await seen(/^Undone on/);
    expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull();
  });

  it('FR-5.15: compares the days before and during a try, and can stop it', async () => {
    api.runSuggestions.mockResolvedValue(
      answer({
        watched: [
          {
            foodId: uuid(5),
            foodName: 'Chana',
            symptom: 'bloating',
            startedOn: addDays(today, -8),
            tryUntil: addDays(today, -2),
            result: {
              before: { days: 20, withSymptom: 6 },
              during: { days: 7, withSymptom: 1 },
              daysEaten: 1,
            },
          },
        ],
      }),
    );
    api.unwatchFood.mockResolvedValue(noSuggestions);
    await open('/suggestions');
    await seen(
      'Bloating on 1 of 7 days during the try, and on 6 of 20 days in the 4 weeks before.',
    );
    await seen('You ate it on 1 day of the try.');
    await press('Stop watching Chana');
    await waitFor(() => expect(screen.queryByText('Chana')).toBeNull());
  });

  it('T5-12, FR-5.17: turns one kind off, and everything', async () => {
    const without = proposalTypes.filter((type) => type !== 'watch_food');
    const one = { enabled: true, types: [...without] };
    api.saveSuggestionSettings.mockResolvedValueOnce(answer({ settings: one }));
    api.saveSuggestionSettings.mockResolvedValueOnce(
      answer({ settings: { ...one, enabled: false } }),
    );
    await open('/suggestions');
    await waitFor(() => screen.getByRole('button', { name: 'Suggestion settings' }));
    await press('Suggestion settings');
    await waitFor(() => screen.getByLabelText('Watch a food'));
    await fireEvent(screen.getByLabelText('Watch a food'), 'valueChange', false);
    expect(api.saveSuggestionSettings).toHaveBeenLastCalledWith(one);
    await waitFor(() => {
      expect(screen.getByLabelText('Watch a food')).toHaveProp('value', false);
      expect(screen.getByLabelText('Suggestions')).toBeEnabled();
    });
    await fireEvent(screen.getByLabelText('Suggestions'), 'valueChange', false);
    expect(api.saveSuggestionSettings).toHaveBeenLastCalledWith({ ...one, enabled: false });
  });
});

it('a lighter week has one third fewer sets, in the plan and in the workout', async () => {
  const plan: Plan = {
    id: uuid(90),
    name: 'Full body',
    createdAt: '2026-01-01T08:00:00Z',
    lightUntil: addDays(today, 2),
    days: [
      {
        id: uuid(91),
        name: 'Day A',
        weekday: weekdayOf(today),
        exercises: [{ exerciseId: uuid(1), sets: 3, repMin: 8, repMax: 12, restSeconds: 90 }],
      },
    ],
  };
  api.activePlan.mockResolvedValue({ plan });
  await open('/gym');
  await seen(/Lighter week until/);
  await seen(/^2 × 8/);
  await press('Start Day A');
  await waitFor(() => expect(screen).toHavePathname('/workout'));
  await waitFor(() => expect(screen.getAllByText(/^Set \d|^\d$/).length).toBeGreaterThan(0));
  expect(screen.queryByText(/^(Set )?3$/)).toBeNull();
});

it('a watched food has a small note and can still be logged', async () => {
  const food: Food = {
    id: uuid(5),
    name: 'Chana',
    aliases: [],
    per100g: { kcal: 160, proteinG: 9, carbsG: 27, fatG: 3 },
    servings: [{ id: uuid(6), name: '1 bowl', grams: 200, isDefault: true }],
    isCustom: false,
    isEstimate: false,
  } as unknown as Food;
  api.food.mockResolvedValue({ food });
  api.runSuggestions.mockResolvedValue(
    answer({
      watched: [
        {
          ...{ foodId: uuid(5), foodName: 'Chana', symptom: 'bloating' as const, result: null },
          ...{ startedOn: today, tryUntil: addDays(today, 6) },
        },
      ],
    }),
  );
  await open({ pathname: '/food', params: { foodId: uuid(5), date: today, meal: 'lunch' } });
  await seen('You are watching this food (Bloating). You can still log it.');
  expect(screen.getByRole('button', { name: 'Add to Lunch' })).toBeEnabled();
});
