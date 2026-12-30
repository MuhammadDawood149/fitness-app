// Targets (FR-0.15, FR-0.16).
import {
  ageOn,
  customTargetRequestSchema,
  isOldEnough,
  targetsPreviewRequestSchema,
  todayOnlyRequestSchema,
  type ChangeResponse,
  type TargetsPreviewResponse,
} from '@easyfit/shared';
import type { Store, TargetRow } from '../deps.ts';
import type { App } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import {
  checkCustomTarget,
  type CustomTargetRefusal,
  type CustomTargetResult,
} from '../targets/custom-target.ts';
import { calculatedRow, formulaInput, targetView } from '../targets/for-profile.ts';
import { FORMULA_VERSION, calculateTargets } from '../targets/targets.ts';
import { readBody } from '../validate.ts';
import { finishedProfile } from './profile.ts';

const REFUSAL_MESSAGES: Record<CustomTargetRefusal, (limit: number) => string> = {
  BELOW_MINIMUM: (limit) => `The lowest target allowed for you is ${limit} kcal.`,
  TOO_FAR_BELOW_TDEE: (limit) =>
    `A target below ${limit} kcal is more than 25% under your daily energy use.`,
  ABOVE_MAXIMUM: (limit) => `The highest target allowed is ${limit} kcal.`,
};

/** The finished profile's formula inputs for today, plus what targetView needs. */
export async function savedInputs(store: Store, today: string) {
  const profile = await finishedProfile(store);
  const weightKg = (await store.latestWeight(today))?.weightKg ?? null;
  const input = formulaInput(profile, weightKg, today);
  if (!input) throw new Error('A finished profile always has every formula input');
  return { profile, weightKg, input };
}

/** Answers 422 with the limit when a target isn't allowed (FR-0.16). */
export function refuseTarget(
  result: CustomTargetResult,
): asserts result is Extract<CustomTargetResult, { ok: true }> {
  if (!result.ok) {
    throw new ApiFailure(422, result.code, REFUSAL_MESSAGES[result.code](result.limitKcal), {
      limitKcal: result.limitKcal,
    });
  }
}

export function targetRoutes(app: App) {
  // POST /targets/preview – calculates from the given answers; saves nothing (FR-0.15).
  // Used by Step 7 and by the profile screen to show the effect of a change before saving.
  app.post('/targets/preview', async (c) => {
    const body = await readBody(c, targetsPreviewRequestSchema);
    if (!isOldEnough(body.dateOfBirth, body.today)) {
      throw new ApiFailure(403, 'UNDER_16', 'EasyFit is for people aged 16 and over.');
    }

    const targets = calculateTargets({
      sex: body.sex,
      ageYears: ageOn(body.dateOfBirth, body.today),
      heightCm: body.heightCm,
      weightKg: body.weightKg,
      activityLevel: body.activityLevel,
      goal: body.goal,
      pace: body.pace ?? undefined,
    });

    return c.json<TargetsPreviewResponse>({
      kcal: targets.kcal,
      proteinG: targets.proteinG,
      carbsG: targets.carbsG,
      fatG: targets.fatG,
      tdee: Math.round(targets.tdee),
      limitApplied: targets.limitApplied,
      lessPrecise: targets.lessPrecise,
    });
  });

  // PUT /targets/custom – the user's own calorie target, within the safety limits (FR-0.16, T-8).
  app.put('/targets/custom', async (c) => {
    const { today, kcal } = await readBody(c, customTargetRequestSchema);
    const { profile, weightKg, input } = await savedInputs(c.var.store, today);

    const result = checkCustomTarget(kcal, input);
    refuseTarget(result);

    const row: TargetRow = {
      validFrom: today,
      kcal: result.kcal,
      proteinG: result.proteinG,
      carbsG: result.carbsG,
      fatG: result.fatG,
      isCustom: true,
      formulaVersion: FORMULA_VERSION,
    };
    await c.var.store.saveTarget(row);
    return c.json<ChangeResponse>({
      needsConfirm: false,
      target: targetView(row, profile, weightKg, today),
    });
  });

  // DELETE /targets/custom – back to the calculated target (FR-0.16).
  app.delete('/targets/custom', async (c) => {
    const { today } = await readBody(c, todayOnlyRequestSchema);
    const { profile, weightKg, input } = await savedInputs(c.var.store, today);

    const row = calculatedRow(calculateTargets(input), today);
    await c.var.store.saveTarget(row);
    return c.json<ChangeResponse>({
      needsConfirm: false,
      target: targetView(row, profile, weightKg, today),
    });
  });
}
