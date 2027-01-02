// Ready-made test data.
import type { ProfileRow, TargetRow } from '../deps.ts';
import type { UserData } from './fake-deps.ts';

/** The worked example (T-6) after finishing onboarding on 1 December 2026. */
export const finishedProfile: ProfileRow = {
  displayName: 'Ali',
  sex: 'male',
  dateOfBirth: '2004-01-01', // 22 on 2026-12-20
  unitSystem: 'metric',
  heightCm: 175,
  activityLevel: 'moderate',
  goal: 'lose',
  pace: 'steady',
  targetWeightKg: null,
  onboardingStep: 7,
  onboardingCompletedAt: '2026-12-01T10:00:00Z',
  termsAcceptedAt: '2026-12-01T09:00:00Z',
  disclaimerAcceptedAt: '2026-12-01T10:00:00Z',
  weightDisplay: 'number',
  language: null,
};

/** T-6: 2,220 kcal, 160 g protein, 256 g carbs, 62 g fat. */
export const workedExampleTarget: TargetRow = {
  validFrom: '2026-12-01',
  kcal: 2220,
  proteinG: 160,
  carbsG: 256,
  fatG: 62,
  isCustom: false,
  formulaVersion: 1,
};

/** Fills a fake user's rows with the finished worked example. */
export function giveFinishedProfile(data: UserData): void {
  data.profile = { ...finishedProfile };
  data.weights = [{ entryDate: '2026-12-01', weightKg: 80 }];
  data.targets = [{ ...workedExampleTarget }];
  data.gym = {
    trains: false,
    daysPerWeek: null,
    experience: null,
    equipment: null,
    planChoice: null,
    limitsNote: null,
  };
}
