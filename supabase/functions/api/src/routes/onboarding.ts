// Onboarding (FR-0.7 to FR-0.21): one route saves each step, one stops under-16s.
// POST /onboarding/complete is added in the next step of milestone 4.
import {
  isOldEnough,
  onboardingStepRequestSchema,
  under16RequestSchema,
  type OnboardingStepRequest,
} from '@easyfit/shared';
import type { AuthUser, ProfileRow, Store } from '../deps.ts';
import type { App } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { readBody } from '../validate.ts';

const LAST_STEP = 7; // Step 7 "Your targets" is finished by POST /onboarding/complete

function underSixteen(): ApiFailure {
  return new ApiFailure(403, 'UNDER_16', 'EasyFit is for people aged 16 and over.');
}

/** Saves one step's answers and returns the step to show next. */
async function saveStep(
  store: Store,
  user: AuthUser,
  profile: ProfileRow | null,
  body: OnboardingStepRequest,
): Promise<number> {
  // Step 1 creates the profile; every other step needs it to exist already.
  if (body.step === 1) {
    if (!isOldEnough(body.dateOfBirth, body.today)) throw underSixteen(); // FR-0.9: nothing saved
    const answers = { displayName: body.displayName, sex: body.sex, dateOfBirth: body.dateOfBirth };
    if (!profile) {
      if (!user.termsAcceptedAt) {
        throw new ApiFailure(403, 'TERMS_NOT_ACCEPTED', 'Please accept the terms first.');
      }
      // D-2: the profile is created only now, after the age check, with the terms time copied in.
      await store.insertProfile({
        ...answers,
        termsAcceptedAt: user.termsAcceptedAt,
        onboardingStep: 2,
      });
      return 2;
    }
    const next = Math.max(profile.onboardingStep, 2);
    await store.updateProfile({ ...answers, onboardingStep: next });
    return next;
  }

  if (!profile || body.step > profile.onboardingStep) {
    throw new ApiFailure(409, 'STEP_NOT_ALLOWED', 'Please finish the earlier steps first.');
  }
  const next = Math.max(profile.onboardingStep, body.step + 1);

  switch (body.step) {
    case 2:
      // D-36: the weight first, so a retry after a failure repeats both writes safely.
      await store.saveWeight({ entryDate: body.today, weightKg: body.weightKg });
      await store.updateProfile({
        unitSystem: body.unitSystem,
        heightCm: body.heightCm,
        onboardingStep: next,
      });
      return next;

    case 3:
      await store.updateProfile({ activityLevel: body.activityLevel, onboardingStep: next });
      return next;

    case 4:
      await store.updateProfile({
        goal: body.goal,
        pace: body.goal === 'maintain' ? null : (body.pace ?? null),
        targetWeightKg: body.targetWeightKg ?? null,
        onboardingStep: next,
      });
      return next;

    case 5: {
      // "Not yet" skips Step 6 and clears any details from before (FR-0.18, T-10).
      // "Yes" keeps earlier details, so going back and forward doesn't lose them.
      const gym = await store.getGym();
      await store.saveGym(
        body.trains
          ? {
              trains: true,
              daysPerWeek: gym?.daysPerWeek ?? null,
              experience: gym?.experience ?? null,
              equipment: gym?.equipment ?? null,
              planChoice: gym?.planChoice ?? null,
              limitsNote: gym?.limitsNote ?? null,
            }
          : {
              trains: false,
              daysPerWeek: null,
              experience: null,
              equipment: null,
              planChoice: null,
              limitsNote: null,
            },
      );
      const after5 = body.trains ? 6 : LAST_STEP;
      await store.updateProfile({ onboardingStep: after5 });
      return after5;
    }

    case 6: {
      const gym = await store.getGym();
      if (!gym?.trains) {
        throw new ApiFailure(
          409,
          'STEP_NOT_ALLOWED',
          'Training details are only asked after "yes".',
        );
      }
      await store.saveGym({
        trains: true,
        daysPerWeek: body.daysPerWeek,
        experience: body.experience,
        equipment: body.equipment,
        planChoice: body.planChoice,
        limitsNote: body.limitsNote || null,
      });
      await store.updateProfile({ onboardingStep: next });
      return next;
    }
  }
}

export function onboardingRoutes(app: App) {
  // PATCH /onboarding/step – saves one step, so closing the app resumes there (FR-0.7, T-3).
  app.patch('/onboarding/step', async (c) => {
    const body = await readBody(c, onboardingStepRequestSchema);
    const profile = await c.var.store.getProfile();
    if (profile?.onboardingCompletedAt) {
      throw new ApiFailure(409, 'ONBOARDING_ALREADY_COMPLETE', 'Onboarding is already finished.');
    }
    const onboardingStep = await saveStep(c.var.store, c.var.user, profile, body);
    return c.json({ onboardingStep });
  });

  // POST /onboarding/under-16 – the stop screen's "OK" (D-3, D-4). Deletes the sign-in of
  // someone who has no profile and gave an under-16 date of birth.
  app.post('/onboarding/under-16', async (c) => {
    const body = await readBody(c, under16RequestSchema);
    if (isOldEnough(body.dateOfBirth, body.today)) {
      throw new ApiFailure(400, 'VALIDATION', 'dateOfBirth: This date of birth is 16 or over.', {
        field: 'dateOfBirth',
      });
    }
    if (await c.var.store.getProfile()) {
      throw new ApiFailure(409, 'PROFILE_EXISTS', 'This account already has a profile.');
    }
    await c.var.deps.admin.deleteUser(c.var.user.id);
    return c.json({ deleted: true as const });
  });
}
