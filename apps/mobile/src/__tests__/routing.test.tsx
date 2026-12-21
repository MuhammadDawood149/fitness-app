// Which screen the app shows for each sign-in state (FR-0.4, FR-0.5, T-14).
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { auth, emitAuth, fakeSession } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

describe('starting the app', () => {
  it('shows Welcome when nobody is signed in', async () => {
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
    expect(
      screen.getByText('Track what you eat, train smarter, completely free.'),
    ).toBeOnTheScreen();
  });

  it('opens straight to Home when a saved session exists (T-14)', async () => {
    auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/home'));
    expect(screen.getByText('Hi, Sara')).toBeOnTheScreen();
  });

  it('starts signed out if the saved session cannot be read', async () => {
    auth.getSession.mockRejectedValue(new Error('keystore unavailable'));
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
  });
});

describe('guards', () => {
  it('sends a signed-out user who opens /home to Welcome', async () => {
    await renderApp('/home');
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
  });

  it('does not let a signed-in user back to the sign-in screens', async () => {
    auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
    await renderApp('/email');
    await waitFor(() => expect(screen).toHavePathname('/home'));
  });

  it('moves to Home as soon as the user signs in', async () => {
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
    await emitAuth('SIGNED_IN', fakeSession());
    await waitFor(() => expect(screen).toHavePathname('/home'));
  });
});

describe('signing out (FR-0.5)', () => {
  it('signs out from Profile and returns to Welcome', async () => {
    auth.getSession.mockResolvedValue({ data: { session: fakeSession() }, error: null });
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/home'));

    await fireEvent.press(screen.getByRole('button', { name: 'Your profile' }));
    await waitFor(() => expect(screen).toHavePathname('/profile'));
    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));

    expect(auth.signOut).toHaveBeenCalled();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
  });
});
