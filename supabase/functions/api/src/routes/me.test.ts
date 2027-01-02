import { describe, expect, it } from 'vitest';
import { meResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { TODAY, createFakeDeps } from '../testing/fake-deps.ts';

function setup() {
  const fake = createFakeDeps();
  const user = fake.addUser('token-a');
  return { app: createApp(fake.deps), data: fake.dataFor(user.id) };
}

/** The worked example (T-6) as a finished profile. */
const workedExample = {
  displayName: 'Ali',
  sex: 'male' as const,
  dateOfBirth: '2004-01-01', // 22 on 2026-12-20
  unitSystem: 'metric' as const,
  heightCm: 175,
  activityLevel: 'moderate' as const,
  goal: 'lose' as const,
  pace: 'steady' as const,
  targetWeightKg: null,
  onboardingStep: 7,
  onboardingCompletedAt: '2026-12-01T10:00:00Z',
  termsAcceptedAt: '2026-12-01T09:00:00Z',
  disclaimerAcceptedAt: '2026-12-01T10:00:00Z',
  weightDisplay: 'number' as const,
  language: null,
};

describe('GET /me', () => {
  it('a brand-new user has no profile and starts at Step 1 (FR-0.7)', async () => {
    const { app } = setup();
    const res = await call(app, 'GET', `/me?today=${TODAY}`, { token: 'token-a' });

    expect(res.status).toBe(200);
    expect(meResponseSchema.parse(res.body)).toEqual({
      profile: null,
      currentWeight: null,
      gym: null,
      target: null,
      onboarding: { step: 1, completed: false },
    });
  });

  it("returns today's target, the newest weight and the gym answers (FR-0.26)", async () => {
    const { app, data } = setup();
    data.profile = workedExample;
    data.weights = [
      { entryDate: '2026-12-01', weightKg: 81 },
      { entryDate: '2026-12-15', weightKg: 80 },
    ];
    data.targets = [
      {
        validFrom: '2026-12-01',
        kcal: 2240,
        proteinG: 162,
        carbsG: 258,
        fatG: 62,
        isCustom: false,
        formulaVersion: 1,
      },
      {
        validFrom: '2026-12-15',
        kcal: 2220,
        proteinG: 160,
        carbsG: 256,
        fatG: 62,
        isCustom: false,
        formulaVersion: 1,
      },
    ];
    data.gym = {
      trains: false,
      daysPerWeek: null,
      experience: null,
      equipment: null,
      planChoice: null,
      limitsNote: null,
    };

    const me = meResponseSchema.parse(
      (await call(app, 'GET', `/me?today=${TODAY}`, { token: 'token-a' })).body,
    );
    expect(me.onboarding).toEqual({ step: 7, completed: true });
    expect(me.currentWeight).toEqual({ entryDate: '2026-12-15', weightKg: 80 });
    expect(me.target).toEqual({
      validFrom: '2026-12-15',
      kcal: 2220,
      proteinG: 160,
      carbsG: 256,
      fatG: 62,
      isCustom: false,
      limitApplied: null,
      lessPrecise: false,
    });
    expect(me.gym?.trains).toBe(false);
  });

  it('shows the "no safe loss" note for a calculated 1,200 kcal target (D-6)', async () => {
    const { app, data } = setup();
    data.profile = {
      ...workedExample,
      sex: 'female',
      dateOfBirth: '2010-01-01',
      heightCm: 121,
      activityLevel: 'sedentary',
      pace: 'slow',
    };
    data.weights = [{ entryDate: TODAY, weightKg: 30 }];
    data.targets = [
      {
        validFrom: TODAY,
        kcal: 1200,
        proteinG: 60,
        carbsG: 158,
        fatG: 33,
        isCustom: false,
        formulaVersion: 1,
      },
    ];

    const me = meResponseSchema.parse(
      (await call(app, 'GET', `/me?today=${TODAY}`, { token: 'token-a' })).body,
    );
    expect(me.target?.limitApplied).toBe('NO_SAFE_LOSS');
  });

  it('ignores weights and targets dated after "today"', async () => {
    const { app, data } = setup();
    data.profile = workedExample;
    data.weights = [{ entryDate: '2026-12-21', weightKg: 79 }];
    data.targets = [
      {
        validFrom: '2026-12-21',
        kcal: 2200,
        proteinG: 158,
        carbsG: 255,
        fatG: 61,
        isCustom: false,
        formulaVersion: 1,
      },
    ];

    const me = meResponseSchema.parse(
      (await call(app, 'GET', `/me?today=${TODAY}`, { token: 'token-a' })).body,
    );
    expect(me.currentWeight).toBeNull();
    expect(me.target).toBeNull();
  });

  it('needs ?today= (D-35)', async () => {
    const { app } = setup();
    const res = await call(app, 'GET', '/me', { token: 'token-a' });
    expect(res.status).toBe(400);
    expect(res.body.error.field).toBe('today');
  });
});
