// "Continue with Google" (FR-0.2, T-1).
//
// Google shows its own account picker and gives back an ID token; Supabase checks the token and
// signs the user in (or creates their account). This needs the EasyFit development build, not
// Expo Go (D-18), so the Google module is loaded only when the button is pressed.
import { config } from '@/lib/config';
import { supabase } from '@/lib/supabase';

export type GoogleResult = 'signed-in' | 'cancelled';

/** Thrown when Google sign-in can't run here; the message is a translation key. */
export class GoogleUnavailableError extends Error {
  constructor(readonly key: 'auth.errors.googleNotSetUp' | 'auth.errors.googleNeedsBuild') {
    super(key);
  }
}

export async function signInWithGoogle(termsAcceptedAt: string): Promise<GoogleResult> {
  const webClientId = config.googleWebClientId;
  if (!webClientId) throw new GoogleUnavailableError('auth.errors.googleNotSetUp');

  let google: typeof import('@react-native-google-signin/google-signin');
  try {
    // Loaded here, not at the top of the file: in Expo Go the native part is missing and loading
    // it throws, which would otherwise crash the whole app.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    google = require('@react-native-google-signin/google-signin');
  } catch {
    throw new GoogleUnavailableError('auth.errors.googleNeedsBuild');
  }

  const { GoogleSignin, isCancelledResponse } = google;
  GoogleSignin.configure({ webClientId });
  await GoogleSignin.hasPlayServices();
  const response = await GoogleSignin.signIn();
  if (isCancelledResponse(response)) return 'cancelled';

  const idToken = response.data.idToken;
  if (!idToken) throw new Error('Google did not return an ID token');

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
  });
  if (error) throw error;

  // The terms box on Welcome covers Google sign-up too (D-1); record it like email sign-up does (D-2).
  if (!data.user.user_metadata.terms_accepted_at) {
    const { error: updateError } = await supabase.auth.updateUser({
      data: { terms_accepted_at: termsAcceptedAt },
    });
    if (updateError) throw updateError;
  }
  return 'signed-in';
}
