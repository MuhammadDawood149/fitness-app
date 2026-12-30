// Forgot password (FR-0.3): sends a reset link. Opening it on this phone brings the user to
// "Choose a new password" (D-39).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { authErrorKey } from '@/lib/auth-errors';
import { authRedirectUrl } from '@/lib/auth-links';
import { supabase } from '@/lib/supabase';
import { isValidEmail } from '@/lib/validation';
import type { TranslationKey } from '@/i18n';
import { font, fontSize, themed } from '@/theme';

export default function ForgotPassword() {
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setErrorKey(null);
    if (!isValidEmail(email)) {
      setEmailError(t('auth.errors.invalidEmail'));
      return;
    }
    setEmailError(undefined);
    const address = email.trim().toLowerCase();
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo: authRedirectUrl(),
      });
      if (error) setErrorKey(authErrorKey(error));
      // Same message whether or not the account exists, so nobody can test which emails have one.
      else setSentTo(address);
    } catch (error) {
      setErrorKey(authErrorKey(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.top}>
        <IconButton icon="left" label={t('common.back')} onPress={() => router.back()} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {t('forgot.title')}
      </Text>
      <Text style={styles.body}>{t('forgot.body')}</Text>

      <TextField
        testID="email-input"
        label={t('auth.email')}
        placeholder={t('auth.emailPlaceholder')}
        value={email}
        onChangeText={setEmail}
        error={emailError}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />

      {errorKey ? <Notice kind="error" message={t(errorKey)} /> : null}
      {sentTo ? <Notice kind="success" message={t('forgot.sent', { email: sentTo })} /> : null}

      <Button label={t('forgot.send')} onPress={() => void send()} loading={busy} />
      <Button label={t('forgot.backToSignIn')} variant="link" onPress={() => router.back()} />
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    top: { flexDirection: 'row' },
    title: {
      fontFamily: font.headline,
      fontSize: fontSize.title,
      fontWeight: '700',
      color: colors.text,
    },
    body: { fontSize: fontSize.body, color: colors.text, lineHeight: 24 },
  }),
);
