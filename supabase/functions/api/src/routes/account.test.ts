import { describe, expect, it } from 'vitest';
import { deletedResponseSchema, gymResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { TODAY, createFakeDeps } from '../testing/fake-deps.ts';
import { giveFinishedProfile } from '../testing/fixtures.ts';

function setup(options: { finished?: boolean } = {}) {
  const fake = createFakeDeps();
  const user = fake.addUser('token-a');
  const other = fake.addUser('token-b');
  if (options.finished !== false) giveFinishedProfile(fake.dataFor(user.id));
  giveFinishedProfile(fake.dataFor(other.id));
  const app = createApp(fake.deps);
  return { app, fake, user, other };
}

const details = {
  daysPerWeek: 4,
  experience: 'intermediate',
  equipment: 'full_gym',
  planChoice: 'suggest',
};

describe('PUT /gym-preferences (FR-0.18 to FR-0.21)', () => {
  it('saves "yes" with every detail', async () => {
    const { app, fake, user } = setup();
    const res = await call(app, 'PUT', '/gym-preferences', {
      token: 'token-a',
      body: { trains: true, ...details },
    });

    expect(res.status).toBe(200);
    expect(gymResponseSchema.parse(res.body).gym).toEqual({
      trains: true,
      ...details,
      limitsNote: null,
    });
    expect(fake.dataFor(user.id).gym).toEqual({ trains: true, ...details, limitsNote: null });
  });

  it('"not yet" clears the details (T-10)', async () => {
    const { app, fake, user } = setup();
    await call(app, 'PUT', '/gym-preferences', {
      token: 'token-a',
      body: { trains: true, ...details },
    });
    await call(app, 'PUT', '/gym-preferences', { token: 'token-a', body: { trains: false } });
    expect(fake.dataFor(user.id).gym).toMatchObject({
      trains: false,
      daysPerWeek: null,
      planChoice: null,
    });
  });

  it('refuses "yes" with details missing (D-28)', async () => {
    const { app } = setup();
    const res = await call(app, 'PUT', '/gym-preferences', {
      token: 'token-a',
      body: { trains: true, daysPerWeek: 3 },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('refuses before onboarding is finished', async () => {
    const { app } = setup({ finished: false });
    const res = await call(app, 'PUT', '/gym-preferences', {
      token: 'token-a',
      body: { trains: false },
    });
    expect(res.status).toBe(409);
  });
});

describe('DELETE /account (FR-0.24)', () => {
  it('T-13: after typing DELETE, the sign-in and all data are gone; the token stops working', async () => {
    const { app, fake, user } = setup();
    const res = await call(app, 'DELETE', '/account', {
      token: 'token-a',
      body: { confirm: 'DELETE' },
    });

    expect(res.status).toBe(200);
    expect(deletedResponseSchema.parse(res.body)).toEqual({ deleted: true });
    expect(fake.deletedUserIds).toEqual([user.id]);
    expect((await call(app, 'GET', `/me?today=${TODAY}`, { token: 'token-a' })).status).toBe(401);
  });

  it("deletes only the caller's account", async () => {
    const { app, fake, other } = setup();
    await call(app, 'DELETE', '/account', { token: 'token-a', body: { confirm: 'DELETE' } });

    expect(fake.dataFor(other.id).profile).not.toBeNull();
    expect((await call(app, 'GET', `/me?today=${TODAY}`, { token: 'token-b' })).status).toBe(200);
  });

  it('refuses without exactly "DELETE" typed', async () => {
    const { app, fake } = setup();
    for (const body of [{}, { confirm: 'delete' }, { confirm: 'DELETE ' }]) {
      const res = await call(app, 'DELETE', '/account', { token: 'token-a', body });
      expect(res.status).toBe(400);
    }
    expect(fake.deletedUserIds).toEqual([]);
  });

  it('works even before onboarding is finished', async () => {
    const { app, fake, user } = setup({ finished: false });
    const res = await call(app, 'DELETE', '/account', {
      token: 'token-a',
      body: { confirm: 'DELETE' },
    });
    expect(res.status).toBe(200);
    expect(fake.deletedUserIds).toEqual([user.id]);
  });
});
