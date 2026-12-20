// Targets (FR-0.15, FR-0.16).
import {
  ageOn,
  isOldEnough,
  targetsPreviewRequestSchema,
  type TargetsPreviewResponse,
} from '@easyfit/shared';
import type { App } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { calculateTargets } from '../targets/targets.ts';
import { readBody } from '../validate.ts';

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
}
