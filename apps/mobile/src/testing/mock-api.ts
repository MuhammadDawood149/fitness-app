// A stand-in for the backend client (src/lib/api.ts), used in every test instead of real
// network calls. Tests set what each call answers; by default the user has finished onboarding.
import type { Gym, MeResponse, Profile, Target, TargetsPreviewResponse } from '@easyfit/shared';

// The real error class, so screens can check `instanceof ApiError` as they do in the app.
export const { ApiError } = jest.requireActual<typeof import('@/lib/api')>('@/lib/api');

export const api = {
  me: jest.fn(),
  saveStep: jest.fn(),
  under16: jest.fn(),
  previewTargets: jest.fn(),
  completeOnboarding: jest.fn(),
  setCustomTarget: jest.fn(),
  deleteAccount: jest.fn(),
  clearCustomTarget: jest.fn(),
  updateProfile: jest.fn(),
  saveWeight: jest.fn(),
  saveGym: jest.fn(),
};

export const fullProfile: Profile = {
  displayName: 'Sara',
  sex: 'female',
  dateOfBirth: '2000-05-17',
  unitSystem: 'metric',
  heightCm: 165,
  activityLevel: 'moderate',
  goal: 'lose',
  pace: 'steady',
  targetWeightKg: null,
  onboardingStep: 7,
  onboardingCompletedAt: '2026-12-01T10:00:00Z',
  termsAcceptedAt: '2026-12-01T09:00:00Z',
  disclaimerAcceptedAt: '2026-12-01T10:00:00Z',
};

export const fullGym: Gym = {
  trains: true,
  daysPerWeek: 3,
  experience: 'beginner',
  equipment: 'full_gym',
  planChoice: 'suggest',
  limitsNote: null,
};

export const fullTarget: Target = {
  validFrom: '2026-12-01',
  kcal: 1800,
  proteinG: 112,
  carbsG: 203,
  fatG: 60,
  isCustom: false,
  limitApplied: null,
  lessPrecise: false,
};

/** /me for a finished user. */
export function completedMe(): MeResponse {
  return {
    profile: fullProfile,
    currentWeight: { entryDate: '2026-12-01', weightKg: 70 },
    gym: fullGym,
    target: fullTarget,
    onboarding: { step: 7, completed: true },
  };
}

/**
 * /me for someone who has reached `step` but not finished. Answers from earlier steps are filled
 * in; later ones are empty, as the backend would return them.
 */
export function meAtStep(step: number, gym: Gym | null = step > 5 ? fullGym : null): MeResponse {
  if (step <= 1) {
    return {
      profile: null,
      currentWeight: null,
      gym: null,
      target: null,
      onboarding: { step: 1, completed: false },
    };
  }
  return {
    profile: {
      ...fullProfile,
      unitSystem: step > 2 ? 'metric' : null,
      heightCm: step > 2 ? 165 : null,
      activityLevel: step > 3 ? 'moderate' : null,
      goal: step > 4 ? 'lose' : null,
      pace: step > 4 ? 'steady' : null,
      onboardingStep: step,
      onboardingCompletedAt: null,
      disclaimerAcceptedAt: null,
    },
    currentWeight: step > 2 ? { entryDate: '2026-12-01', weightKg: 70 } : null,
    gym,
    target: null,
    onboarding: { step, completed: false },
  };
}

export const preview: TargetsPreviewResponse = {
  kcal: 1650,
  proteinG: 112,
  carbsG: 178,
  fatG: 55,
  tdee: 2150,
  limitApplied: null,
  lessPrecise: false,
};

export function resetMockApi() {
  for (const fn of Object.values(api)) fn.mockReset();
  api.me.mockResolvedValue(completedMe());
  api.previewTargets.mockResolvedValue(preview);
}
