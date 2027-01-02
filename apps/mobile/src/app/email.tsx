// Sign up / sign in with email and password (FR-0.1, FR-0.3 link, FR-0.6 via Welcome).
// One screen with two modes: /email (create account) and /email?mode=signin.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { IconButton } from '@/components/IconButton';
import { BUST, Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useAuth } from '@/auth/AuthProvider';
import { authErrorCode, authErrorKey } from '@/lib/auth-errors';
import { authRedirectUrl } from '@/lib/auth-links';
import { language } from '@/i18n/language';
import { supabase } from '@/lib/supabase';
import { isValidEmail, isValidPassword, MIN_PASSWORD_LENGTH } from '@/lib/validation';
import type { TranslationKey } from '@/i18n';
import { fontSize, spacing, themed } from '@/theme';

type Mode = 'signup' | 'signin';

export default function EmailScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ mode?: string; email?: string }>();
  const { setPendingSignUp } = useAuth();

  const [mode, setMode] = useState<Mode>(params.mode === 'signin' ? 'signin' : 'signup');
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [busy, setBusy] = useState(false);

  function checkFields(): boolean {
    const emailOk = isValidEmail(email);
    const passwordOk = isValidPassword(password);
    setEmailError(emailOk ? undefined : t('auth.errors.invalidEmail'));
    setPasswordError(
      passwordOk ? undefined : t('auth.errors.shortPassword', { count: MIN_PASSWORD_LENGTH }),
    );
    return emailOk && passwordOk;
  }

  function goToVerify(address: string) {
    setPendingSignUp({ email: address, password });
    router.push({ pathname: '/verify', params: { email: address } });
  }

  async function signUp(address: string) {
    const { data, error } = await supabase.auth.signUp({
      email: address,
      password,
      options: {
        emailRedirectTo: authRedirectUrl(),
        // Ticking the box on Welcome is the acceptance; the server copies it into the profile (D-2).
        // The emails are in this language (FR-7.14).
        data: { terms_accepted_at: new Date().toISOString(), language },
      },
    });
    if (error) {
      setErrorKey(authErrorKey(error));
      return;
    }
    // Supabase does not say "this email is taken" (so nobody can test which emails have accounts);
    // instead it returns a user with no sign-in methods.
    if (data.user && data.user.identities?.length === 0) {
      setErrorKey('auth.errors.emailInUse');
      setMode('signin');
      return;
    }
    // A session straight away means email confirmation is off (local stack only); the app moves on.
    if (!data.session) goToVerify(address);
  }

  async function signIn(address: string) {
    const { error } = await supabase.auth.signInWithPassword({ email: address, password });
    if (!error) return; // the session changes and the app moves on by itself
    if (authErrorCode(error) === 'email_not_confirmed') {
      goToVerify(address); // T-2: no way past this until the email is confirmed
      return;
    }
    setErrorKey(authErrorKey(error));
  }

  async function submit() {
    setErrorKey(null);
    if (!checkFields()) return;
    const address = email.trim().toLowerCase();
    setBusy(true);
    try {
      await (mode === 'signup' ? signUp(address) : signIn(address));
    } catch (error) {
      setErrorKey(authErrorKey(error));
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setMode(mode === 'signup' ? 'signin' : 'signup');
    setErrorKey(null);
    setPasswordError(undefined);
  }

  const signingUp = mode === 'signup';

  return (
    <Screen
      hero={{
        top: <IconButton icon="left" label={t('common.back')} onPress={() => router.back()} />,
        title: t(signingUp ? 'auth.signUpTitle' : 'auth.signInTitle'),
        body: BUST,
      }}
    >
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
      <View>
        <TextField
          testID="password-input"
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          error={passwordError}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          textContentType={signingUp ? 'newPassword' : 'password'}
        />
        {signingUp && !passwordError ? (
          <Text style={styles.hint}>{t('auth.passwordHint', { count: MIN_PASSWORD_LENGTH })}</Text>
        ) : null}
      </View>

      {errorKey ? <Notice kind="error" message={t(errorKey)} /> : null}

      <Button
        label={t(signingUp ? 'auth.createAccount' : 'auth.signIn')}
        onPress={() => void submit()}
        loading={busy}
      />
      {!signingUp ? (
        <Button
          label={t('auth.forgotPassword')}
          variant="link"
          onPress={() => router.push({ pathname: '/forgot-password', params: { email } })}
        />
      ) : null}
      <Button
        label={t(signingUp ? 'auth.haveAccount' : 'auth.needAccount')}
        variant="link"
        onPress={switchMode}
      />
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    hint: { fontSize: fontSize.small, color: colors.textMuted, marginTop: spacing.xs },
  }),
);
