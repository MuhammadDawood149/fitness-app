// The Hono backend. This file builds the app but does not start a server,
// so the same code runs on Deno (Edge Functions) and in Vitest (Node).
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { ApiError, ConfigResponse, HealthResponse } from '@easyfit/shared';
import type { AppDeps } from './deps.ts';
import type { Env } from './env.ts';
import { ApiFailure } from './errors.ts';
import { accountRoutes } from './routes/account.ts';
import { entryRoutes } from './routes/entries.ts';
import { foodRoutes } from './routes/foods.ts';
import { gymRoutes } from './routes/gym.ts';
import { launchRoutes } from './routes/launch.ts';
import { meRoutes } from './routes/me.ts';
import { onboardingRoutes } from './routes/onboarding.ts';
import { profileRoutes } from './routes/profile.ts';
import { progressRoutes } from './routes/progress.ts';
import { suggestionRoutes } from './routes/suggestions.ts';
import { targetRoutes } from './routes/targets.ts';

export function createApp(deps: AppDeps) {
  // Supabase sends requests for this function to /api/..., so every route lives under /api.
  const app = new Hono<Env>().basePath('/api');

  // GET /health – used by checks and CI. Needs no sign-in token (SRS section 6).
  // Registered before the sign-in check, and it answers without calling next(), so the check
  // below never runs for it.
  app.get('/health', (c) => c.json<HealthResponse>({ ok: true }));

  // GET /config – the oldest app that still works (FR-6.17). Also without sign-in.
  app.get('/config', (c) => c.json<ConfigResponse>(deps.config));

  // The website may delete an account from a browser (FR-6.14). It still needs the sign-in token,
  // so any address may ask.
  app.use(
    '/account',
    cors({
      origin: '*',
      allowMethods: ['DELETE'],
      allowHeaders: ['Authorization', 'Content-Type'],
    }),
  );

  // Every other route needs a valid sign-in token: "Authorization: Bearer <token>".
  app.use('*', async (c, next) => {
    c.set('deps', deps);
    const token = /^Bearer (.+)$/.exec(c.req.header('Authorization') ?? '')?.[1];
    const user = token ? await deps.authenticate(token) : null;
    if (!token || !user) {
      throw new ApiFailure(401, 'UNAUTHORIZED', 'Please sign in again.');
    }
    c.set('user', user);
    c.set('store', deps.storeFor(token, user));
    await next();
  });

  meRoutes(app);
  onboardingRoutes(app);
  targetRoutes(app);
  profileRoutes(app);
  accountRoutes(app);
  foodRoutes(app);
  entryRoutes(app);
  gymRoutes(app);
  progressRoutes(app);
  suggestionRoutes(app);
  launchRoutes(app);

  // Unknown routes and crashes still answer in the one error shape (SRS section 6).
  app.notFound((c) =>
    c.json<ApiError>({ error: { code: 'NOT_FOUND', message: 'This route does not exist.' } }, 404),
  );

  app.onError((err, c) => {
    if (err instanceof ApiFailure) {
      return c.json<ApiError>(
        { error: { code: err.code, message: err.message, ...err.extra } },
        err.status,
      );
    }
    console.error(err);
    return c.json<ApiError>(
      { error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } },
      500,
    );
  });

  return app;
}
