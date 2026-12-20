// GET /me?today=YYYY-MM-DD – everything the app needs at start-up (FR-0.7, FR-0.26):
// where onboarding is up to, the answers so far, current weight and today's target.
import { meQuerySchema, type MeResponse } from '@easyfit/shared';
import type { App } from '../env.ts';
import { targetView } from '../targets/for-profile.ts';
import { readQuery } from '../validate.ts';

export function meRoutes(app: App) {
  app.get('/me', async (c) => {
    const { today } = readQuery(c, meQuerySchema);
    const store = c.var.store;

    const [profile, currentWeight, gym, target] = await Promise.all([
      store.getProfile(),
      store.latestWeight(today),
      store.getGym(),
      store.currentTarget(today),
    ]);

    return c.json<MeResponse>({
      profile,
      currentWeight,
      gym,
      target:
        profile && target
          ? targetView(target, profile, currentWeight?.weightKg ?? null, today)
          : null,
      onboarding: {
        step: profile?.onboardingStep ?? 1,
        completed: profile?.onboardingCompletedAt != null,
      },
    });
  });
}
