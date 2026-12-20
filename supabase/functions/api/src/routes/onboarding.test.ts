import { describe, expect, it } from 'vitest';
import { apiErrorSchema, meResponseSchema, onboardingStepResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { TODAY, createFakeDeps } from '../testing/fake-deps.ts';

const TOKEN = 'token-a';

function setup(options: { termsAcceptedAt?: string | null } = {}) {
  const fake = createFakeDeps();
  const user = fake.addUser(TOKEN, options);
  const app = createApp(fake.deps);
  const step = (body: object) =>
    call(app, 'PATCH', '/onboarding/step', { token: TOKEN, body: { today: TODAY, ...body } });
  return { app, fake, user, data: () => fake.dataFor(user.id), step };
}

const step1 = { step: 1, displayName: 'Ayesha', sex: 'female', dateOfBirth: '2004-05-17' };
const step2 = { step: 2, unitSystem: 'imperial', heightCm: 175.3, weightKg: 79.8 }; // T-5
const step3 = { step: 3, activityLevel: 'moderate' };
const step4 = { step: 4, goal: 'lose', pace: 'steady', targetWeightKg: 70 };

/** Runs steps 1 to 4, which every later test needs. */
async function throughStep4(step: (body: object) => ReturnType<typeof call>) {
  for (const body of [step1, step2, step3, step4]) {
    const res = await step(body);
    expect(res.status).toBe(200);
  }
}

describe('PATCH /onboarding/step: the happy path', () => {
  it('saves each step and returns the next one', async () => {
    const { step, data } = setup();
    const next = async (body: object) =>
      onboardingStepResponseSchema.parse((await step(body)).body).onboardingStep;

    expect(await next(step1)).toBe(2);
    expect(await next(step2)).toBe(3);
    expect(await next(step3)).toBe(4);
    expect(await next(step4)).toBe(5);
    expect(await next({ step: 5, trains: true })).toBe(6);
    expect(
      await next({
        step: 6,
        daysPerWeek: 4,
        experience: 'beginner',
        equipment: 'full_gym',
        planChoice: 'template',
      }),
    ).toBe(7);

    expect(data().profile).toMatchObject({
      displayName: 'Ayesha',
      sex: 'female',
      dateOfBirth: '2004-05-17',
      unitSystem: 'imperial',
      heightCm: 175.3,
      activityLevel: 'moderate',
      goal: 'lose',
      pace: 'steady',
      targetWeightKg: 70,
      onboardingStep: 7,
      onboardingCompletedAt: null,
      termsAcceptedAt: '2026-12-20T08:00:00Z', // copied from the auth metadata (D-2)
    });
    expect(data().weights).toEqual([{ entryDate: TODAY, weightKg: 79.8 }]); // stored in metric (T-5)
    expect(data().gym).toEqual({
      trains: true,
      daysPerWeek: 4,
      experience: 'beginner',
      equipment: 'full_gym',
      planChoice: 'template',
      limitsNote: null,
    });
  });

  it('T-3: after closing the app on Step 4, /me resumes there with the earlier answers', async () => {
    const { app, step } = setup();
    for (const body of [step1, step2, step3]) await step(body);

    const me = meResponseSchema.parse(
      (await call(app, 'GET', `/me?today=${TODAY}`, { token: TOKEN })).body,
    );
    expect(me.onboarding).toEqual({ step: 4, completed: false });
    expect(me.profile).toMatchObject({
      displayName: 'Ayesha',
      heightCm: 175.3,
      activityLevel: 'moderate',
    });
    expect(me.currentWeight).toEqual({ entryDate: TODAY, weightKg: 79.8 });
  });

  it('maintain saves no pace, and the target weight is optional (FR-0.12, FR-0.13)', async () => {
    const { step, data } = setup();
    for (const body of [step1, step2, step3]) await step(body);
    await step({ step: 4, goal: 'maintain' });
    expect(data().profile).toMatchObject({ goal: 'maintain', pace: null, targetWeightKg: null });
  });

  it('saves an injuries note, trimmed (FR-0.21)', async () => {
    const { step, data } = setup();
    await throughStep4(step);
    await step({ step: 5, trains: true });
    await step({
      step: 6,
      daysPerWeek: 3,
      experience: 'advanced',
      equipment: 'home_dumbbells',
      planChoice: 'suggest',
      limitsNote: '  Bad left knee  ',
    });
    expect(data().gym?.limitsNote).toBe('Bad left knee');
  });
});

describe('Step 1: age and terms (FR-0.9, D-2)', () => {
  it('T-4: a 15-year-old is stopped and no profile is saved', async () => {
    const { step, data } = setup();
    const res = await step({ ...step1, dateOfBirth: '2010-12-21' }); // turns 16 tomorrow

    expect(res.status).toBe(403);
    expect(apiErrorSchema.parse(res.body).error.code).toBe('UNDER_16');
    expect(data().profile).toBeNull();
  });

  it('allows someone who turns 16 today', async () => {
    const { step } = setup();
    expect((await step({ ...step1, dateOfBirth: '2010-12-20' })).status).toBe(200);
  });

  it('refuses to create a profile if the terms were not accepted', async () => {
    const { step, data } = setup({ termsAcceptedAt: null });
    const res = await step(step1);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('TERMS_NOT_ACCEPTED');
    expect(data().profile).toBeNull();
  });

  it('going back to Step 1 changes the answers but keeps the progress', async () => {
    const { step, data } = setup();
    for (const body of [step1, step2, step3]) await step(body);
    const res = await step({ ...step1, displayName: 'Ayesha K' });

    expect(res.body.onboardingStep).toBe(4);
    expect(data().profile).toMatchObject({ displayName: 'Ayesha K', onboardingStep: 4 });
  });
});

describe('step order (FR-0.7)', () => {
  it('refuses a later step before Step 1', async () => {
    const { step } = setup();
    const res = await step(step3);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('STEP_NOT_ALLOWED');
  });

  it('refuses skipping ahead', async () => {
    const { step } = setup();
    await step(step1);
    expect((await step(step3)).status).toBe(409);
  });

  it('allows going back without losing progress', async () => {
    const { step, data } = setup();
    await throughStep4(step);
    const res = await step({ ...step2, heightCm: 176 });

    expect(res.body.onboardingStep).toBe(5);
    expect(data().profile?.heightCm).toBe(176);
  });

  it('refuses any step once onboarding is finished (edits go through /profile)', async () => {
    const { step, data } = setup();
    await step(step1);
    const profile = data().profile;
    if (!profile) throw new Error('Step 1 should have created the profile');
    data().profile = { ...profile, onboardingCompletedAt: '2026-12-20T10:00:00Z' };

    const res = await step({ ...step1, displayName: 'New' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ONBOARDING_ALREADY_COMPLETE');
  });
});

describe('Steps 5 and 6: training (FR-0.18 to FR-0.20)', () => {
  it('T-10: "not yet" skips Step 6 and saves trains = false', async () => {
    const { step, data } = setup();
    await throughStep4(step);
    const res = await step({ step: 5, trains: false });

    expect(res.body.onboardingStep).toBe(7);
    expect(data().gym).toEqual({
      trains: false,
      daysPerWeek: null,
      experience: null,
      equipment: null,
      planChoice: null,
      limitsNote: null,
    });
  });

  it('refuses Step 6 after "not yet"', async () => {
    const { step } = setup();
    await throughStep4(step);
    await step({ step: 5, trains: false });
    const res = await step({
      step: 6,
      daysPerWeek: 3,
      experience: 'beginner',
      equipment: 'bodyweight',
      planChoice: 'suggest',
    });
    expect(res.status).toBe(409);
  });

  it('T-11: "Suggest one for me" saves plan_choice = suggest', async () => {
    const { step, data } = setup();
    await throughStep4(step);
    await step({ step: 5, trains: true });
    await step({
      step: 6,
      daysPerWeek: 3,
      experience: 'beginner',
      equipment: 'bodyweight',
      planChoice: 'suggest',
    });
    expect(data().gym?.planChoice).toBe('suggest');
  });

  it('changing "yes" to "not yet" clears the details; back to "yes" asks Step 6 again', async () => {
    const { step, data } = setup();
    await throughStep4(step);
    await step({ step: 5, trains: true });
    await step({
      step: 6,
      daysPerWeek: 5,
      experience: 'intermediate',
      equipment: 'full_gym',
      planChoice: 'template',
    });

    expect((await step({ step: 5, trains: false })).body.onboardingStep).toBe(7);
    expect(data().gym?.daysPerWeek).toBeNull();

    expect((await step({ step: 5, trains: true })).body.onboardingStep).toBe(6);
  });
});

describe('input checks (section 6, D-35)', () => {
  it('names the wrong field', async () => {
    const { step } = setup();
    await step(step1);
    const res = await step({ ...step2, heightCm: 300 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION', field: 'heightCm' });
  });

  it('refuses a "today" two days away from the server date', async () => {
    const { app } = setup();
    const res = await call(app, 'PATCH', '/onboarding/step', {
      token: TOKEN,
      body: { ...step1, today: '2026-12-22' },
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'INVALID_TODAY', field: 'today' });
  });

  it('refuses a body that is not JSON', async () => {
    const { app } = setup();
    const res = await app.request('/api/onboarding/step', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
      body: '{not json',
    });
    expect(res.status).toBe(400);
  });
});

describe('POST /onboarding/complete (FR-0.7, FR-0.14, FR-0.15)', () => {
  /** The worked example (T-6), answered through every step, with "not yet" for training. */
  async function readyToFinish() {
    const s = setup();
    for (const body of [
      { step: 1, displayName: 'Ali', sex: 'male', dateOfBirth: '2004-01-01' },
      { step: 2, unitSystem: 'metric', heightCm: 175, weightKg: 80 },
      { step: 3, activityLevel: 'moderate' },
      { step: 4, goal: 'lose', pace: 'steady' },
      { step: 5, trains: false },
    ]) {
      expect((await s.step(body)).status).toBe(200);
    }
    const complete = (body: object = { disclaimerAccepted: true }) =>
      call(s.app, 'POST', '/onboarding/complete', {
        token: TOKEN,
        body: { today: TODAY, ...body },
      });
    return { ...s, complete };
  }

  it("saves today's calculated target and marks onboarding done (T-6)", async () => {
    const { complete, data } = await readyToFinish();
    const res = await complete();

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      needsConfirm: false,
      target: {
        validFrom: TODAY,
        kcal: 2220,
        proteinG: 160,
        carbsG: 256,
        fatG: 62,
        isCustom: false,
        limitApplied: null,
        lessPrecise: false,
      },
    });
    expect(data().targets).toEqual([
      {
        validFrom: TODAY,
        kcal: 2220,
        proteinG: 160,
        carbsG: 256,
        fatG: 62,
        isCustom: false,
        formulaVersion: 1,
      },
    ]);
    expect(data().profile).toMatchObject({
      onboardingCompletedAt: '2026-12-20T09:00:00.000Z',
      disclaimerAcceptedAt: '2026-12-20T09:00:00.000Z', // FR-0.14
    });
  });

  it('is safe to send twice (D-36)', async () => {
    const { complete, data } = await readyToFinish();
    const first = await complete();
    const second = await complete();

    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(data().targets).toHaveLength(1);
  });

  it('then /me shows onboarding as finished with the target (FR-0.26)', async () => {
    const { complete, app } = await readyToFinish();
    await complete();
    const me = meResponseSchema.parse(
      (await call(app, 'GET', `/me?today=${TODAY}`, { token: TOKEN })).body,
    );

    expect(me.onboarding).toEqual({ step: 7, completed: true });
    expect(me.target?.kcal).toBe(2220);
  });

  it('needs the guidance notice accepted (FR-0.14)', async () => {
    const { complete, data } = await readyToFinish();
    const res = await complete({ disclaimerAccepted: false });

    expect(res.status).toBe(400);
    expect(res.body.error.field).toBe('disclaimerAccepted');
    expect(data().profile?.onboardingCompletedAt).toBeNull();
  });

  it('refuses before Step 7 is reached', async () => {
    const { app, step } = setup();
    await throughStep4(step);
    const res = await call(app, 'POST', '/onboarding/complete', {
      token: TOKEN,
      body: { today: TODAY, disclaimerAccepted: true },
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ONBOARDING_INCOMPLETE');
  });

  it('refuses when training is "yes" but the details are missing (D-28)', async () => {
    const { complete, data } = await readyToFinish();
    data().gym = {
      trains: true,
      daysPerWeek: null,
      experience: null,
      equipment: null,
      planChoice: null,
      limitsNote: null,
    };

    const res = await complete();
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'ONBOARDING_INCOMPLETE', field: 'daysPerWeek' });
    expect(data().targets).toEqual([]);
  });

  it('refuses when the weight is missing', async () => {
    const { complete, data } = await readyToFinish();
    data().weights = [];

    const res = await complete();
    expect(res.body.error).toMatchObject({ code: 'ONBOARDING_INCOMPLETE', field: 'weightKg' });
  });
});

describe('POST /onboarding/under-16 (D-3, D-4)', () => {
  const under16 = (app: ReturnType<typeof createApp>, dateOfBirth: string) =>
    call(app, 'POST', '/onboarding/under-16', {
      token: TOKEN,
      body: { today: TODAY, dateOfBirth },
    });

  it('deletes the sign-in of an under-16 user with no profile', async () => {
    const { app, fake, user } = setup();
    const res = await under16(app, '2011-03-01');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: true });
    expect(fake.deletedUserIds).toEqual([user.id]);
    // The old token no longer works.
    expect((await call(app, 'GET', `/me?today=${TODAY}`, { token: TOKEN })).status).toBe(401);
  });

  it('refuses a date of birth that is 16 or over', async () => {
    const { app, fake } = setup();
    const res = await under16(app, '2000-01-01');
    expect(res.status).toBe(400);
    expect(fake.deletedUserIds).toEqual([]);
  });

  it('refuses if the user already has a profile', async () => {
    const { app, fake, step } = setup();
    await step(step1);
    const res = await under16(app, '2011-03-01');

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PROFILE_EXISTS');
    expect(fake.deletedUserIds).toEqual([]);
  });
});
