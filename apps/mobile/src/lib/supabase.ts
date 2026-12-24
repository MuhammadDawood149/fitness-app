// The one Supabase client the app uses for sign-up, sign-in and password reset (SRS section 6).
// Only the public URL and public (anon) key are in the app (NFR-0.5); they come from
// apps/mobile/.env, which is never committed.
import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import type { Session } from '@supabase/supabase-js';
import { secureStorage } from './secure-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY must be set in apps/mobile/.env ' +
      '(see .env.example).',
  );
}

// Supabase's own default name, written out because readSavedSession needs it too.
const storageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient(url, anonKey, {
  auth: {
    storageKey,
    storage: secureStorage,
    persistSession: true, // stay signed in across restarts (FR-0.4)
    autoRefreshToken: true,
    detectSessionInUrl: false, // there is no browser address bar in a phone app
    // Email links come back to the app with a one-time code that only this phone can exchange
    // for a session (D-38).
    flowType: 'pkce',
  },
});

/**
 * The sign-in saved on the phone, without checking or refreshing it (D-57). Supabase deletes it
 * when it stops being valid, so if it is there, the user is still signed in.
 */
export async function readSavedSession(): Promise<Session | null> {
  try {
    const raw = await secureStorage.getItem(storageKey);
    const saved = raw === null ? null : (JSON.parse(raw) as Partial<Session> | null);
    return saved?.refresh_token && saved.user?.id ? (saved as Session) : null;
  } catch {
    return null;
  }
}

// Refresh the session only while the app is on screen, as Supabase recommends for mobile apps.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});
