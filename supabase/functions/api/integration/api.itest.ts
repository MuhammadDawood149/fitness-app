// "API tests" (D-37): the deployed-style function on a real local Supabase stack, called over
// HTTP exactly as the app will call it. Runs only in GitHub Actions (Docker), via
// `npm run test:integration`. The tests run in order and build on each other.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { ageOn, mondayOf } from '@easyfit/shared';
import { calculateTargets } from '../src/targets/targets.ts';
import { makeIndex, searchIndex } from '../../../../apps/mobile/src/food/search.ts';

declare const process: { env: Record<string, string | undefined> };

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (set by the CI job)`);
  return value;
}

const SUPABASE_URL = env('SUPABASE_URL');
const ANON_KEY = env('SUPABASE_ANON_KEY');
const MAIL_URL = 'http://127.0.0.1:54324'; // the test inbox of the local stack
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

/** How many rows this user owns in each table, plus their sign-in. */
async function rowsOwnedBy(userId: string) {
  const [counts] = await sql<
    {
      users: number;
      profiles: number;
      weights: number;
      targets: number;
      gym: number;
      foods: number;
      entries: number;
      favourites: number;
      exercises: number;
      plans: number;
      workouts: number;
      checkIns: number;
      measurements: number;
      water: number;
      suggestions: number;
    }[]
  >`
    select
      (select count(*)::int from auth.users where id = ${userId}) as users,
      (select count(*)::int from public.profiles where user_id = ${userId}) as profiles,
      (select count(*)::int from public.weight_entries where user_id = ${userId}) as weights,
      (select count(*)::int from public.daily_targets where user_id = ${userId}) as targets,
      (select count(*)::int from public.gym_preferences where user_id = ${userId}) as gym,
      (select count(*)::int from public.foods where owner_id = ${userId}) as foods,
      (select count(*)::int from public.log_entries where user_id = ${userId}) as entries,
      (select count(*)::int from public.favourite_foods where user_id = ${userId}) as favourites,
      (select count(*)::int from public.exercises where owner_id = ${userId}) as exercises,
      (select count(*)::int from public.plans where user_id = ${userId}) as plans,
      (select count(*)::int from public.workout_sessions where user_id = ${userId}) as workouts,
      (select count(*)::int from public.check_ins where user_id = ${userId}) as "checkIns",
      (select count(*)::int from public.measurements where user_id = ${userId}) as measurements,
      (select count(*)::int from public.water_logs where user_id = ${userId}) as water,
      (select count(*)::int from public.proposals where user_id = ${userId})
        + (select count(*)::int from public.change_history where user_id = ${userId})
        + (select count(*)::int from public.watched_foods where user_id = ${userId})
        + (select count(*)::int from public.patterns where user_id = ${userId})
        + (select count(*)::int from public.suggestion_settings where user_id = ${userId})
        as suggestions`;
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

  // ---- Phase 1: food ----------------------------------------------------------------------

  const systemFoodId = crypto.randomUUID();
  const servingId = crypto.randomUUID();
  const entryId = crypto.randomUUID();
  let shake: { id: string; servings: { id: string }[] };

  it('Phase 1 T-1, T-2, T-3: search finds a system food, also misspelled', async () => {
    await sql`insert into public.foods (id, name, aliases, kcal_100g, protein_100g, carbs_100g, fat_100g, source)
      values (${systemFoodId}, 'Zzchapati', '{"zzroti"}', 297, 9.6, 46.4, 7.45, 'test')`;
    await sql`insert into public.food_servings (id, food_id, name, grams, is_default)
      values (${servingId}, ${systemFoodId}, '1 medium roti', 40, true)`;

    for (const q of ['zzroti', 'ZZchap', 'zzchappati']) {
      const res = await api('GET', `/foods/search?q=${q}`, { token: a.token });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(res.body.foods[0]).toMatchObject({
        id: systemFoodId,
        isCustom: false,
        per100g: { kcal: 297, proteinG: 9.6, carbsG: 46.4, fatG: 7.45 },
        servings: [{ id: servingId, name: '1 medium roti', grams: 40, isDefault: true }],
      });
    }
    const none = await api('GET', '/foods/search?q=xyzfood', { token: a.token });
    expect(none.body).toEqual({ foods: [] });
  });

  it('sends the whole food list, and only again after a change (P1-D-38)', async () => {
    const first = await api('GET', '/foods/system', { token: a.token });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body.foods.length).toBeGreaterThanOrEqual(300);
    expect(first.body.foods).toContainEqual(
      expect.objectContaining({ id: systemFoodId, aliases: ['zzroti'], isCustom: false }),
    );

    const known = `/foods/system?version=${encodeURIComponent(first.body.version)}`;
    const same = await api('GET', known, { token: a.token });
    expect(same.body).toEqual({ version: first.body.version, foods: null });

    await sql`update public.foods set is_hidden = true where id = ${systemFoodId}`;
    const hidden = await api('GET', known, { token: a.token });
    expect(hidden.body.foods).toHaveLength(first.body.foods.length - 1);
    await sql`update public.foods set is_hidden = false where id = ${systemFoodId}`;
    expect((await api('GET', known, { token: a.token })).body.foods).not.toBeNull();
  });

  it('T7-10: the password email is in the language of the account (FR-7.14)', async () => {
    const subjectFor = async (user: TestUser) => {
      const { error } = await user.db.auth.resetPasswordForEmail(user.email);
      expect(error).toBeNull();
      const inbox = `${MAIL_URL}/api/v1/search?query=${encodeURIComponent(`to:${user.email}`)}`;
      let mails: { ID: string; Subject: string }[] = [];
      await expect
        .poll(async () => (mails = (await (await fetch(inbox)).json()).messages).length)
        .toBe(1);
      const mail = await (await fetch(`${MAIL_URL}/api/v1/message/${mails[0]?.ID}`)).json();
      return { subject: mails[0]?.Subject, html: mail.HTML as string };
    };
    const english = await subjectFor(a); // no language saved: English
    expect(english.subject).toBe('Choose a new EasyFit password');
    expect(english.html).toContain('lang="en"');
    await b.db.auth.updateUser({ data: { language: 'ur' } });
    const urdu = await subjectFor(b);
    expect(urdu.subject).toBe('EasyFit کا نیا پاس ورڈ رکھیں');
    expect(urdu.html).toContain('dir="rtl"');
    expect(urdu.html).toContain('بٹن دبائیں');
  });

  it('searches on the phone like the database does (P1-D-38)', async () => {
    const list = await api('GET', '/foods/system', { token: a.token });
    const index = makeIndex([], list.body.foods);
    const names = (foods: { name: string }[]) => foods.map((food) => food.name).sort();
    const texts =
      'roti,biriyani,bryani,nihari,halem,karhai,lassi,anda,kela,samosa,xyzfood,chiken biryani,daal,' +
      'alu gosht,parata,chapati,doodh,banan,aple,zinger,piza,paneer,palak,kebab,gulab jamun,jalebi,' +
      'mango,qeema,choclate,almond,badam,whey,oats,chaawal,chaval,kichri,bindi,dahee,makkhan,چاول,روٹی,بریانی,كيلا,چکن';
    for (const text of texts.split(',')) {
      const path = `/foods/search?limit=50&q=${encodeURIComponent(text)}`;
      const database = names((await api('GET', path, { token: a.token })).body.foods);
      const phone = names(searchIndex(index, text));
      // The phone shows at most 20. Which of equally good foods come first may differ.
      if (database.length <= 20) expect(phone, text).toEqual(database);
      else expect(database, text).toEqual(expect.arrayContaining(phone));
    }
  });

  it('Phase 1 T-4, T-13: logging stores the calculated numbers, once, whatever the app sends', async () => {
    const body = {
      today,
      id: entryId,
      date: today,
      meal: 'lunch',
      foodId: systemFoodId,
      amount: { servingId, quantity: 2 },
      kcal: 10, // T-13: ignored
    };
    const first = await api('POST', '/entries', { token: a.token, body });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body.entry).toMatchObject({ grams: 80, kcal: 238, proteinG: 7.7 });
    const again = await api('POST', '/entries', { token: a.token, body });
    expect(again.body).toEqual(first.body);

    const day = await api('GET', `/days/${today}`, { token: a.token });
    expect(day.body.totals).toEqual({ kcal: 238, proteinG: 7.7, carbsG: 37.1, fatG: 6 });
    expect(day.body.meals[1].entries).toEqual([first.body.entry]);
    expect(day.body.target.kcal).toBeGreaterThanOrEqual(1200);
  });

  it('Phase 1 T-5: changing the food later does not change what was logged', async () => {
    await sql`update public.foods set kcal_100g = 100 where id = ${systemFoodId}`;
    const day = await api('GET', `/days/${today}`, { token: a.token });
    expect(day.body.totals.kcal).toBe(238);
  });

  it('Phase 1 T-9, T-11: change, delete, undo, and recent foods', async () => {
    const changed = await api('PATCH', `/entries/${entryId}`, {
      token: a.token,
      body: { meal: 'dinner', amount: { grams: 100 } },
    });
    expect(changed.body.entry).toMatchObject({ meal: 'dinner', grams: 100, kcal: 297 });

    expect((await api('DELETE', `/entries/${entryId}`, { token: a.token })).status).toBe(200);
    const empty = await api('GET', `/days/${today}`, { token: a.token });
    expect(empty.body.totals.kcal).toBe(0);

    const undone = await api('POST', `/entries/${entryId}/restore`, { token: a.token });
    expect(undone.body).toEqual(changed.body);

    const recent = await api('GET', '/foods/recent', { token: a.token });
    expect(recent.body.recent).toHaveLength(1);
    expect(recent.body.recent[0]).toMatchObject({ grams: 100, food: { id: systemFoodId } });
  });

  it('custom foods: create, change, favourite, copy a meal', async () => {
    const food = {
      name: 'Zzsecret shake',
      per100g: { kcal: 100, proteinG: 20, carbsG: 5, fatG: 1 },
      servings: [{ name: '1 glass', grams: 250, isDefault: true }],
    };
    const created = await api('POST', '/foods', { token: a.token, body: food });
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    shake = created.body.food;

    const changed = await api('PATCH', `/foods/${shake.id}`, {
      token: a.token,
      body: {
        ...food,
        servings: [
          { id: shake.servings[0]?.id, name: '1 glass', grams: 300, isDefault: false },
          { name: '1 cup', grams: 200, isDefault: true },
        ],
      },
    });
    expect(changed.body.food.servings).toMatchObject([
      { name: '1 cup', isDefault: true },
      { id: shake.servings[0]?.id, grams: 300, isDefault: false },
    ]);

    const favourite = await api('PUT', `/favourites/${shake.id}`, { token: a.token });
    expect(favourite.status, JSON.stringify(favourite.body)).toBe(200);
    const favourites = await api('GET', '/favourites', { token: a.token });
    expect(favourites.body).toEqual({ foods: [changed.body.food] });
    const mine = await api('GET', '/foods/mine', { token: a.token });
    expect(mine.body).toEqual({ foods: [changed.body.food] });

    const copied = await api('POST', '/days/2026-01-05/copy-meal', {
      token: a.token,
      body: { today, fromDate: today, meal: 'dinner' },
    });
    expect(copied.status, JSON.stringify(copied.body)).toBe(200);
    expect(copied.body.entries).toMatchObject([{ date: '2026-01-05', grams: 100, kcal: 297 }]);
  });

  it("Phase 1 T-7: user B can't find, open, log or change user A's food and entries", async () => {
    const found = await api('GET', '/foods/search?q=zzsecret', { token: b.token });
    expect(found.body).toEqual({ foods: [] });
    expect((await api('GET', `/foods/${shake.id}`, { token: b.token })).status).toBe(404);
    expect((await api('DELETE', `/foods/${shake.id}`, { token: b.token })).status).toBe(404);
    expect((await api('DELETE', `/entries/${entryId}`, { token: b.token })).status).toBe(404);
    expect((await b.db.from('log_entries').select('*')).data).toEqual([]);
    expect((await b.db.from('foods').select('*').eq('id', shake.id)).data).toEqual([]);
  });

  it('FR-1.6: only an admin can add a system food', async () => {
    const body = {
      name: 'Zzadmin daal',
      per100g: { kcal: 90, proteinG: 5, carbsG: 12, fatG: 2.5 },
      servings: [{ name: '1 bowl', grams: 200, isDefault: true }],
      source: 'test',
      isEstimate: true,
    };
    const refused = await api('POST', '/admin/foods', { token: a.token, body });
    expect(refused.status).toBe(403);

    const boss = await newUser('admin');
    const made = await admin.auth.admin.updateUserById(boss.id, {
      app_metadata: { role: 'admin' },
    });
    expect(made.error).toBeNull();
    // The role is part of the sign-in token, so they sign in again (P1-D-7).
    const signedIn = await boss.db.auth.signInWithPassword(boss);
    const token = signedIn.data.session?.access_token ?? '';
    const added = await api('POST', '/admin/foods', { token, body });
    expect(added.status, JSON.stringify(added.body)).toBe(200);
    expect(added.body.food).toMatchObject({ isCustom: false, isEstimate: true });

    const found = await api('GET', '/foods/search?q=zzadmin', { token: a.token });
    expect(found.body.foods).toEqual([added.body.food]);
  });

  // ---- Phase 2: gym -------------------------------------------------------------------------

  const workoutId = crypto.randomUUID();
  let planDay: { id: string; name: string; exercises: { exerciseId: string }[] };

  it('Phase 2 T2-1 to T2-3: every suggestion has a real template', async () => {
    for (const daysPerWeek of [2, 3, 4, 5, 6])
      for (const experience of ['beginner', 'advanced'])
        for (const equipment of ['full_gym', 'home_dumbbells', 'bodyweight']) {
          await sql`insert into public.gym_preferences
            (user_id, trains, days_per_week, experience, equipment, plan_choice)
            values (${a.id}, true, ${daysPerWeek}, ${experience}, ${equipment}, 'suggest')
            on conflict (user_id) do update set trains = true, days_per_week = excluded.days_per_week,
              experience = excluded.experience, equipment = excluded.equipment`;
          const res = await api('GET', '/plans/suggestion', { token: a.token });
          expect(res.status, JSON.stringify(res.body)).toBe(200);
          expect(res.body.template).toMatchObject({ equipment });
          expect(res.body.fewerDays).toBe(res.body.template.daysPerWeek < daysPerWeek);
        }
  });

  it('Phase 2: picks a template, changes the plan, and adds an exercise', async () => {
    const query = '/templates?days=3&equipment=full_gym';
    const { templates } = (await api('GET', query, { token: a.token })).body;
    expect(templates).toHaveLength(4);
    const template = templates.find((t: { split: string }) => t.split === 'full_body');
    const detail = await api('GET', `/templates/${template.id}`, { token: a.token });

    const created = await api('POST', '/plans', {
      token: a.token,
      body: { templateId: template.id, weekdays: [1, 3, 5] },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    const { plan } = created.body;
    expect(plan.days).toMatchObject(
      detail.body.template.days.map((day: object, i: number) => ({ ...day, weekday: 1 + 2 * i })),
    );

    const mine = await api('POST', '/exercises', {
      token: a.token,
      body: {
        name: 'Zzmy lift',
        primaryMuscle: 'back',
        equipmentLevels: ['full_gym', 'home_dumbbells'],
        type: 'weight_reps',
        loadType: 'dumbbell',
      },
    });
    expect(mine.status, JSON.stringify(mine.body)).toBe(200);
    const library = await api('GET', '/exercises', { token: a.token });
    expect(library.body.exercises.length).toBeGreaterThan(80);
    expect(library.body.exercises).toContainEqual(mine.body.exercise);

    const [first, second] = plan.days;
    const added = {
      exerciseId: mine.body.exercise.id,
      sets: 3,
      repMin: 8,
      repMax: 12,
      restSeconds: 60,
    };
    const days = [
      { ...second, weekday: 1 },
      { ...first, weekday: 3, name: 'Mine', exercises: [added, ...first.exercises] },
    ];
    const changed = await api('PATCH', `/plans/${plan.id}`, {
      token: a.token,
      body: { name: 'My plan', days },
    });
    expect(changed.status, JSON.stringify(changed.body)).toBe(200);
    const { createdAt } = plan;
    expect(createdAt).toEqual(expect.any(String));
    expect(changed.body.plan).toEqual({
      id: plan.id,
      name: 'My plan',
      lightUntil: null,
      createdAt,
      days,
    });
    expect((await api('GET', '/plans/active', { token: a.token })).body).toEqual(changed.body);
    planDay = changed.body.plan.days[1];
  });

  it('Phase 2 T2-7, T2-11: a workout is saved once, and gives the numbers for records', async () => {
    const exerciseId = planDay.exercises[0]?.exerciseId;
    const at = (minute: number) => new Date(Date.now() + minute * 60_000).toISOString();
    const set = (setNumber: number, weightKg: number, reps: number) => {
      const id = crypto.randomUUID();
      return { id, exerciseId, setNumber, weightKg, reps, seconds: null, completedAt: at(-50) };
    };
    const body = {
      today,
      planDayId: planDay.id,
      name: planDay.name,
      date: today,
      startedAt: at(-60),
      finishedAt: at(-10),
      note: 'Good',
      feel: 4,
      sets: [set(1, 60, 4), set(2, 45.359, 15), set(3, 45.359, 12)],
    };
    const first = await api('PUT', `/sessions/${workoutId}`, { token: a.token, body });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body.workout.sets).toMatchObject(
      body.sets.map(({ id, weightKg, reps }) => ({ id, weightKg, reps })),
    );
    const again = await api('PUT', `/sessions/${workoutId}`, { token: a.token, body });
    expect(again.body).toEqual(first.body);
    const list = await api('GET', `/sessions?from=${today}&to=${today}`, { token: a.token });
    expect(list.body).toEqual({ workouts: [first.body.workout] });

    const { progress } = (await api('GET', '/exercises/progress', { token: a.token })).body;
    expect(progress).toEqual([
      {
        exerciseId,
        lastDate: today,
        last: body.sets.map(({ weightKg, reps }) => ({ weightKg, reps, seconds: null })),
        secondLast: [],
        bests: { oneRepMaxKg: 68, heaviestKg: 60, repsAt: { '60': 4, '45.359': 15 } },
      },
    ]);

    // A second workout, for a day that is no longer in the plan.
    const id = crypto.randomUUID();
    const next = { ...body, planDayId: crypto.randomUUID(), startedAt: at(-5), finishedAt: at(0) };
    const second = await api('PUT', `/sessions/${id}`, {
      token: a.token,
      body: { ...next, sets: [set(1, 60, 5)] },
    });
    expect(second.status, JSON.stringify(second.body)).toBe(200);
    expect(second.body.workout.planDayId).toBeNull();
    const detail = await api('GET', `/sessions/${id}`, { token: a.token });
    expect(detail.body.progressBefore).toEqual(progress);

    const history = await api('GET', `/exercises/${exerciseId}/history`, { token: a.token });
    expect(history.body.workouts.map((w: { sessionId: string }) => w.sessionId)).toEqual([
      id,
      workoutId,
    ]);
  });

  it("Phase 2 T2-12: user B can't reach user A's plan and workouts", async () => {
    expect((await api('GET', `/sessions/${workoutId}`, { token: b.token })).status).toBe(404);
    expect((await api('DELETE', `/sessions/${workoutId}`, { token: b.token })).status).toBe(404);
    expect((await api('GET', '/plans/active', { token: b.token })).body).toEqual({ plan: null });
    expect((await api('GET', '/exercises/progress', { token: b.token })).body.progress).toEqual([]);
    for (const table of ['plans', 'plan_days', 'workout_sessions', 'session_sets'])
      expect((await b.db.from(table).select('*')).data, table).toEqual([]);
  });

  it('Phase 3: check-in, measurements, water, weights, streaks and the summary', async () => {
    const send = (method: string, path: string, body: object) =>
      api(method, path, { token: a.token, body: { today, ...body } });
    const get = async (path: string) => (await api('GET', path, { token: a.token })).body;

    const answers = {
      energy: 4,
      sleepHours: 7.5,
      sleepQuality: 3,
      mood: 5,
      note: 'Good day',
      symptoms: [{ symptom: 'bloating', severity: 'mild' }],
      pains: [
        { bodyPart: 'knee', side: 'left', level: 8, duringWorkout: true, sessionId: workoutId },
      ],
    };
    const saved = { status: 200, body: { checkIn: { date: today, ...answers }, seeDoctor: true } };
    expect(await send('PUT', `/check-ins/${today}`, answers)).toEqual(saved);
    expect(await send('PUT', `/check-ins/${today}`, answers)).toEqual(saved); // T3-8
    expect((await get(`/check-ins?from=${today}&to=${today}`)).checkIns).toHaveLength(1);

    const none = { hips: null, chest: null, neck: null, arm: null, thigh: null };
    const measured = await send('POST', '/measurements', { date: today, waist: 81.3, ...none });
    expect(measured.body.measurements).toEqual([{ date: today, waist: 81.3, ...none }]);

    await send('PUT', `/water/${today}`, { glasses: 2, goalGlasses: 10 });
    const day = await get(`/days/${today}`);
    expect(day).toMatchObject({ checkedIn: true, water: { glasses: 2, goalGlasses: 10 } });

    expect((await get('/progress/weight')).weights.at(-1).date).toBe(today);
    const streaks = await get(`/streaks?today=${today}`);
    expect(streaks.checkIn).toEqual({ current: 1, longest: 1 });

    const monday = mondayOf(today);
    const { summary } = await get(`/summaries/weekly?today=${today}&week=${monday}`);
    expect(summary).toMatchObject({ week: monday, checkIns: 1, commonSymptom: 'bloating' });
    expect(summary.daysLogged).toBeGreaterThan(0);
    expect(summary.workoutsPlanned).not.toBeNull();
    expect((await get(`/summaries/weekly?today=${today}`)).weeks).not.toContain(monday);
  });

  it("Phase 3 T3-9: user B can't reach user A's check-ins and measurements", async () => {
    const range = `/check-ins?from=${today}&to=${today}`;
    expect((await api('GET', range, { token: b.token })).body.checkIns).toEqual([]);
    expect((await api('GET', '/measurements', { token: b.token })).body.measurements).toEqual([]);
    for (const table of [
      'check_ins',
      'check_in_symptoms',
      'check_in_pain',
      'measurements',
      'water_logs',
    ])
      expect((await b.db.from(table).select('*')).data, table).toEqual([]);
  });

  it('Phase 5: the daily run, a lighter week and a calorie change, applied and undone', async () => {
    const send = (method: string, path: string, body: object = {}) =>
      api(method, path, { token: a.token, body: { today, ...body } });
    const view = () => api('GET', `/suggestions?today=${today}`, { token: a.token });
    const plan = async () => (await api('GET', '/plans/active', { token: a.token })).body.plan;
    const target = async () =>
      (await api('GET', `/me?today=${today}`, { token: a.token })).body.target;
    // What the daily run would propose with weeks of data, saved the way the backend saves it.
    const propose = async (change: { type: string } & Record<string, unknown>) => {
      const row = {
        user_id: a.id,
        type: change.type,
        change,
        created_on: today,
        expires_on: today,
      };
      const saved = await a.db.from('proposals').insert(row).select('id').single();
      if (saved.error) throw saved.error;
      return (saved.data as { id: string }).id;
    };

    const run = await send('POST', '/suggestions/run');
    expect(run.status, JSON.stringify(run.body)).toBe(200);
    expect(run.body.settings.enabled).toBe(true);
    // The knee pain of level 8 may show as a pattern, but never as a proposal (T5-5).
    expect(run.body.open).toEqual([]);

    const before = await plan();
    const light = await propose({
      type: 'lighter_week',
      evidence: { sessions: 3, hardSessions: 2, averageEnergy: 2 },
    });
    expect((await view()).body.open).toHaveLength(1);
    expect((await plan()).lightUntil).toBeNull(); // FR-5.6
    const approved = await send('POST', `/proposals/${light}/approve`);
    expect(approved.body.decided[0]).toMatchObject({ status: 'applied', canUndo: true });
    expect((await plan()).lightUntil).not.toBeNull();
    expect((await send('POST', `/proposals/${light}/undo`)).status).toBe(200);
    expect(await plan()).toEqual(before);

    const old = await target();
    const { goal } = (await api('GET', `/me?today=${today}`, { token: a.token })).body.profile;
    const calories = await propose({
      type: 'adjust_calories',
      fromKcal: old.kcal,
      toKcal: old.kcal + 100,
      evidence: { goal, trendChangeKg: 0, daysLogged: 20 },
    });
    await send('POST', `/proposals/${calories}/approve`);
    expect(await target()).toMatchObject({ kcal: old.kcal + 100, isCustom: true });
    await send('POST', `/proposals/${calories}/undo`);
    expect(await target()).toMatchObject({ kcal: old.kcal, isCustom: old.isCustom });

    const { foods } = (await api('GET', '/foods/mine', { token: a.token })).body;
    const watched = await send('PUT', `/watched-foods/${foods[0].id}`, { symptom: 'bloating' });
    expect(watched.body.watched).toHaveLength(1);
    const off = await send('PUT', '/suggestions/settings', { enabled: false, types: [] });
    expect(off.body.settings).toEqual({ enabled: false, types: [] });

    // T5-15
    const other = await api('GET', `/suggestions?today=${today}`, { token: b.token });
    expect(other.body).toMatchObject({ open: [], decided: [], patterns: [], watched: [] });
    for (const table of ['patterns', 'proposals', 'change_history', 'watched_foods'])
      expect((await b.db.from(table).select('*')).data, table).toEqual([]);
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

  it('Phase 6: the version check, feedback, and an export with only the own data', async () => {
    const config = await api('GET', '/config');
    expect(config).toMatchObject({ status: 200, body: { maintenance: false } });
    const body = { message: 'Nice app', appVersion: '0.1.0' };
    expect((await api('POST', '/feedback', { token: a.token, body })).status).toBe(200);
    const { tables } = (await api('GET', '/export', { token: a.token })).body;
    expect(tables.feedback).toMatchObject([{ user_id: a.id, message: 'Nice app' }]);
    expect(tables.profiles).toHaveLength(1);
    // T6-10: B's export has nothing of A.
    const other = JSON.stringify((await api('GET', '/export', { token: b.token })).body);
    expect(other).not.toContain(a.id);
  });

  it('T-13: DELETE /account removes the sign-in and every row; signing in again fails', async () => {
    expect(await rowsOwnedBy(a.id)).toMatchObject({
      users: 1,
      profiles: 1,
      gym: 1,
      foods: 1,
      favourites: 1,
      exercises: 1,
      plans: 1,
      workouts: 2,
      checkIns: 1,
      measurements: 1,
      water: 1,
    });
    expect((await rowsOwnedBy(a.id)).entries).toBeGreaterThan(0);
    expect((await rowsOwnedBy(a.id)).suggestions).toBeGreaterThan(0);

    const res = await api('DELETE', '/account', { token: a.token, body: { confirm: 'DELETE' } });
    expect(res).toEqual({ status: 200, body: { deleted: true } });

    expect(await rowsOwnedBy(a.id)).toEqual({
      users: 0,
      profiles: 0,
      weights: 0,
      targets: 0,
      gym: 0,
      foods: 0,
      entries: 0,
      favourites: 0,
      exercises: 0,
      plans: 0,
      workouts: 0,
      checkIns: 0,
      measurements: 0,
      water: 0,
      suggestions: 0,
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
