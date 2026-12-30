// Entry point for the Supabase Edge Function. Runs on Deno only.
// Supabase gives every Edge Function these 3 variables automatically, so no secrets need setting.
// The service-role key never leaves the server (NFR-0.5, D-4).
import { createApp } from './src/app.ts';
import { supabaseDeps } from './src/supabase-store.ts';

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

const app = createApp(
  supabaseDeps({
    url: env('SUPABASE_URL'),
    anonKey: env('SUPABASE_ANON_KEY'),
    serviceRoleKey: env('SUPABASE_SERVICE_ROLE_KEY'),
    // Optional, so they can be changed without a new deploy (FR-6.17).
    app: {
      minimumVersion: Deno.env.get('MINIMUM_APP_VERSION') ?? '0.1.0',
      maintenance: Deno.env.get('MAINTENANCE') === 'on',
    },
  }),
);

Deno.serve(app.fetch);
