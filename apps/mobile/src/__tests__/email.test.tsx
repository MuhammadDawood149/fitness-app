// Sign up and sign in with email (FR-0.1, T-2).
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { AuthApiError } from '@supabase/supabase-js';
import { auth, signsIn } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

const button = (name: string) => screen.getByRole('button', { name });

async function fill(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
}

async function openEmail(url = '/email') {
  await renderApp(url);
  await waitFor(() => expect(screen).toHavePathname('/email'));
}

describe('creating an account', () => {
  it('signs up with the terms recorded and goes to "Check your inbox"', async () => {
    await openEmail();
    expect(screen.getByText('Create your account')).toBeOnTheScreen();

    await fill(' Sara@Example.com ', 'longpassword');
    await fireEvent.press(button('Create account'));

    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'sara@example.com',
      password: 'longpassword',
      options: {
        emailRedirectTo: expect.stringContaining('auth-callback'),
        data: {
          terms_accepted_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
          language: 'en',
        },
      },
    });
    await waitFor(() => expect(screen).toHavePathname('/verify'));
    expect(screen.getByText(/We sent a link to sara@example.com/)).toBeOnTheScreen();
  });

  it('checks the fields before sending anything', async () => {
    await openEmail();
    await fill('not-an-email', 'short');
    await fireEvent.press(button('Create account'));

    expect(screen.getByText('Enter a valid email address.')).toBeOnTheScreen();
    expect(screen.getByText('Your password needs at least 8 characters.')).toBeOnTheScreen();
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it('switches to sign in when the email already has an account', async () => {
    auth.signUp.mockResolvedValue({
      data: { user: { identities: [] }, session: null },
      error: null,
    });
    await openEmail();
    await fill('sara@example.com', 'longpassword');
    await fireEvent.press(button('Create account'));

    expect(
      await screen.findByText('An account with this email already exists. Sign in instead.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Welcome back')).toBeOnTheScreen();
    expect(screen).toHavePathname('/email');
  });

  it('shows Supabase errors in plain words', async () => {
    auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthApiError('rate limit', 429, 'over_email_send_rate_limit'),
    });
    await openEmail();
    await fill('sara@example.com', 'longpassword');
    await fireEvent.press(button('Create account'));

    expect(
      await screen.findByText(
        'Too many emails were sent. Please wait a few minutes and try again.',
      ),
    ).toBeOnTheScreen();
  });
});

describe('signing in', () => {
  it('opens in sign-in mode from /email?mode=signin', async () => {
    await openEmail('/email?mode=signin');
    expect(screen.getByText('Welcome back')).toBeOnTheScreen();
    expect(button('Forgot password?')).toBeOnTheScreen();
  });

  it('goes to Home after a correct password', async () => {
    auth.signInWithPassword.mockImplementation(signsIn());
    await openEmail('/email?mode=signin');
    await fill('sara@example.com', 'longpassword');
    await fireEvent.press(button('Sign in'));

    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'sara@example.com',
      password: 'longpassword',
    });
    await waitFor(() => expect(screen).toHavePathname('/home'));
  });

  it('says so when the email or password is wrong', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
    });
    await openEmail('/email?mode=signin');
    await fill('sara@example.com', 'wrongpassword');
    await fireEvent.press(button('Sign in'));

    expect(await screen.findByText('Wrong email or password.')).toBeOnTheScreen();
  });

  it('sends an unconfirmed user to "Check your inbox" (T-2)', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthApiError('Email not confirmed', 400, 'email_not_confirmed'),
    });
    await openEmail('/email?mode=signin');
    await fill('sara@example.com', 'longpassword');
    await fireEvent.press(button('Sign in'));

    await waitFor(() => expect(screen).toHavePathname('/verify'));
  });

  it('links to Forgot password with the email filled in', async () => {
    await openEmail('/email?mode=signin');
    await fireEvent.changeText(screen.getByLabelText('Email'), 'sara@example.com');
    await fireEvent.press(button('Forgot password?'));

    await waitFor(() => expect(screen).toHavePathname('/forgot-password'));
    expect(screen.getByLabelText('Email')).toHaveDisplayValue('sara@example.com');
  });
});
