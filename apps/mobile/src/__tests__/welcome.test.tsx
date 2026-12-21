// Welcome: terms box, Google and email buttons (FR-0.2, FR-0.6, D-1, T-1).
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import { config } from '@/lib/config';
import { api, meAtStep } from '@/testing/mock-api';
import { auth, signsIn } from '@/testing/mock-supabase';
import { renderApp } from '@/testing/render-app';

const mockGoogle = {
  configure: jest.fn(),
  hasPlayServices: jest.fn(() => Promise.resolve(true)),
  signIn: jest.fn(),
};
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: mockGoogle,
  isCancelledResponse: (r: { type: string }) => r.type === 'cancelled',
}));

async function openWelcome() {
  await renderApp();
  await waitFor(() => expect(screen).toHavePathname('/welcome'));
}

const button = (name: string) => screen.getByRole('button', { name });

async function acceptTerms() {
  await fireEvent.press(screen.getByRole('checkbox'));
}

beforeEach(() => {
  config.googleWebClientId = '';
  mockGoogle.signIn.mockReset();
});

describe('Welcome', () => {
  it('shows the app name and promise', async () => {
    await openWelcome();
    expect(screen.getByText('EasyFit')).toBeOnTheScreen();
    expect(
      screen.getByText('Track what you eat, train smarter, completely free.'),
    ).toBeOnTheScreen();
  });

  it('keeps both buttons off until the terms box is ticked (FR-0.6)', async () => {
    await openWelcome();
    expect(button('Continue with Google')).toBeDisabled();
    expect(button('Use email')).toBeDisabled();
    expect(screen.getByText('Tick the box above to continue.')).toBeOnTheScreen();

    await acceptTerms();

    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(button('Continue with Google')).toBeEnabled();
    expect(button('Use email')).toBeEnabled();
  });

  it('opens the terms and the privacy policy', async () => {
    await openWelcome();
    await fireEvent.press(screen.getByText('Terms of Use'));
    await fireEvent.press(screen.getByText('Privacy Policy'));
    // expo-linking passes the address on to React Native's Linking, which Jest replaces with a mock.
    expect(Linking.openURL).toHaveBeenCalledWith(expect.stringMatching(/\/legal\/terms$/));
    expect(Linking.openURL).toHaveBeenCalledWith(expect.stringMatching(/\/legal\/privacy$/));
  });

  it('goes to the email screen', async () => {
    await openWelcome();
    await acceptTerms();
    await fireEvent.press(button('Use email'));
    await waitFor(() => expect(screen).toHavePathname('/email'));
  });
});

describe('Continue with Google (FR-0.2)', () => {
  it('explains when Google sign-in is not set up yet', async () => {
    await openWelcome();
    await acceptTerms();
    await fireEvent.press(button('Continue with Google'));
    expect(
      await screen.findByText("Google sign-in isn't set up yet. Please use email for now."),
    ).toBeOnTheScreen();
  });

  it('signs in with Google, records the terms and lands on onboarding Step 1 (T-1, D-2)', async () => {
    api.me.mockResolvedValue(meAtStep(1)); // a brand-new account has no profile yet
    config.googleWebClientId = 'web-client-id';
    mockGoogle.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'google-id-token' } });
    auth.signInWithIdToken.mockImplementation(signsIn('sara@gmail.com'));

    await openWelcome();
    await acceptTerms();
    await fireEvent.press(button('Continue with Google'));

    expect(mockGoogle.configure).toHaveBeenCalledWith({ webClientId: 'web-client-id' });
    expect(auth.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'google',
      token: 'google-id-token',
    });
    expect(auth.updateUser).toHaveBeenCalledWith({
      data: { terms_accepted_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) },
    });
    await waitFor(() => expect(screen).toHavePathname('/onboarding/about-you'));
  });

  it('does nothing when the user closes the Google picker', async () => {
    config.googleWebClientId = 'web-client-id';
    mockGoogle.signIn.mockResolvedValue({ type: 'cancelled', data: null });

    await openWelcome();
    await acceptTerms();
    await fireEvent.press(button('Continue with Google'));

    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen).toHavePathname('/welcome');
  });
});
