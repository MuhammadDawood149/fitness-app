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

// The real one is slow to load, and the root layout uses it: the first test of a file would run out
// of time. Tests about notifications have their own stand-in.
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: async () => ({ granted: false, canAskAgain: false }),
  setNotificationChannelAsync: async () => null,
  getAllScheduledNotificationsAsync: async () => [],
  cancelScheduledNotificationAsync: async () => undefined,
  AndroidImportance: {},
}));

// Tests never send crash reports.
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), captureException: jest.fn() }));

beforeEach(() => {
  resetMockSupabase();
  resetMockApi();
});
