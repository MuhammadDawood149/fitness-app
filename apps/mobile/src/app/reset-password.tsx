// Choose a new password, after opening a reset link (FR-0.3, D-39).
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useAuth } from '@/auth/AuthProvider';
import { authErrorKey } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';
import { isValidPassword, MIN_PASSWORD_LENGTH } from '@/lib/validation';
import type { TranslationKey } from '@/i18n';
import { font, fontSize, themed } from '@/theme';

export default function ResetPassword() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { finishRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setErrorKey(null);
    if (!isValidPassword(password)) {
      setPasswordError(t('auth.errors.shortPassword', { count: MIN_PASSWORD_LENGTH }));
      return;
    }
    setPasswordError(undefined);
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setErrorKey(authErrorKey(error));
      else finishRecovery(); // the user is signed in with the new password; on to the app
    } catch (error) {
      setErrorKey(authErrorKey(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen centered>
      <Text style={styles.title} accessibilityRole="header">
        {t('reset.title')}
      </Text>
      <TextField
        testID="password-input"
        label={t('reset.newPassword')}
        value={password}
        onChangeText={setPassword}
        error={passwordError}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Text style={styles.hint}>{t('auth.passwordHint', { count: MIN_PASSWORD_LENGTH })}</Text>

      {errorKey ? <Notice kind="error" message={t(errorKey)} /> : null}

      <Button label={t('reset.save')} onPress={() => void save()} loading={busy} />
      <Button
        label={t('reset.cancel')}
        variant="link"
        onPress={() => void supabase.auth.signOut()}
        disabled={busy}
      />
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    title: {
      fontFamily: font.headline,
      fontSize: fontSize.title,
      fontWeight: '700',
      color: colors.text,
    },
    hint: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
