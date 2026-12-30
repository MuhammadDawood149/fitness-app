import { describe, expect, it } from 'vitest';
import { configResponseSchema, exportResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { createFakeDeps } from '../testing/fake-deps.ts';

function setup() {
  const fake = createFakeDeps();
  const user = fake.addUser('token-a');
  return { fake, user, app: createApp(fake.deps) };
}

it('FR-6.17: GET /config needs no sign-in', async () => {
  const { app, fake } = setup();
  fake.deps.config = { minimumVersion: '2.0.0', maintenance: true };
  const res = await call(app, 'GET', '/config');
  expect(res.status).toBe(200);
  expect(configResponseSchema.parse(res.body)).toEqual(fake.deps.config);
});

describe('POST /feedback (FR-6.16)', () => {
  it('saves the message without spaces around it', async () => {
    const { app, fake, user } = setup();
    const body = { message: '  Nice app ', appVersion: '0.1.0' };
    expect((await call(app, 'POST', '/feedback', { token: 'token-a', body })).status).toBe(200);
    expect(fake.dataFor(user.id).feedback).toEqual([{ message: 'Nice app', appVersion: '0.1.0' }]);
  });

  it.each([
    ['an empty message', { message: '  ', appVersion: '0.1.0' }],
    ['a message that is too long', { message: 'x'.repeat(1001), appVersion: '0.1.0' }],
    ['no version', { message: 'Hi' }],
  ])('refuses %s', async (_, body) => {
    const { app } = setup();
    expect((await call(app, 'POST', '/feedback', { token: 'token-a', body })).status).toBe(400);
  });
});

it('FR-6.13: GET /export answers with the tables, and needs a sign-in', async () => {
  const { app } = setup();
  const res = await call(app, 'GET', '/export', { token: 'token-a' });
  expect(exportResponseSchema.parse(res.body).tables).toHaveProperty('profiles');
  expect((await call(app, 'GET', '/export')).status).toBe(401);
});
