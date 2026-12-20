// The 7 onboarding steps (SRS section 9) and which screen shows each one.
import type { MeResponse } from '@easyfit/shared';

export const STEP_SCREENS = [
  'about-you', // 1: name, body type, date of birth (under-16 stop here)
  'body', // 2: units, height, weight
  'activity', // 3
  'goal', // 4: goal, pace, optional target weight
  'training', // 5: "Do you train or plan to?"
  'training-details', // 6: only if they train
  'targets', // 7: targets, "set my own", guidance notice
] as const;

export const TOTAL_STEPS = STEP_SCREENS.length;

export type StepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export function stepPath(step: number): `/onboarding/${(typeof STEP_SCREENS)[number]}` {
  const index = Math.min(Math.max(step, 1), TOTAL_STEPS) - 1;
  return `/onboarding/${STEP_SCREENS[index] ?? 'about-you'}`;
}

/**
 * The step after this one. "Not yet" at Step 5 skips the training details (FR-0.18).
 * After re-saving an earlier step the user goes to the next screen, not the furthest one (D-44).
 */
export function nextStep(step: StepNumber, trains?: boolean): number {
  if (step === 5 && trains === false) return 7;
  return step + 1;
}

/** The step before this one, skipping Step 6 for someone who doesn't train. */
export function previousStep(step: StepNumber, trains: boolean | undefined): number {
  if (step === 7 && trains === false) return 5;
  return step - 1;
}

/**
 * The onboarding screens the user may be on: any step up to the one they have reached
 * (FR-0.7), except the training details when they said "not yet", plus the under-16 stop.
 */
export function allowedOnboardingScreens(me: MeResponse): string[] {
  const reached = me.onboarding.step;
  const trains = me.gym?.trains;
  return STEP_SCREENS.filter(
    (screen, index) => index + 1 <= reached && !(screen === 'training-details' && trains === false),
  )
    .map((screen) => `onboarding/${screen}`)
    .concat('onboarding/under-16');
}
