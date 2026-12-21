import { describe, expect, it } from 'vitest';
import { changeResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { calculateTargets, type TargetInput } from '../targets/targets.ts';
import { call } from '../testing/call.ts';
import { TODAY, createFakeDeps } from '../testing/fake-deps.ts';
import { giveFinishedProfile, workedExampleTarget } from '../testing/fixtures.ts';

const TOKEN = 'token-a';

function setup(options: { finished?: boolean } = {}) {
  const fake = createFakeDeps();
  const user = fake.addUser(TOKEN);
  const data = fake.dataFor(user.id);
  if (options.finished !== false) giveFinishedProfile(data);
  const app = createApp(fake.deps);
  const send = (method: string, path: string, body: object) =>
    call(app, method, path, { token: TOKEN, body: { today: TODAY, ...body } });
  return {
    data,
    patchProfile: (body: object) => send('PATCH', '/profile', body),
    postWeight: (body: object) => send('POST', '/weights', body),
    setCustom: (kcal: number) => send('PUT', '/targets/custom', { kcal }),
  };
}

/** The worked example's formula inputs, with some changed. */
function expectedKcal(changes: Partial<TargetInput>): number {
  return calculateTargets({
    sex: 'male',
    ageYears: 22,
    heightCm: 175,
    weightKg: 80,
    activityLevel: 'moderate',
    goal: 'lose',
    pace: 'steady',
    ...changes,
  }).kcal;
}

describe('PATCH /profile (FR-0.22)', () => {
  it('a change that is not a formula input keeps the target as it is', async () => {
    const { patchProfile, data } = setup();
    const res = await patchProfile({ displayName: 'Ali Khan', unitSystem: 'imperial' });

    expect(res.status).toBe(200);
    expect(changeResponseSchema.parse(res.body)).toMatchObject({
      needsConfirm: false,
      target: { validFrom: '2026-12-01', kcal: 2220 },
    });
    expect(data.profile).toMatchObject({ displayName: 'Ali Khan', unitSystem: 'imperial' });
    expect(data.targets).toHaveLength(1);
  });

  it('a new target weight never changes the daily target (FR-0.13)', async () => {
    const { patchProfile, setCustom, data } = setup();
    const plain = await patchProfile({ targetWeightKg: 72 });
    expect(plain.body).toMatchObject({ needsConfirm: false, target: { kcal: 2220 } });
    expect(data.targets).toHaveLength(1);

    // Even with the user's own target, it is not a formula input, so nothing asks first.
    expect((await setCustom(2300)).status).toBe(200);
    const withCustom = await patchProfile({ targetWeightKg: 68 });
    expect(withCustom.body).toMatchObject({
      needsConfirm: false,
      target: { kcal: 2300, isCustom: true },
    });
    expect(data.profile).toMatchObject({ targetWeightKg: 68 });
  });

  it('a formula input change saves a new target from today (FR-0.17, D-10)', async () => {
    const { patchProfile, data } = setup();
    const res = await patchProfile({ activityLevel: 'light' });

    const kcal = expectedKcal({ activityLevel: 'light' });
    expect(res.body.target).toMatchObject({ validFrom: TODAY, kcal, isCustom: false });
    expect(data.targets.map((t) => t.validFrom)).toEqual(['2026-12-01', TODAY]); // history kept
    expect(data.profile?.activityLevel).toBe('light');
  });

  it('switching to maintain clears the pace by itself', async () => {
    const { patchProfile, data } = setup();
    await patchProfile({ goal: 'maintain' });
    expect(data.profile).toMatchObject({ goal: 'maintain', pace: null });
    expect(data.targets.at(-1)?.kcal).toBe(expectedKcal({ goal: 'maintain', pace: undefined }));
  });

  it('switching from lose to gain keeps the pace', async () => {
    const { patchProfile, data } = setup();
    await patchProfile({ goal: 'gain' });
    expect(data.profile).toMatchObject({ goal: 'gain', pace: 'steady' });
  });

  it('refuses lose without a pace, and maintain with one (FR-0.12)', async () => {
    const { patchProfile, data } = setup();
    await patchProfile({ goal: 'maintain' });

    const noPace = await patchProfile({ goal: 'lose' });
    expect(noPace.status).toBe(400);
    expect(noPace.body.error.field).toBe('pace');

    const withPace = await patchProfile({ goal: 'maintain', pace: 'slow' });
    expect(withPace.status).toBe(400);
    expect(data.profile?.goal).toBe('maintain');
  });

  it('refuses a date of birth under 16', async () => {
    const { patchProfile } = setup();
    const res = await patchProfile({ dateOfBirth: '2012-01-01' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('UNDER_16');
  });

  it('refuses before onboarding is finished', async () => {
    const { patchProfile } = setup({ finished: false });
    const res = await patchProfile({ displayName: 'Ali' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ONBOARDING_INCOMPLETE');
  });
});

describe('asking before replacing a custom target (FR-0.17, D-33)', () => {
  it('asks first and saves nothing', async () => {
    const { setCustom, patchProfile, data } = setup();
    await setCustom(2500);
    const res = await patchProfile({ activityLevel: 'light' });

    expect(res.status).toBe(200);
    expect(changeResponseSchema.parse(res.body)).toEqual({
      needsConfirm: true,
      canKeepCustom: true,
    });
    expect(data.profile?.activityLevel).toBe('moderate');
    expect(data.targets.at(-1)).toMatchObject({ kcal: 2500, isCustom: true });
  });

  it('confirmReplaceCustom: true replaces it with the calculated target', async () => {
    const { setCustom, patchProfile, data } = setup();
    await setCustom(2500);
    const res = await patchProfile({ activityLevel: 'light', confirmReplaceCustom: true });

    expect(res.body.target).toMatchObject({
      kcal: expectedKcal({ activityLevel: 'light' }),
      isCustom: false,
    });
    expect(data.profile?.activityLevel).toBe('light');
  });

  it('confirmReplaceCustom: false saves the change and keeps the custom calories', async () => {
    const { setCustom, patchProfile, data } = setup();
    await setCustom(2500);
    const res = await patchProfile({ activityLevel: 'light', confirmReplaceCustom: false });

    expect(res.body.target).toMatchObject({ kcal: 2500, isCustom: true, limitApplied: null });
    expect(data.profile?.activityLevel).toBe('light');
  });

  it('a custom target that would break a limit cannot be kept', async () => {
    const { setCustom, patchProfile, data } = setup();
    await setCustom(2100);
    // Extremely active: TDEE about 3,399, so the lowest allowed loss target becomes 2,550.
    const ask = await patchProfile({ activityLevel: 'extra_active' });
    expect(ask.body).toEqual({ needsConfirm: true, canKeepCustom: false });

    const keep = await patchProfile({ activityLevel: 'extra_active', confirmReplaceCustom: false });
    expect(keep.status).toBe(409);
    expect(keep.body.error.code).toBe('CUSTOM_TARGET_MUST_BE_REPLACED');
    expect(data.profile?.activityLevel).toBe('moderate');

    const replace = await patchProfile({
      activityLevel: 'extra_active',
      confirmReplaceCustom: true,
    });
    expect(replace.body.target).toMatchObject({
      isCustom: false,
      kcal: expectedKcal({ activityLevel: 'extra_active' }),
    });
  });
});

describe('POST /weights (FR-0.23, FR-0.17)', () => {
  it("saves today's weight and recalculates", async () => {
    const { postWeight, data } = setup();
    const res = await postWeight({ weightKg: 78.5 });

    expect(res.status).toBe(200);
    expect(data.weights).toEqual([
      { entryDate: '2026-12-01', weightKg: 80 },
      { entryDate: TODAY, weightKg: 78.5 },
    ]);
    expect(res.body.target).toMatchObject({
      validFrom: TODAY,
      kcal: expectedKcal({ weightKg: 78.5 }),
    });
  });

  it('one weight per day: a second one today replaces the first', async () => {
    const { postWeight, data } = setup();
    await postWeight({ weightKg: 78.5 });
    await postWeight({ weightKg: 78.2 });
    expect(data.weights.filter((w) => w.entryDate === TODAY)).toEqual([
      { entryDate: TODAY, weightKg: 78.2 },
    ]);
  });

  it('the same weight as before is saved for today but changes no target', async () => {
    const { postWeight, data } = setup();
    const res = await postWeight({ weightKg: 80 });

    expect(data.weights).toHaveLength(2);
    expect(res.body.target).toMatchObject({ validFrom: workedExampleTarget.validFrom, kcal: 2220 });
  });

  it('T-9: with a custom target set, a new weight asks first and saves nothing', async () => {
    const { setCustom, postWeight, data } = setup();
    await setCustom(2500);
    const res = await postWeight({ weightKg: 78.5 });

    expect(res.body).toEqual({ needsConfirm: true, canKeepCustom: true });
    expect(data.weights).toEqual([{ entryDate: '2026-12-01', weightKg: 80 }]);
  });

  it('T-9: after "replace", the weight and the calculated target are saved', async () => {
    const { setCustom, postWeight, data } = setup();
    await setCustom(2500);
    const res = await postWeight({ weightKg: 78.5, confirmReplaceCustom: true });

    expect(res.body.target).toMatchObject({
      isCustom: false,
      kcal: expectedKcal({ weightKg: 78.5 }),
    });
    expect(data.weights.at(-1)).toEqual({ entryDate: TODAY, weightKg: 78.5 });
  });

  it('after "keep", the custom calories stay and protein follows the new weight', async () => {
    const { setCustom, postWeight } = setup();
    await setCustom(2500);
    const res = await postWeight({ weightKg: 70, confirmReplaceCustom: false });

    expect(res.body.target).toMatchObject({ kcal: 2500, isCustom: true, proteinG: 140 }); // 2.0 g x 70 kg
  });
});
