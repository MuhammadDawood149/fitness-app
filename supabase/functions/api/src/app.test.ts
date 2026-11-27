import { describe, expect, it } from 'vitest';
import { apiErrorSchema, healthResponseSchema } from '@easyfit/shared';
import { app } from './app.ts';

describe('GET /api/health', () => {
  it('returns 200 with { ok: true }', async () => {
    const res = await app.request('/api/health');

    expect(res.status).toBe(200);
    expect(healthResponseSchema.parse(await res.json())).toEqual({ ok: true });
  });
});

describe('unknown routes', () => {
  it('return 404 in the shared error shape', async () => {
    const res = await app.request('/api/does-not-exist');

    expect(res.status).toBe(404);
    const body = apiErrorSchema.parse(await res.json());
    expect(body.error.code).toBe('NOT_FOUND');
  });
});
