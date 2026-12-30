// "Delete account" on the website runs in a browser, which asks first if it may (FR-6.14).
import { expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { createFakeDeps } from '../testing/fake-deps.ts';

const SITE = 'https://easyfit.example';

function setup() {
  const fake = createFakeDeps();
  const user = fake.addUser('token-a');
  return { app: createApp(fake.deps), fake, user };
}

it('a browser may ask to delete an account', async () => {
  const res = await setup().app.request('/api/account', {
    method: 'OPTIONS',
    headers: { Origin: SITE, 'Access-Control-Request-Method': 'DELETE' },
  });
  expect(res.status).toBe(204);
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  expect(res.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
});

it.each([
  ['token-a', 200],
  ['wrong', 401],
])('it can read the answer with the token "%s"', async (token, status) => {
  const res = await setup().app.request('/api/account', {
    method: 'DELETE',
    headers: { Origin: SITE, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirm: 'DELETE' }),
  });
  expect(res.status).toBe(status);
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
});

it('other routes stay closed for websites', async () => {
  const res = await setup().app.request('/api/me', { headers: { Origin: SITE } });
  expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
});
