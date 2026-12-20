import { describe, expect, it } from 'vitest';
import { apiErrorSchema, healthResponseSchema } from '@easyfit/shared';
import { createApp } from './app.ts';
import { createFakeDeps } from './testing/fake-deps.ts';
import { call } from './testing/call.ts';

function setup() {
  const fake = createFakeDeps();
  fake.addUser('token-a');
  return { app: createApp(fake.deps), fake };
}

describe('GET /api/health', () => {
  it('returns 200 with { ok: true }, without a sign-in token', async () => {
    const { app } = setup();
    const res = await call(app, 'GET', '/health');

    expect(res.status).toBe(200);
    expect(healthResponseSchema.parse(res.body)).toEqual({ ok: true });
  });
});

describe('sign-in check', () => {
  it('refuses a request with no token (401, shared error shape)', async () => {
    const { app } = setup();
    const res = await call(app, 'GET', '/me');

    expect(res.status).toBe(401);
    expect(apiErrorSchema.parse(res.body).error.code).toBe('UNAUTHORIZED');
  });

  it('refuses an unknown or deleted token', async () => {
    const { app } = setup();
    expect((await call(app, 'GET', '/me', { token: 'not-a-real-token' })).status).toBe(401);
  });

  it('refuses a header that is not "Bearer <token>"', async () => {
    const { app } = setup();
    const res = await app.request('/api/me', { headers: { Authorization: 'token-a' } });
    expect(res.status).toBe(401);
  });

  it('does not reveal which routes exist to someone not signed in', async () => {
    const { app } = setup();
    expect((await call(app, 'GET', '/does-not-exist')).status).toBe(401);
  });
});

describe('crashes', () => {
  it('answer 500 in the shared error shape, without details', async () => {
    const fake = createFakeDeps();
    fake.addUser('token-a');
    const app = createApp({
      ...fake.deps,
      storeFor: (token, user) => ({
        ...fake.deps.storeFor(token, user),
        getProfile: () => Promise.reject(new Error('database is down')),
      }),
    });
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (e: unknown) => errors.push(e); // keep the test output clean
    try {
      const res = await call(app, 'GET', '/me?today=2026-12-20', { token: 'token-a' });
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' },
      });
      expect(errors).toHaveLength(1); // logged on the server for debugging
    } finally {
      console.error = original;
    }
  });
});

describe('unknown routes', () => {
  it('return 404 in the shared error shape', async () => {
    const { app } = setup();
    const res = await call(app, 'GET', '/does-not-exist', { token: 'token-a' });

    expect(res.status).toBe(404);
    expect(apiErrorSchema.parse(res.body).error.code).toBe('NOT_FOUND');
  });
});
