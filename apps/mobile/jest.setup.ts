// Runs before every test file.
import '@/i18n'; // real English text, so tests read what users read
import { resetMockApi } from '@/testing/mock-api';
import { resetMockSupabase } from '@/testing/mock-supabase';

// No real Supabase or backend in tests: every test controls the answers
// (see src/testing/mock-supabase.ts and src/testing/mock-api.ts).
jest.mock('@/lib/supabase', () => jest.requireActual('@/testing/mock-supabase'));
jest.mock('@/lib/api', () => jest.requireActual('@/testing/mock-api'));

// Tests have no graphics chip: the body's view is there, but never starts drawing.
jest.mock('expo-gl', () => ({ GLView: () => null }));

beforeEach(() => {
  resetMockSupabase();
  resetMockApi();
});
