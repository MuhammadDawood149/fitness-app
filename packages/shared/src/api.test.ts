import { describe, expect, it } from 'vitest';
import { apiErrorSchema, healthResponseSchema } from './api.ts';

describe('healthResponseSchema', () => {
  it('accepts { ok: true }', () => {
    expect(healthResponseSchema.safeParse({ ok: true }).success).toBe(true);
  });

  it('rejects anything else', () => {
    expect(healthResponseSchema.safeParse({ ok: false }).success).toBe(false);
    expect(healthResponseSchema.safeParse({}).success).toBe(false);
  });
});

describe('apiErrorSchema', () => {
  it('accepts the SRS error shape', () => {
    const body = { error: { code: 'UNDER_16', message: 'You need to be 16 or older.' } };
    expect(apiErrorSchema.safeParse(body).success).toBe(true);
  });

  it('rejects an error without a code', () => {
    expect(apiErrorSchema.safeParse({ error: { message: 'x' } }).success).toBe(false);
  });
});
