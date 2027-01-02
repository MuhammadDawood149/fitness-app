// One finished user on the throwaway backend, with some past days.
import { createClient } from '@supabase/supabase-js';
const { SUPABASE_URL, ANON_KEY, SERVICE_ROLE_KEY } = process.env;
const auth = { persistSession: false, autoRefreshToken: false };
const user = { email: 'robot@test.local', password: 'robot-test-1234' };
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth });
const made = await admin.auth.admin.createUser({
  ...user,
  email_confirm: true,
  user_metadata: { terms_accepted_at: new Date().toISOString() },
});
if (made.error) throw made.error;
const { data, error } = await createClient(SUPABASE_URL, ANON_KEY, {
  auth,
}).auth.signInWithPassword(user);
if (error) throw error;
const today = new Date().toISOString().slice(0, 10);
async function api(method, path, body) {
  const res = await globalThis.fetch(`${SUPABASE_URL}/functions/v1/api${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ today, ...body }),
  });
  if (!res.ok) throw new Error(`${path} ${res.status} ${await res.text()}`);
}
for (const step of [
  { step: 1, displayName: 'Ali', sex: 'male', dateOfBirth: '2003-06-15' },
  { step: 2, unitSystem: 'metric', heightCm: 175, weightKg: 80 },
  { step: 3, activityLevel: 'moderate' },
  { step: 4, goal: 'lose', pace: 'steady' },
  { step: 5, trains: true },
  { step: 6, daysPerWeek: 3, experience: 'beginner', equipment: 'full_gym', planChoice: 'suggest' },
])
  await api('PATCH', '/onboarding/step', step);
await api('POST', '/onboarding/complete', { disclaimerAccepted: true });
console.log('The test user is ready.');
