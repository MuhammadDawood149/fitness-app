// "Check your inbox" (FR-0.1, T-2): locked until the email is confirmed; resend works.
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { AuthApiError } from '@supabase/supabase-js';
import { auth, signsIn } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

const button = (name: string) => screen.getByRole('button', { name });

const notConfirmed = {
  data: { user: null, session: null },
  error: new AuthApiError('Email not confirmed', 400, 'email_not_confirmed'),
};

/** Signs up through the real Email screen, so the password is remembered as it is in the app. */
async function signUpAndWait() {
  await renderApp('/email');
  await waitFor(() => expect(screen).toHavePathname('/email'));
  await fireEvent.changeText(screen.getByLabelText('Email'), 'sara@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'longpassword');
  await fireEvent.press(button('Create account'));
  await waitFor(() => expect(screen).toHavePathname('/verify'));
}

describe('Check your inbox', () => {
  it('stays locked while the email is not confirmed (T-2)', async () => {
    auth.signInWithPassword.mockResolvedValue(notConfirmed);
    await signUpAndWait();

    await fireEvent.press(button("I've confirmed my email"));

    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'sara@example.com',
      password: 'longpassword',
    });
    expect(
      await screen.findByText("Your email isn't confirmed yet. Tap the link in the email first."),
    ).toBeOnTheScreen();
    expect(screen).toHavePathname('/verify');
  });

  it('signs in once the email is confirmed', async () => {
    auth.signInWithPassword.mockImplementation(signsIn());
    await signUpAndWait();

    await fireEvent.press(button("I've confirmed my email"));

    await waitFor(() => expect(screen).toHavePathname('/home'));
  });

  it('sends the email again (T-2)', async () => {
    await signUpAndWait();
    await fireEvent.press(button('Send the email again'));

    expect(auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'sara@example.com',
      options: { emailRedirectTo: expect.stringContaining('auth-callback') },
    });
    expect(await screen.findByText('Sent again. Check your inbox.')).toBeOnTheScreen();
  });

  it('shows the wait message when emails are sent too often', async () => {
    auth.resend.mockResolvedValue({
      data: {},
      error: new AuthApiError('rate limit', 429, 'over_email_send_rate_limit'),
    });
    await signUpAndWait();
    await fireEvent.press(button('Send the email again'));

    expect(
      await screen.findByText(
        'Too many emails were sent. Please wait a few minutes and try again.',
      ),
    ).toBeOnTheScreen();
  });

  it('asks for the password again after an app restart (nothing remembered)', async () => {
    await renderApp('/verify?email=sara%40example.com');
    await waitFor(() => expect(screen).toHavePathname('/verify'));

    await fireEvent.press(button("I've confirmed my email"));

    await waitFor(() => expect(screen).toHavePathname('/email'));
    expect(screen.getByText('Welcome back')).toBeOnTheScreen();
    expect(screen.getByLabelText('Email')).toHaveDisplayValue('sara@example.com');
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
});
