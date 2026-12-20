import { describe, expect, it } from 'vitest';
import {
  customTargetRequestSchema,
  deleteAccountRequestSchema,
  gymPreferencesRequestSchema,
  onboardingCompleteRequestSchema,
  onboardingStepRequestSchema,
  profilePatchRequestSchema,
  targetsPreviewRequestSchema,
  weightRequestSchema,
} from './requests.ts';

const today = '2026-12-20';

/** The field names a failed parse complains about, e.g. ['heightCm']. */
function failingFields(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[] }[] };
}) {
  expect(result.success).toBe(false);
  return result.error?.issues.map((issue) => issue.path.join('.')) ?? [];
}

describe('PATCH /onboarding/step', () => {
  it('accepts Step 1 and trims the display name', () => {
    const body = onboardingStepRequestSchema.parse({
      step: 1,
      today,
      displayName: '  Ayesha ',
      sex: 'female',
      dateOfBirth: '2004-05-17',
    });
    expect(body).toMatchObject({ step: 1, displayName: 'Ayesha' });
  });

  it('refuses an empty or 51-character display name (D-27)', () => {
    const base = { step: 1, today, sex: 'male', dateOfBirth: '2000-01-01' };
    expect(
      failingFields(onboardingStepRequestSchema.safeParse({ ...base, displayName: '   ' })),
    ).toEqual(['displayName']);
    expect(
      failingFields(
        onboardingStepRequestSchema.safeParse({ ...base, displayName: 'a'.repeat(51) }),
      ),
    ).toEqual(['displayName']);
  });

  it('refuses a date that does not exist', () => {
    const result = onboardingStepRequestSchema.safeParse({
      step: 1,
      today,
      displayName: 'Ali',
      sex: 'male',
      dateOfBirth: '2005-02-30',
    });
    expect(failingFields(result)).toEqual(['dateOfBirth']);
  });

  it('accepts Step 2 at the edges of the ranges (T-5 values)', () => {
    const ok = (heightCm: number, weightKg: number) =>
      onboardingStepRequestSchema.safeParse({
        step: 2,
        today,
        unitSystem: 'imperial',
        heightCm,
        weightKg,
      }).success;
    expect(ok(175.3, 79.8)).toBe(true);
    expect(ok(120, 30)).toBe(true);
    expect(ok(230, 300)).toBe(true);
  });

  it('refuses Step 2 values out of range or with 2 decimals, naming the field', () => {
    const fields = (heightCm: number, weightKg: number) =>
      failingFields(
        onboardingStepRequestSchema.safeParse({
          step: 2,
          today,
          unitSystem: 'metric',
          heightCm,
          weightKg,
        }),
      );
    expect(fields(119.9, 70)).toEqual(['heightCm']);
    expect(fields(175, 300.1)).toEqual(['weightKg']);
    expect(fields(175.25, 70)).toEqual(['heightCm']);
  });

  it('Step 4: needs a pace for lose and gain, and refuses one for maintain (FR-0.12)', () => {
    const step4 = (body: object) =>
      onboardingStepRequestSchema.safeParse({ step: 4, today, ...body });
    expect(step4({ goal: 'lose', pace: 'steady' }).success).toBe(true);
    expect(step4({ goal: 'maintain' }).success).toBe(true);
    expect(failingFields(step4({ goal: 'gain' }))).toEqual(['pace']);
    expect(failingFields(step4({ goal: 'maintain', pace: 'slow' }))).toEqual(['pace']);
  });

  it('Step 4: target weight is optional (FR-0.13)', () => {
    const result = onboardingStepRequestSchema.safeParse({
      step: 4,
      today,
      goal: 'maintain',
      targetWeightKg: 65.5,
    });
    expect(result.success).toBe(true);
  });

  it('Step 6: days per week is a whole number from 2 to 6 (FR-0.19)', () => {
    const step6 = (daysPerWeek: number) =>
      onboardingStepRequestSchema.safeParse({
        step: 6,
        today,
        daysPerWeek,
        experience: 'beginner',
        equipment: 'bodyweight',
        planChoice: 'suggest',
      });
    expect(step6(2).success).toBe(true);
    expect(step6(6).success).toBe(true);
    expect(failingFields(step6(1))).toEqual(['daysPerWeek']);
    expect(failingFields(step6(3.5))).toEqual(['daysPerWeek']);
  });

  it('refuses an unknown step number', () => {
    expect(onboardingStepRequestSchema.safeParse({ step: 7, today }).success).toBe(false);
  });

  it('needs today on every step (D-35)', () => {
    expect(
      failingFields(onboardingStepRequestSchema.safeParse({ step: 3, activityLevel: 'light' })),
    ).toEqual(['today']);
  });
});

describe('POST /targets/preview', () => {
  it('accepts the worked example (T-6)', () => {
    const result = targetsPreviewRequestSchema.safeParse({
      today,
      sex: 'male',
      dateOfBirth: '2004-01-01',
      heightCm: 175,
      weightKg: 80,
      activityLevel: 'moderate',
      goal: 'lose',
      pace: 'steady',
    });
    expect(result.success).toBe(true);
  });
});

describe('POST /onboarding/complete', () => {
  it('needs the guidance notice accepted (FR-0.14)', () => {
    expect(
      onboardingCompleteRequestSchema.safeParse({ today, disclaimerAccepted: true }).success,
    ).toBe(true);
    expect(
      failingFields(
        onboardingCompleteRequestSchema.safeParse({ today, disclaimerAccepted: false }),
      ),
    ).toEqual(['disclaimerAccepted']);
  });
});

describe('PATCH /profile', () => {
  it('accepts a single change', () => {
    expect(profilePatchRequestSchema.safeParse({ today, activityLevel: 'light' }).success).toBe(
      true,
    );
  });

  it('accepts clearing the pace and the target weight', () => {
    expect(
      profilePatchRequestSchema.safeParse({
        today,
        goal: 'maintain',
        pace: null,
        targetWeightKg: null,
      }).success,
    ).toBe(true);
  });

  it('refuses a request with nothing to change', () => {
    expect(profilePatchRequestSchema.safeParse({ today }).success).toBe(false);
    expect(profilePatchRequestSchema.safeParse({ today, confirmReplaceCustom: true }).success).toBe(
      false,
    );
  });
});

describe('POST /weights', () => {
  it('accepts a weight with an optional confirm answer (D-33)', () => {
    expect(weightRequestSchema.safeParse({ today, weightKg: 72.4 }).success).toBe(true);
    expect(
      weightRequestSchema.safeParse({ today, weightKg: 72.4, confirmReplaceCustom: false }).success,
    ).toBe(true);
  });
});

describe('PUT /targets/custom', () => {
  it('needs a whole number of kcal', () => {
    expect(customTargetRequestSchema.safeParse({ today, kcal: 2000 }).success).toBe(true);
    expect(failingFields(customTargetRequestSchema.safeParse({ today, kcal: 2000.5 }))).toEqual([
      'kcal',
    ]);
  });
});

describe('PUT /gym-preferences', () => {
  it('"not yet" needs no details (T-10)', () => {
    expect(gymPreferencesRequestSchema.parse({ trains: false })).toEqual({ trains: false });
  });

  it('"yes" needs every detail (D-28), and the limits note is optional', () => {
    const details = {
      daysPerWeek: 3,
      experience: 'intermediate',
      equipment: 'full_gym',
      planChoice: 'template',
    };
    expect(gymPreferencesRequestSchema.safeParse({ trains: true, ...details }).success).toBe(true);
    expect(
      failingFields(gymPreferencesRequestSchema.safeParse({ trains: true, daysPerWeek: 3 })),
    ).toContain('planChoice');
  });

  it('refuses a limits note over 500 characters (D-27)', () => {
    const result = gymPreferencesRequestSchema.safeParse({
      trains: true,
      daysPerWeek: 3,
      experience: 'advanced',
      equipment: 'home_dumbbells',
      planChoice: 'suggest',
      limitsNote: 'x'.repeat(501),
    });
    expect(failingFields(result)).toEqual(['limitsNote']);
  });
});

describe('DELETE /account', () => {
  it('needs exactly "DELETE" typed (FR-0.24)', () => {
    expect(deleteAccountRequestSchema.safeParse({ confirm: 'DELETE' }).success).toBe(true);
    expect(deleteAccountRequestSchema.safeParse({ confirm: 'delete' }).success).toBe(false);
    expect(deleteAccountRequestSchema.safeParse({}).success).toBe(false);
  });
});
