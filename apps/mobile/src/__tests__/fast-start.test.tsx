// Home opens from data saved on the phone, without waiting for the network (NFR-0.2, T-14, D-57).
import * as SecureStore from 'expo-secure-store';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { forgetSavedMe, readSavedMe, saveMe } from '@/lib/saved-me';
import { ApiError, api, completedMe, fullTarget, meAtStep } from '@/testing/mock-api';
import { auth, emitAuth, fakeSession, readSavedSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItemAsync: jest.fn((k: string) => Promise.resolve(store.get(k) ?? null)),
    setItemAsync: jest.fn((k: string, v: string) => {
      store.set(k, v);
      return Promise.resolve();
    }),
    deleteItemAsync: jest.fn((k: string) => {
      store.delete(k);
      return Promise.resolve();
    }),
  };
});

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const never = () => new Promise<never>(() => undefined);

beforeEach(async () => {
  await forgetSavedMe();
  store.clear();
});

/** Lets everything already under way finish (the router's test tools freeze the clock). */
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)));

/** Signed in on this phone, with Supabase still busy refreshing the sign-in. */
function supabaseStillRefreshing() {
  readSavedSession.mockResolvedValue(fakeSession());
  auth.getSession.mockImplementation(never);
}

it('shows Home from the saved copy while Supabase and the backend are still busy', async () => {
  await saveMe('user-1', completedMe());
  supabaseStillRefreshing();
  api.me.mockImplementation(never);

  await renderApp();

  await waitFor(() => expect(screen).toHavePathname('/home'));
  expect(screen.getByText('1,800 kcal')).toBeOnTheScreen();
});

it('replaces the saved numbers when the fresh answer arrives, and saves those', async () => {
  await saveMe('user-1', completedMe());
  supabaseStillRefreshing();
  const fresh = { ...completedMe(), target: { ...fullTarget, kcal: 1900 } };
  let answer: (me: typeof fresh) => void = () => undefined;
  api.me.mockImplementation(() => new Promise((resolve) => (answer = resolve)));

  await renderApp();
  await waitFor(() => expect(screen.getByText('1,800 kcal')).toBeOnTheScreen());
  await act(async () => answer(fresh));

  await waitFor(() => expect(screen.getByText('1,900 kcal')).toBeOnTheScreen());
  await waitFor(() => expect(store.get('easyfit.me.0')).toContain('"kcal":1900'));
});

it('keeps a signed-in user on Home when the phone is offline', async () => {
  await saveMe('user-1', completedMe());
  readSavedSession.mockResolvedValue(fakeSession());
  // Offline, Supabase can't refresh the old sign-in and reports no session.
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  api.me.mockRejectedValue(new ApiError(0, 'NETWORK', 'offline'));

  await renderApp();

  await waitFor(() => expect(screen).toHavePathname('/home'));
  await settle();
  expect(screen).toHavePathname('/home');
  expect(screen.getByText('1,800 kcal')).toBeOnTheScreen();
});

it('goes to Welcome when Supabase says the saved sign-in is no longer valid', async () => {
  await saveMe('user-1', completedMe());
  supabaseStillRefreshing();
  api.me.mockImplementation(never);
  await renderApp();
  await waitFor(() => expect(screen).toHavePathname('/home'));

  await emitAuth('SIGNED_OUT', null);

  await waitFor(() => expect(screen).toHavePathname('/welcome'));
  await waitFor(() => expect(store.size).toBe(0));
});

it("never shows another user's saved data", async () => {
  await saveMe('someone-else', completedMe());
  supabaseStillRefreshing();
  api.me.mockImplementation(never);

  await renderApp();
  await settle();

  expect(screen).toHavePathname('/');
  expect(screen.queryByText('1,800 kcal')).toBeNull();
});

it('deletes the saved copy on sign-out', async () => {
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
  await renderApp();
  await waitFor(() => expect(screen).toHavePathname('/home'));
  await waitFor(() => expect(store.get('easyfit.me.0')).toContain('"kcal":1800'));

  await fireEvent.press(screen.getByRole('button', { name: 'Your profile' }));
  await waitFor(() => expect(screen).toHavePathname('/profile'));
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));

  await waitFor(() => expect(screen).toHavePathname('/welcome'));
  await waitFor(() => expect(store.size).toBe(0));
});

it('does not save anything until onboarding is finished', async () => {
  auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
  api.me.mockResolvedValue(meAtStep(3));
  await renderApp();
  await waitFor(() => expect(screen).toHavePathname('/onboarding/activity'));
  expect(store.size).toBe(0);
});

it('treats a damaged saved copy as missing', async () => {
  store.set('easyfit.me.count', '1');
  store.set('easyfit.me.0', '{"userId":"user-1","me":{"prof');
  expect(await readSavedMe('user-1')).toBeNull();
});
