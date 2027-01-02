import { afterEach, expect, it, vi } from 'vitest';
import { deleteAccount } from './delete-account.ts';
import { legalHtml } from './legal.ts';
import { allTexts, linkTo } from './texts.ts';

afterEach(() => vi.unstubAllGlobals());

it.each(['privacy', 'terms'] as const)('FR-6.12: shows the %s text from docs/legal', (name) => {
  const html = legalHtml(name, 'en');
  expect(html).toMatch(/^<h1>/);
  expect(html).not.toContain('title: EasyFit');

  if (name === 'terms') expect(html).toContain('href="/privacy/"');

  // FR-7.15: the Urdu text has the same parts.
  const urdu = legalHtml(name, 'ur');
  expect(urdu).toMatch(/^<div dir="rtl"/);
  if (name === 'terms') expect(urdu).toContain('href="/ur/privacy/"');
  const count = (text: string) => ['<h2>', '<li>'].map((tag) => text.split(tag).length);
  expect(count(urdu)).toEqual(count(html));
});

it('FR-7.15: Urdu has as many features and pictures as English', () => {
  const { en, ur } = allTexts;
  expect(ur.home.features).toHaveLength(en.home.features.length);
  expect(ur.home.screens.map(([name]) => name)).toEqual(en.home.screens.map(([name]) => name));
  expect([linkTo('en', 'terms/'), linkTo('ur', 'terms/')]).toEqual(['/terms/', '/ur/terms/']);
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
