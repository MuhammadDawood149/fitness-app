// Stops a build that mixes the test backend and the real one (FR-6.2, NFR-6.2, T6-2). EAS runs it
// before every build ("eas-build-pre-install" in package.json), with the settings of that build.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const NEEDED = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY', 'EXPO_PUBLIC_API_URL'];

/** The role in an old-style key; the new ones say it in their name. */
function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  const middle = key.split('.')[1];
  if (!middle) return false;
  try {
    return JSON.parse(Buffer.from(middle, 'base64url').toString()).role === 'service_role';
  } catch {
    return false;
  }
}

/** Everything that is wrong with the settings of a build; empty when it may go on. */
export function problems(profile, env, backends) {
  const found = [];
  const kind = profile === 'production' ? 'production' : 'development';
  const own = backends[kind];
  const other = backends[kind === 'production' ? 'development' : 'production'];
  if (!own) found.push(`backends.json has no ${kind} project yet`);
  for (const name of NEEDED) if (!env[name]) found.push(`${name} is empty`);
  for (const [name, value = ''] of Object.entries(env)) {
    if (!name.startsWith('EXPO_PUBLIC_')) continue;
    if (other && value.includes(other)) found.push(`${name} belongs to the other backend`);
    if (isSecretKey(value)) found.push(`${name} is a secret key and would be public in the app`);
  }
  for (const name of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_API_URL']) {
    if (own && env[name] && !env[name].startsWith(`https://${own}.supabase.co`))
      found.push(`${name} is not the ${kind} backend`);
  }
  if (kind === 'production' && env.EXPO_PUBLIC_BODY_TEST)
    found.push('EXPO_PUBLIC_BODY_TEST is only for test builds');
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const backends = JSON.parse(readFileSync(new URL('../backends.json', import.meta.url), 'utf8'));
  const found = problems(process.env.EAS_BUILD_PROFILE, process.env, backends);
  // Never prints a value, only its name.
  for (const problem of found) console.error(`Build settings: ${problem}`);
  if (found.length > 0) process.exit(1);
  console.log('Build settings are fine.');
}
