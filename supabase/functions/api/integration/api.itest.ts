// "API tests" (D-37): the deployed-style function on a real local Supabase stack, called over
// HTTP exactly as the app will call it. Runs only in GitHub Actions (Docker), via
// `npm run test:integration`. The tests run in order and build on each other.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { ageOn } from '@easyfit/shared';
import { calculateTargets } from '../src/targets/targets.ts';

declare const process: { env: Record<string, string | undefined> };

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (set by the CI job)`);
  return value;
}

const SUPABASE_URL = env('SUPABASE_URL');
const ANON_KEY = env('SUPABASE_ANON_KEY');
const API = `${SUPABASE_URL}/functions/v1/api`;
const NO_SESSION = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

const admin = createClient(SUPABASE_URL, env('SUPABASE_SERVICE_ROLE_KEY'), { auth: NO_SESSION });
// Direct database access, only to check results (the service-role key has no table access, D-30).
const sql = postgres(env('SUPABASE_DB_URL'), { max: 1 });
afterAll(() => sql.end());

const today = new Date().toISOString().slice(0, 10); // the server's UTC date: always accepted
const year = Number(today.slice(0, 4));

interface TestUser {
  id: string;
  email: string;
  password: string;
  token: string;
  /** The public key plus this user's session: talks to the database directly, as the app could. */
  db: SupabaseClient;
}

async function newUser(label: string): Promise<TestUser> {
  const email = `${label}-${crypto.randomUUID()}@test.local`;
  const password = `pw-${crypto.randomUUID()}`;
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { terms_accepted_at: new Date().toISOString() }, // D-2
  });
  if (created.error) throw created.error;

  const db = createClient(SUPABASE_URL, ANON_KEY, { auth: NO_SESSION });
  const signedIn = await db.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  return {
    id: created.data.user.id,
    email,
    password,
    token: signedIn.data.session.access_token,
    db,
  };
}

async function api(method: string, path: string, options: { token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // not JSON: keep the text, so a failing test shows what came back
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, body: body as any };
}

/** How many rows this user owns in each Phase 0 table, plus their sign-in. */
async function rowsOwnedBy(userId: string) {
  const [counts] = await sql<
    { users: number; profiles: number; weights: number; targets: number; gym: number }[]
  >`
    select
      (select count(*)::int from auth.users where id = ${userId}) as users,
      (select count(*)::int from public.profiles where user_id = ${userId}) as profiles,
      (select count(*)::int from public.weight_entries where user_id = ${userId}) as weights,
      (select count(*)::int from public.daily_targets where user_id = ${userId}) as targets,
      (select count(*)::int from public.gym_preferences where user_id = ${userId}) as gym`;
  if (!counts) throw new Error('The count query returned no row');
  return counts;
}

// The worked example's answers (T-6). The birthday is chosen so the user is 21 or 22, whatever
// day the tests run; the expected numbers come from the same formula with that age.
const dateOfBirth = `${year - 22}-06-15`;
const expectedTarget = calculateTargets({
  sex: 'male',
  ageYears: ageOn(dateOfBirth, today),
  heightCm: 175,
  weightKg: 80,
  activityLevel: 'moderate',
  goal: 'lose',
  pace: 'steady',
});

describe('API tests on a real Supabase stack', () => {
  let a: TestUser;
  let b: TestUser;

  it('GET /health answers without a token', async () => {
    const res = await api('GET', '/health');
    expect(res).toEqual({ status: 200, body: { ok: true } });
  });

  it('every other route needs a real sign-in token', async () => {
    expect((await api('GET', `/me?today=${today}`)).status).toBe(401);
    expect((await api('GET', `/me?today=${today}`, { token: 'not-a-token' })).status).toBe(401);
  });

  it('a full onboarding works from Step 1 to Home (FR-0.7, FR-0.15)', async () => {
    a = await newUser('a');
    const steps = [
      { step: 1, displayName: 'Ali', sex: 'male', dateOfBirth },
      { step: 2, unitSystem: 'metric', heightCm: 175, weightKg: 80 },
      { step: 3, activityLevel: 'moderate' },
      { step: 4, goal: 'lose', pace: 'steady' },
      { step: 5, trains: true },
      {
        step: 6,
        daysPerWeek: 3,
        experience: 'beginner',
        equipment: 'full_gym',
        planChoice: 'suggest',
      },
    ];
    for (const body of steps) {
      const res = await api('PATCH', '/onboarding/step', {
        token: a.token,
        body: { today, ...body },
      });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
    }

    const done = await api('POST', '/onboarding/complete', {
      token: a.token,
      body: { today, disclaimerAccepted: true },
    });
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(done.body.target).toMatchObject({
      validFrom: today,
      kcal: expectedTarget.kcal,
      proteinG: expectedTarget.proteinG,
      carbsG: expectedTarget.carbsG,
      fatG: expectedTarget.fatG,
      isCustom: false,
    });

    const me = await api('GET', `/me?today=${today}`, { token: a.token });
    expect(me.body.onboarding).toEqual({ step: 7, completed: true });
    expect(me.body.gym).toMatchObject({ trains: true, planChoice: 'suggest' }); // T-11
    expect(me.body.currentWeight).toEqual({ entryDate: today, weightKg: 80 });
  });

  it("T-12: user B gets none of user A's data, through the API or the database", async () => {
    b = await newUser('b');

    const me = await api('GET', `/me?today=${today}`, { token: b.token });
    expect(me.body).toMatchObject({ profile: null, target: null, onboarding: { step: 1 } });

    // Directly with B's session, the way someone could bypass the backend (D-29).
    const profiles = await b.db.from('profiles').select('*').eq('user_id', a.id);
    expect(profiles.error).toBeNull();
    expect(profiles.data).toEqual([]);
    const everything = await b.db.from('daily_targets').select('*');
    expect(everything.data).toEqual([]);

    const changed = await b.db
      .from('profiles')
      .update({ display_name: 'Hacked' })
      .eq('user_id', a.id)
      .select();
    expect(changed.data).toEqual([]);
    const [aProfile] = await sql<
      { display_name: string }[]
    >`select display_name from public.profiles where user_id = ${a.id}`;
    expect(aProfile?.display_name).toBe('Ali');
  });

  it('T-8: a custom target below the limit is refused with the number to show', async () => {
    const res = await api('PUT', '/targets/custom', {
      token: a.token,
      body: { today, kcal: 1000 },
    });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toMatch(/BELOW_MINIMUM|TOO_FAR_BELOW_TDEE/);
    expect(res.body.error.limitKcal).toBeGreaterThan(1000);
  });

  it('T-9: with a custom target, a new weight asks first, then replaces it when confirmed', async () => {
    const custom = await api('PUT', '/targets/custom', {
      token: a.token,
      body: { today, kcal: 2500 },
    });
    expect(custom.status, JSON.stringify(custom.body)).toBe(200);
    expect(custom.body.target).toMatchObject({ kcal: 2500, isCustom: true });

    const ask = await api('POST', '/weights', { token: a.token, body: { today, weightKg: 78.5 } });
    expect(ask.body).toEqual({ needsConfirm: true, canKeepCustom: true });

    const replace = await api('POST', '/weights', {
      token: a.token,
      body: { today, weightKg: 78.5, confirmReplaceCustom: true },
    });
    expect(replace.status, JSON.stringify(replace.body)).toBe(200);
    expect(replace.body.target.isCustom).toBe(false);

    const [row] = await sql<{ weight_kg: string }[]>`
      select weight_kg from public.weight_entries where user_id = ${a.id} and entry_date = ${today}`;
    expect(Number(row?.weight_kg)).toBe(78.5); // one row per day, replaced (FR-0.23)
  });

  it('PATCH /profile and PUT /gym-preferences save through RLS', async () => {
    const patched = await api('PATCH', '/profile', {
      token: a.token,
      body: { today, activityLevel: 'light', displayName: 'Ali K' },
    });
    expect(patched.status, JSON.stringify(patched.body)).toBe(200);

    const gym = await api('PUT', '/gym-preferences', { token: a.token, body: { trains: false } });
    expect(gym.status, JSON.stringify(gym.body)).toBe(200);

    const [saved] = await sql<{ display_name: string; activity_level: string; trains: boolean }[]>`
      select p.display_name, p.activity_level, g.trains
      from public.profiles p join public.gym_preferences g using (user_id)
      where p.user_id = ${a.id}`;
    expect(saved).toEqual({ display_name: 'Ali K', activity_level: 'light', trains: false });
  });

  it('T-4: an under-15 date stops at Step 1 with nothing saved, and "OK" deletes the sign-in', async () => {
    const c = await newUser('c');
    const young = `${year - 15}-01-01`;

    const stop = await api('PATCH', '/onboarding/step', {
      token: c.token,
      body: { today, step: 1, displayName: 'Sara', sex: 'female', dateOfBirth: young },
    });
    expect(stop.status).toBe(403);
    expect(stop.body.error.code).toBe('UNDER_16');
    expect((await rowsOwnedBy(c.id)).profiles).toBe(0);

    const ok = await api('POST', '/onboarding/under-16', {
      token: c.token,
      body: { today, dateOfBirth: young },
    });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect((await rowsOwnedBy(c.id)).users).toBe(0);
  });

  it('T-13: DELETE /account removes the sign-in and every row; signing in again fails', async () => {
    expect(await rowsOwnedBy(a.id)).toMatchObject({ users: 1, profiles: 1, gym: 1 });

    const res = await api('DELETE', '/account', { token: a.token, body: { confirm: 'DELETE' } });
    expect(res).toEqual({ status: 200, body: { deleted: true } });

    expect(await rowsOwnedBy(a.id)).toEqual({
      users: 0,
      profiles: 0,
      weights: 0,
      targets: 0,
      gym: 0,
    });
    expect((await api('GET', `/me?today=${today}`, { token: a.token })).status).toBe(401);

    const again = await createClient(SUPABASE_URL, ANON_KEY, {
      auth: NO_SESSION,
    }).auth.signInWithPassword({
      email: a.email,
      password: a.password,
    });
    expect(again.error).not.toBeNull();

    // B is untouched.
    expect((await rowsOwnedBy(b.id)).users).toBe(1);
  });
});
