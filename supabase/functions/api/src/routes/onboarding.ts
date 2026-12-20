// Onboarding (FR-0.7 to FR-0.21): one route saves each step, one finishes onboarding,
// one stops under-16s.
import {
  isOldEnough,
  onboardingCompleteRequestSchema,
  onboardingStepRequestSchema,
  under16RequestSchema,
  type OnboardingStepRequest,
} from '@easyfit/shared';
import type { AuthUser, GymRow, ProfileRow, Store } from '../deps.ts';
import type { App } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { calculatedRow, formulaInput, targetView } from '../targets/for-profile.ts';
import { calculateTargets } from '../targets/targets.ts';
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

/** The first answer still missing before onboarding can finish, or null if all are in. */
function firstMissingAnswer(
  profile: ProfileRow,
  weightKg: number | null,
  gym: GymRow | null,
): string | null {
  if (profile.unitSystem === null) return 'unitSystem';
  if (profile.heightCm === null) return 'heightCm';
  if (weightKg === null) return 'weightKg';
  if (profile.activityLevel === null) return 'activityLevel';
  if (profile.goal === null) return 'goal';
  if (profile.goal !== 'maintain' && profile.pace === null) return 'pace';
  if (gym === null) return 'trains';
  // D-28: the database allows empty gym details during onboarding; finishing needs them all.
  if (gym.trains) {
    if (gym.daysPerWeek === null) return 'daysPerWeek';
    if (gym.experience === null) return 'experience';
    if (gym.equipment === null) return 'equipment';
    if (gym.planChoice === null) return 'planChoice';
  }
  return null;
}

export function onboardingRoutes(app: App) {
  // POST /onboarding/complete – checks every answer, saves today's calculated target and marks
  // onboarding done (FR-0.7, FR-0.14, FR-0.15). Safe to send twice: once finished, it just
  // returns the current target.
  app.post('/onboarding/complete', async (c) => {
    const { today } = await readBody(c, onboardingCompleteRequestSchema);
    const store = c.var.store;
    const [profile, weight, gym] = await Promise.all([
      store.getProfile(),
      store.latestWeight(today),
      store.getGym(),
    ]);
    const weightKg = weight?.weightKg ?? null;

    if (!profile || profile.onboardingStep < 7) {
      throw new ApiFailure(409, 'ONBOARDING_INCOMPLETE', 'Please finish the earlier steps first.');
    }

    if (profile.onboardingCompletedAt) {
      const current = await store.currentTarget(today);
      return c.json({
        needsConfirm: false as const,
        target: current ? targetView(current, profile, weightKg, today) : null,
      });
    }

    const missing = firstMissingAnswer(profile, weightKg, gym);
    const input = missing ? null : formulaInput(profile, weightKg, today);
    if (!input) {
      const field = missing ?? 'goal';
      throw new ApiFailure(
        409,
        'ONBOARDING_INCOMPLETE',
        `${field}: This answer is still missing.`,
        {
          field,
        },
      );
    }

    // D-36: the target first, then "done", so a failed request can simply be sent again.
    const row = calculatedRow(calculateTargets(input), today);
    await store.saveTarget(row);
    const now = c.var.deps.now().toISOString();
    await store.updateProfile({ onboardingCompletedAt: now, disclaimerAcceptedAt: now });

    return c.json({
      needsConfirm: false as const,
      target: targetView(row, profile, weightKg, today),
    });
  });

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
