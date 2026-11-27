// The Hono backend. This file builds the app but does not start a server,
// so the same code runs on Deno (Edge Functions) and in Vitest (Node).
import { Hono } from 'hono';
import type { ApiError, HealthResponse } from '@easyfit/shared';

// Supabase sends requests for this function to /api/..., so every route lives under /api.
export const app = new Hono().basePath('/api');

// GET /health – used by checks and CI. Needs no sign-in token (SRS section 6).
app.get('/health', (c) => c.json<HealthResponse>({ ok: true }));

// Unknown routes and crashes still answer in the one error shape (SRS section 6).
app.notFound((c) =>
  c.json<ApiError>({ error: { code: 'NOT_FOUND', message: 'This route does not exist.' } }, 404),
);

app.onError((err, c) => {
  console.error(err);
  return c.json<ApiError>(
    { error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } },
    500,
  );
});
