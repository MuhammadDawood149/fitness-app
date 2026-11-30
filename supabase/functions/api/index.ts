// Entry point for the Supabase Edge Function. Runs on Deno only.
import { app } from './src/app.ts';

Deno.serve(app.fetch);
