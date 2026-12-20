import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import i18n from '@/i18n';
import { authErrorCode, authErrorKey } from '@/lib/auth-errors';
import { isValidEmail, isValidPassword } from '@/lib/validation';

describe('authErrorKey', () => {
  it.each([
    ['invalid_credentials', 'auth.errors.invalidCredentials'],
    ['user_already_exists', 'auth.errors.emailInUse'],
    ['weak_password', 'auth.errors.weakPassword'],
    ['over_email_send_rate_limit', 'auth.errors.tooManyEmails'],
    ['otp_expired', 'auth.errors.linkExpired'],
    ['bad_code_verifier', 'auth.errors.linkOtherDevice'],
    ['email_not_confirmed', 'auth.errors.emailNotConfirmed'],
  ])('turns Supabase code %s into %s', (code, key) => {
    expect(authErrorKey(new AuthApiError('message', 400, code))).toBe(key);
  });

  it('says "no internet" when the request never reached Supabase', () => {
    expect(authErrorKey(new AuthRetryableFetchError('Failed to fetch', 0))).toBe(
      'common.networkError',
    );
  });

  it('falls back to a general message for anything else', () => {
    expect(authErrorKey(new AuthApiError('message', 500, 'unexpected_failure'))).toBe(
      'common.genericError',
    );
    expect(authErrorKey(new Error('boom'))).toBe('common.genericError');
  });

  it('only returns keys that exist in the English translations', () => {
    const codes = [
      'invalid_credentials',
      'email_exists',
      'flow_state_expired',
      'provider_disabled',
    ];
    for (const code of codes) {
      const key = authErrorKey(new AuthApiError('m', 400, code));
      expect(i18n.exists(key)).toBe(true);
    }
  });

  it('reads the code of an auth error only', () => {
    expect(authErrorCode(new AuthApiError('m', 400, 'email_not_confirmed'))).toBe(
      'email_not_confirmed',
    );
    expect(authErrorCode(new Error('boom'))).toBeUndefined();
  });
});

describe('validation', () => {
  it('accepts normal email addresses and refuses broken ones', () => {
    expect(isValidEmail('sara@example.com')).toBe(true);
    expect(isValidEmail('  sara@example.com ')).toBe(true);
    expect(isValidEmail('sara@example')).toBe(false);
    expect(isValidEmail('sara example.com')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('needs at least 8 characters in a password (D-40)', () => {
    expect(isValidPassword('1234567')).toBe(false);
    expect(isValidPassword('12345678')).toBe(true);
  });
});
