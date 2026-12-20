// Turns a Supabase Auth error into a translation key the screen can show.
import { isAuthError } from '@supabase/supabase-js';
import type { TranslationKey } from '@/i18n';

const keyByCode: Record<string, TranslationKey> = {
  invalid_credentials: 'auth.errors.invalidCredentials',
  user_already_exists: 'auth.errors.emailInUse',
  email_exists: 'auth.errors.emailInUse',
  weak_password: 'auth.errors.weakPassword',
  email_address_invalid: 'auth.errors.invalidEmail',
  over_email_send_rate_limit: 'auth.errors.tooManyEmails',
  over_request_rate_limit: 'auth.errors.tooManyRequests',
  otp_expired: 'auth.errors.linkExpired',
  flow_state_expired: 'auth.errors.linkExpired',
  flow_state_not_found: 'auth.errors.linkOtherDevice',
  bad_code_verifier: 'auth.errors.linkOtherDevice',
  same_password: 'auth.errors.samePassword',
  email_not_confirmed: 'auth.errors.emailNotConfirmed',
  provider_disabled: 'auth.errors.googleNotSetUp',
};

export function authErrorKey(error: unknown): TranslationKey {
  if (isAuthError(error)) {
    if (error.code && keyByCode[error.code]) return keyByCode[error.code] as TranslationKey;
    // Status 0 means the request never reached Supabase: no internet, or the server is down.
    if (error.status === 0 || error.name === 'AuthRetryableFetchError')
      return 'common.networkError';
  }
  return 'common.genericError';
}

export function authErrorCode(error: unknown): string | undefined {
  return isAuthError(error) ? error.code : undefined;
}
