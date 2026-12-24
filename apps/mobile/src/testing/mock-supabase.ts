// A stand-in for the Supabase client in tests: no network, and each test decides the answers.
// jest.setup.ts swaps it in for '@/lib/supabase'.
import { act } from '@testing-library/react-native';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

type Listener = (event: AuthChangeEvent, session: Session | null) => void;
let listeners: Listener[] = [];

const ok = <T>(data: T) => Promise.resolve({ data, error: null });

export const auth = {
  getSession: jest.fn(),
  onAuthStateChange: jest.fn(),
  signUp: jest.fn(),
  signInWithPassword: jest.fn(),
  signInWithIdToken: jest.fn(),
  resend: jest.fn(),
  resetPasswordForEmail: jest.fn(),
  exchangeCodeForSession: jest.fn(),
  updateUser: jest.fn(),
  signOut: jest.fn(),
  startAutoRefresh: jest.fn(),
  stopAutoRefresh: jest.fn(),
};

export const supabase = { auth };

/** The sign-in saved on the phone, before Supabase has checked it. None by default. */
export const readSavedSession = jest.fn<Promise<Session | null>, []>();

/** The session after the latest sign-in or sign-out in this test, if any happened. */
let latest: { session: Session | null } | null = null;

function notify(event: AuthChangeEvent, session: Session | null) {
  latest = { session };
  for (const listener of listeners) listener(event, session);
}

/** Tells the app that the sign-in state changed, as Supabase would. Await it in tests. */
export async function emitAuth(event: AuthChangeEvent, session: Session | null) {
  await act(async () => {
    notify(event, session);
  });
}

export function fakeSession(email = 'sara@example.com'): Session {
  return {
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: 'user-1',
      email,
      aud: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: '2026-12-20T09:00:00Z',
    },
  };
}

/** Puts every method back to "works, signed out". Runs before each test. */
export function resetMockSupabase() {
  listeners = [];
  for (const fn of Object.values(auth)) fn.mockReset();
  readSavedSession.mockReset().mockResolvedValue(null);

  // getSession stands for "the session saved on the phone". Like real Supabase, a new listener
  // gets INITIAL_SESSION a moment later, with the session as it is at that moment: a sign-in
  // that happened first is not undone (null if nothing is saved or it can't be read).
  latest = null;
  auth.getSession.mockImplementation(() => ok({ session: null }));
  auth.onAuthStateChange.mockImplementation((listener: Listener) => {
    listeners.push(listener);
    Promise.resolve()
      .then(() => auth.getSession() as Promise<{ data: { session: Session | null } }>)
      .then(
        ({ data }) => listener('INITIAL_SESSION', latest ? latest.session : data.session),
        () => listener('INITIAL_SESSION', latest ? latest.session : null),
      );
    return {
      data: {
        subscription: {
          unsubscribe: () => {
            listeners = listeners.filter((l) => l !== listener);
          },
        },
      },
    };
  });
  auth.signUp.mockImplementation(() => ok({ user: { identities: [{}] }, session: null }));
  auth.signInWithPassword.mockImplementation(() => ok({ user: null, session: null }));
  auth.resend.mockImplementation(() => ok({}));
  auth.resetPasswordForEmail.mockImplementation(() => ok({}));
  auth.exchangeCodeForSession.mockImplementation(() => ok({ session: null }));
  auth.updateUser.mockImplementation(() => ok({ user: {} }));
  auth.signOut.mockImplementation(() => {
    notify('SIGNED_OUT', null);
    return Promise.resolve({ error: null });
  });
}

/** Makes the call succeed and sign the user in. Like real Supabase, the event comes a moment later. */
export function signsIn(email?: string) {
  return async () => {
    const session = fakeSession(email);
    await Promise.resolve();
    notify('SIGNED_IN', session);
    return { data: { user: session.user, session }, error: null };
  };
}
