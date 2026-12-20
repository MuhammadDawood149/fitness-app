// Forgot password and the email links that come back to the app (FR-0.3, D-38, D-39).
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { AuthApiError } from '@supabase/supabase-js';
import { auth, emitAuth, fakeSession, signsIn } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

const button = (name: string) => screen.getByRole('button', { name });

describe('Forgot password', () => {
  it('sends a reset link that comes back to the app', async () => {
    await renderApp('/forgot-password');
    await waitFor(() => expect(screen).toHavePathname('/forgot-password'));

    await fireEvent.changeText(screen.getByLabelText('Email'), 'Sara@Example.com');
    await fireEvent.press(button('Send reset link'));

    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('sara@example.com', {
      redirectTo: expect.stringContaining('auth-callback'),
    });
    expect(
      await screen.findByText(/If there is an account for sara@example.com/),
    ).toBeOnTheScreen();
  });

  it('checks the email first', async () => {
    await renderApp('/forgot-password');
    await waitFor(() => expect(screen).toHavePathname('/forgot-password'));
    await fireEvent.press(button('Send reset link'));

    expect(screen.getByText('Enter a valid email address.')).toBeOnTheScreen();
    expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe('Choose a new password', () => {
  async function openRecovery() {
    await renderApp();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
    // What Supabase reports after a reset link is opened.
    await emitAuth('PASSWORD_RECOVERY', fakeSession());
    await waitFor(() => expect(screen).toHavePathname('/reset-password'));
  }

  it('saves the new password and continues into the app', async () => {
    await openRecovery();
    await fireEvent.changeText(screen.getByLabelText('New password'), 'mynewpassword');
    await fireEvent.press(button('Save password'));

    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'mynewpassword' });
    await waitFor(() => expect(screen).toHavePathname('/home'));
  });

  it('refuses a short password', async () => {
    await openRecovery();
    await fireEvent.changeText(screen.getByLabelText('New password'), 'short');
    await fireEvent.press(button('Save password'));

    expect(screen.getByText('Your password needs at least 8 characters.')).toBeOnTheScreen();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('cancelling signs out', async () => {
    await openRecovery();
    await fireEvent.press(button('Cancel'));
    expect(auth.signOut).toHaveBeenCalled();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
  });
});

describe('email links (auth-callback)', () => {
  it('swaps the code for a session and goes into the app', async () => {
    auth.exchangeCodeForSession.mockImplementation(signsIn());
    await renderApp('/auth-callback?code=one-time-code');

    await waitFor(() => expect(screen).toHavePathname('/home'));
    expect(auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('one-time-code');
  });

  it('explains an expired or used link', async () => {
    await renderApp('/auth-callback?error=access_denied&error_code=otp_expired');
    expect(
      await screen.findByText('This link has expired or was already used. Ask for a new one.'),
    ).toBeOnTheScreen();
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();

    await fireEvent.press(button('Back to start'));
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
  });

  it('explains a link opened on another phone', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: new AuthApiError('code verifier missing', 400, 'bad_code_verifier'),
    });
    await renderApp('/auth-callback?code=one-time-code');
    expect(
      await screen.findByText('Open the link on the phone where you asked for it.'),
    ).toBeOnTheScreen();
  });
});
