// The one Supabase client the app uses for sign-up, sign-in and password reset (SRS section 6).
// Only the public URL and public (anon) key are in the app (NFR-0.5); they come from
// apps/mobile/.env, which is never committed.
import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import { secureStorage } from './secure-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY must be set in apps/mobile/.env ' +
      '(see .env.example).',
  );
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: secureStorage,
    persistSession: true, // stay signed in across restarts (FR-0.4)
    autoRefreshToken: true,
    detectSessionInUrl: false, // there is no browser address bar in a phone app
    // Email links come back to the app with a one-time code that only this phone can exchange
    // for a session (D-38).
    flowType: 'pkce',
  },
});

// Refresh the session only while the app is on screen, as Supabase recommends for mobile apps.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});
