import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { problems } from './check-build.mjs';

const backends = { development: 'devdev', production: 'prodprod' };
const settings = (project) => ({
  EXPO_PUBLIC_SUPABASE_URL: `https://${project}.supabase.co`,
  EXPO_PUBLIC_API_URL: `https://${project}.supabase.co/functions/v1/api`,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_x',
});

test('T6-2: each build may only use its own backend', () => {
  assert.deepEqual(problems('preview', settings('devdev'), backends), []);
  assert.deepEqual(problems('production', settings('prodprod'), backends), []);
  assert.notEqual(problems('production', settings('devdev'), backends).length, 0);
  assert.notEqual(problems('preview', settings('prodprod'), backends).length, 0);
});

test('no production build before there is a production project', () => {
  const found = problems('production', settings('prodprod'), { ...backends, production: null });
  assert.match(found.join(), /no production project/);
});

test('a secret key or a missing setting stops the build', () => {
  const role = Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url');
  for (const key of ['sb_secret_x', `a.${role}.b`, '']) {
    const env = { ...settings('devdev'), EXPO_PUBLIC_SUPABASE_ANON_KEY: key };
    assert.equal(problems('preview', env, backends).length, 1);
  }
});

test('the store build has its own settings and no test screen', () => {
  const eas = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
  assert.equal(eas.build.production.environment, 'production');
  assert.equal(eas.build.production.autoIncrement, true); // FR-6.3
  assert.equal(eas.build.production.env, undefined);
  assert.notEqual(eas.build.preview.environment, 'production');
});
