import { describe, expect, it } from 'vitest';
import { targetsPreviewResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { TODAY, createFakeDeps } from '../testing/fake-deps.ts';
import { noSuggestions } from '../testing/fake-suggestion-store.ts';
import { finishedProfile, giveFinishedProfile } from '../testing/fixtures.ts';

function setup() {
  const fake = createFakeDeps();
  const user = fake.addUser('token-a');
  const app = createApp(fake.deps);
  const preview = (body: object) =>
    call(app, 'POST', '/targets/preview', { token: 'token-a', body: { today: TODAY, ...body } });
  return { preview, data: () => fake.dataFor(user.id) };
}

/** T-6: male, 22, 175 cm, 80 kg, moderately active, lose steady. */
const workedExample = {
  sex: 'male',
  dateOfBirth: '2004-01-01',
  heightCm: 175,
  weightKg: 80,
  activityLevel: 'moderate',
  goal: 'lose',
  pace: 'steady',
};

describe('PUT and DELETE /targets/custom (FR-0.16)', () => {
  function finishedUser() {
    const fake = createFakeDeps();
    const user = fake.addUser('token-a');
    const data = fake.dataFor(user.id);
    giveFinishedProfile(data);
    const app = createApp(fake.deps);
    const setCustom = (kcal: number) =>
      call(app, 'PUT', '/targets/custom', { token: 'token-a', body: { today: TODAY, kcal } });
    const clearCustom = () =>
      call(app, 'DELETE', '/targets/custom', { token: 'token-a', body: { today: TODAY } });
    return { data, setCustom, clearCustom };
  }

  it('T-8: a low-TDEE male profile typing 1,000 kcal is refused, showing the 1,500 minimum', async () => {
    const { data, setCustom } = finishedUser();
    // Male, 60 years, 160 cm, 60 kg, mostly sitting: TDEE about 1,566.
    data.profile = {
      ...finishedProfile,
      dateOfBirth: '1966-06-01',
      heightCm: 160,
      activityLevel: 'sedentary',
    };
    data.weights = [{ entryDate: '2026-12-01', weightKg: 60 }];

    const res = await setCustom(1000);
    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'BELOW_MINIMUM', limitKcal: 1500 });
    expect(data.targets.every((t) => !t.isCustom)).toBe(true);
  });

  it('refuses more than 25% below TDEE, showing the lowest allowed (2,080)', async () => {
    const { setCustom } = finishedUser();
    const res = await setCustom(2079);
    expect(res.body.error).toMatchObject({ code: 'TOO_FAR_BELOW_TDEE', limitKcal: 2080 });
  });

  it('refuses more than 5,000 kcal', async () => {
    const { setCustom } = finishedUser();
    const res = await setCustom(5001);
    expect(res.body.error).toMatchObject({ code: 'ABOVE_MAXIMUM', limitKcal: 5000 });
  });

  it('saves an allowed target from today, with macros from the custom number (D-9)', async () => {
    const { data, setCustom } = finishedUser();
    const res = await setCustom(2500);

    expect(res.status).toBe(200);
    expect(res.body.target).toEqual({
      validFrom: TODAY,
      kcal: 2500,
      proteinG: 160,
      fatG: 69,
      carbsG: 309,
      isCustom: true,
      limitApplied: null,
      lessPrecise: false,
    });
    expect(data.targets.at(-1)).toMatchObject({ validFrom: TODAY, kcal: 2500, isCustom: true });
  });

  it('DELETE goes back to the calculated target', async () => {
    const { data, setCustom, clearCustom } = finishedUser();
    await setCustom(2500);
    const res = await clearCustom();

    expect(res.body.target).toMatchObject({ validFrom: TODAY, kcal: 2220, isCustom: false });
    expect(data.targets.filter((t) => t.validFrom === TODAY)).toHaveLength(1); // latest wins (D-12)
  });

  it('refuses before onboarding is finished (D-34)', async () => {
    const { data, setCustom } = finishedUser();
    data.profile = { ...finishedProfile, onboardingCompletedAt: null };
    expect((await setCustom(2500)).status).toBe(409);
  });
});

describe('POST /targets/preview (FR-0.15)', () => {
  it('T-6: the worked example gives 2,220 kcal, 160 g protein, 62 g fat, 256 g carbs', async () => {
    const { preview } = setup();
    const res = await preview(workedExample);

    expect(res.status).toBe(200);
    expect(targetsPreviewResponseSchema.parse(res.body)).toEqual({
      kcal: 2220,
      proteinG: 160,
      fatG: 62,
      carbsG: 256,
      tdee: 2773,
      limitApplied: null,
      lessPrecise: false,
    });
  });

  it('T-7: female, 30, 155 cm, 45 kg, mostly sitting, lose steady gives 1,200 with the minimum note', async () => {
    const { preview } = setup();
    const res = await preview({
      sex: 'female',
      dateOfBirth: '1996-06-01',
      heightCm: 155,
      weightKg: 45,
      activityLevel: 'sedentary',
      goal: 'lose',
      pace: 'steady',
    });
    expect(res.body).toMatchObject({ kcal: 1200, limitApplied: 'MINIMUM' });
  });

  it('marks "prefer not to say" as less precise', async () => {
    const { preview } = setup();
    const res = await preview({ ...workedExample, sex: 'prefer_not_to_say' });
    expect(res.body.lessPrecise).toBe(true);
  });

  it('saves nothing', async () => {
    const { preview, data } = setup();
    await preview(workedExample);
    expect(data()).toEqual({
      profile: null,
      weights: [],
      targets: [],
      gym: null,
      food: { entries: [], favourites: [] },
      workouts: { plan: null, workouts: [] },
      progress: { checkIns: [], measurements: [], water: [] },
      suggestions: noSuggestions(),
      feedback: [],
    });
  });

  it('refuses an under-16 date of birth', async () => {
    const { preview } = setup();
    const res = await preview({ ...workedExample, dateOfBirth: '2011-01-01' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('UNDER_16');
  });

  it('refuses a pace with maintain, naming the field', async () => {
    const { preview } = setup();
    const res = await preview({ ...workedExample, goal: 'maintain' });
    expect(res.status).toBe(400);
    expect(res.body.error.field).toBe('pace');
  });
});
