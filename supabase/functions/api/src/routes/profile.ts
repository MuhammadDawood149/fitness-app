// Editing answers after onboarding (FR-0.17, FR-0.22, FR-0.23): PATCH /profile and POST /weights.
// Both recalculate targets when a formula input changes (D-10), and both ask before replacing a
// custom target (D-13, D-33).
import {
  isOldEnough,
  profilePatchRequestSchema,
  weightRequestSchema,
  type ChangeResponse,
} from '@easyfit/shared';
import type { ProfileRow, Store, TargetRow } from '../deps.ts';
import type { App } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { checkCustomTarget } from '../targets/custom-target.ts';
import {
  calculatedRow,
  formulaInput,
  targetView,
  type FormulaFields,
} from '../targets/for-profile.ts';
import { calculateTargets } from '../targets/targets.ts';
import { readBody } from '../validate.ts';

/** The profile, which must have finished onboarding (edits before that go through the steps). */
export async function finishedProfile(store: Store): Promise<ProfileRow> {
  const profile = await store.getProfile();
  if (!profile?.onboardingCompletedAt) {
    throw new ApiFailure(409, 'ONBOARDING_INCOMPLETE', 'Please finish onboarding first.');
  }
  return profile;
}

const FORMULA_FIELDS = ['sex', 'dateOfBirth', 'heightCm', 'activityLevel', 'goal', 'pace'] as const;

function formulaChanged(
  before: FormulaFields,
  beforeWeight: number | null,
  after: FormulaFields,
  afterWeight: number | null,
): boolean {
  return beforeWeight !== afterWeight || FORMULA_FIELDS.some((key) => before[key] !== after[key]);
}

/**
 * Saves a change to the answers and, if a formula input changed, today's new target.
 * `saveAnswers` writes the answers themselves; it runs AFTER the target (D-36), so if it fails
 * the same request can be sent again and will still see the change and recalculate.
 */
async function saveChange(args: {
  store: Store;
  today: string;
  before: { profile: ProfileRow; weightKg: number | null };
  after: { profile: ProfileRow; weightKg: number | null };
  confirmReplaceCustom: boolean | undefined;
  saveAnswers: () => Promise<void>;
}): Promise<ChangeResponse> {
  const { store, today, before, after } = args;
  const current = await store.currentTarget(today);
  const view = (row: TargetRow | null) =>
    row ? targetView(row, after.profile, after.weightKg, today) : null;

  if (!formulaChanged(before.profile, before.weightKg, after.profile, after.weightKg)) {
    await args.saveAnswers();
    return { needsConfirm: false, target: view(current) };
  }

  const input = formulaInput(after.profile, after.weightKg, today);
  if (!input) throw new Error('A finished profile always has every formula input');
  const calculated = calculatedRow(calculateTargets(input), today);

  if (current?.isCustom) {
    // Can the custom target stay? Only if it still passes the safety limits (D-33).
    const kept = checkCustomTarget(current.kcal, input);

    if (args.confirmReplaceCustom === undefined) {
      return { needsConfirm: true, canKeepCustom: kept.ok }; // nothing saved: ask first
    }
    if (args.confirmReplaceCustom === false) {
      if (!kept.ok) {
        throw new ApiFailure(
          409,
          'CUSTOM_TARGET_MUST_BE_REPLACED',
          'Your own target is outside the safe range after this change, so it has to be replaced.',
        );
      }
      // Keep the custom calories; the macros follow the new answers (D-9).
      const row: TargetRow = {
        validFrom: today,
        kcal: kept.kcal,
        proteinG: kept.proteinG,
        carbsG: kept.carbsG,
        fatG: kept.fatG,
        isCustom: true,
        formulaVersion: calculated.formulaVersion,
      };
      await store.saveTarget(row);
      await args.saveAnswers();
      return { needsConfirm: false, target: view(row) };
    }
  }

  await store.saveTarget(calculated);
  await args.saveAnswers();
  return { needsConfirm: false, target: view(calculated) };
}

export function profileRoutes(app: App) {
  // PATCH /profile – edit any onboarding answer (FR-0.22).
  app.patch('/profile', async (c) => {
    const body = await readBody(c, profilePatchRequestSchema);
    const store = c.var.store;
    const profile = await finishedProfile(store);
    const weight = await store.latestWeight(body.today);

    const { today, confirmReplaceCustom, ...answers } = body;
    const changes: Partial<ProfileRow> = Object.fromEntries(
      Object.entries(answers).filter(([, value]) => value !== undefined),
    );
    const updated: ProfileRow = { ...profile, ...changes };

    // Goal and pace must still fit together after the change (FR-0.12).
    if (updated.goal === 'maintain') {
      if (changes.pace) {
        throw new ApiFailure(400, 'VALIDATION', 'pace: Maintain has no pace.', { field: 'pace' });
      }
      updated.pace = null;
      changes.pace = null;
    } else if (updated.pace === null) {
      throw new ApiFailure(400, 'VALIDATION', 'pace: A pace is needed for this goal.', {
        field: 'pace',
      });
    }
    if (changes.dateOfBirth && !isOldEnough(changes.dateOfBirth, today)) {
      throw new ApiFailure(403, 'UNDER_16', 'EasyFit is for people aged 16 and over.');
    }

    const weightKg = weight?.weightKg ?? null;
    const result = await saveChange({
      store,
      today,
      before: { profile, weightKg },
      after: { profile: updated, weightKg },
      confirmReplaceCustom,
      saveAnswers: () => store.updateProfile(changes),
    });
    return c.json<ChangeResponse>(result);
  });

  // POST /weights – adds or replaces a day's weight (FR-0.23, FR-3.1) and recalculates the target
  // if it is the newest one (FR-0.17, T-9).
  app.post('/weights', async (c) => {
    const {
      today,
      date = today,
      weightKg,
      confirmReplaceCustom,
    } = await readBody(c, weightRequestSchema);
    const store = c.var.store;
    const profile = await finishedProfile(store);
    const before = await store.latestWeight(today);
    const isNewest = !before || date >= before.entryDate;

    const result = await saveChange({
      store,
      today,
      before: { profile, weightKg: before?.weightKg ?? null },
      after: { profile, weightKg: isNewest ? weightKg : before.weightKg },
      confirmReplaceCustom,
      saveAnswers: () => store.saveWeight({ entryDate: date, weightKg }),
    });
    return c.json<ChangeResponse>(result);
  });
}
