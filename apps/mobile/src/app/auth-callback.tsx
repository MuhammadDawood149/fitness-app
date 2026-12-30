// Where email links land (D-38, D-39): easyfit://auth-callback?code=...
//
// The code can only be swapped for a session on the phone that asked for the email, because
// that phone kept a secret matching it (PKCE). A reset link also starts "recovery", which shows
// "Choose a new password".
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { authErrorKey } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';
import type { TranslationKey } from '@/i18n';
import { fontSize, themed, useColors } from '@/theme';

export default function AuthCallback() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ code?: string; error_code?: string }>();
  const [exchangeError, setExchangeError] = useState<TranslationKey | null>(null);
  const started = useRef(false);

  // No code means Supabase sent an error instead: error_code=otp_expired for an old or used link.
  const linkError: TranslationKey | null = params.code
    ? null
    : params.error_code === 'otp_expired'
      ? 'auth.errors.linkExpired'
      : 'common.genericError';
  const errorKey = linkError ?? exchangeError;

  useEffect(() => {
    // A code works only once, so never swap it twice (React may run effects twice in development).
    if (!params.code || started.current) return;
    started.current = true;
    supabase.auth
      .exchangeCodeForSession(params.code)
      .then(({ error }) => {
        if (error) setExchangeError(authErrorKey(error));
        else router.replace('/'); // the start screen sends the user on
      })
      .catch((error: unknown) => setExchangeError(authErrorKey(error)));
  }, [params.code]);

  return (
    <Screen centered>
      {errorKey ? (
        <>
          <Notice kind="error" message={t(errorKey)} />
          <Button label={t('common.backToStart')} onPress={() => router.replace('/')} />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.text}>{t('callback.working')}</Text>
        </>
      )}
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    text: { fontSize: fontSize.body, color: colors.textMuted, textAlign: 'center' },
  }),
);
