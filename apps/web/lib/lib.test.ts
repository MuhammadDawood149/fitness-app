import { afterEach, expect, it, vi } from 'vitest';
import { deleteAccount } from './delete-account.ts';
import { legalHtml } from './legal.ts';

afterEach(() => vi.unstubAllGlobals());

it.each(['privacy', 'terms'] as const)('FR-6.12: shows the %s text from docs/legal', (name) => {
  const html = legalHtml(name);
  expect(html).toMatch(/^<h1>/);
  expect(html).not.toContain('title: EasyFit');
});

it('FR-6.14: deletes with the token of the signed-in user', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response('{}'));
  vi.stubGlobal('fetch', fetch);
  expect(await deleteAccount('https://project.example', 'token')).toBe(true);
  const [url, options] = fetch.mock.calls[0] ?? [];
  expect(url).toBe('https://project.example/functions/v1/api/account');
  expect(options).toMatchObject({
    method: 'DELETE',
    headers: { Authorization: 'Bearer token' },
    body: '{"confirm":"DELETE"}',
  });
});

it('says so when the backend refuses', async () => {
  vi.stubGlobal('fetch', async () => new Response('{}', { status: 401 }));
  expect(await deleteAccount('https://project.example', 'token')).toBe(false);
});
