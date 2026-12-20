// Runs before every test file.
import '@/i18n'; // real English text, so tests read what users read
import { resetMockSupabase } from '@/testing/mock-supabase';

// No real Supabase in tests: every test controls the answers (see src/testing/mock-supabase.ts).
jest.mock('@/lib/supabase', () => jest.requireActual('@/testing/mock-supabase'));

beforeEach(() => {
  resetMockSupabase();
});
