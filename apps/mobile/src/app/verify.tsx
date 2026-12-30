// Verify email (FR-0.1, T-2): "Check your inbox" and a resend button.
//
// The email holds a link. Opened on this phone, it comes back to the app and signs the user in
// (auth-callback). Opened somewhere else, it still confirms the email, so "I've confirmed" signs
// in with the password typed a moment ago (kept in memory only, D-38).
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/auth/AuthProvider';
import { authErrorKey } from '@/lib/auth-errors';
import { authRedirectUrl } from '@/lib/auth-links';
import { supabase } from '@/lib/supabase';
import type { TranslationKey } from '@/i18n';
import { font, fontSize, themed } from '@/theme';

type Message = { kind: 'error' | 'success'; key: TranslationKey };

export default function Verify() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const { pendingSignUp } = useAuth();
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState<'confirm' | 'resend' | null>(null);

  async function confirmed() {
    const pending = pendingSignUp();
    if (!pending || pending.email !== email) {
      // The app was restarted since sign-up: ask for the password again.
      router.replace({ pathname: '/email', params: { mode: 'signin', email } });
      return;
    }
    setMessage(null);
    setBusy('confirm');
    try {
      const { error } = await supabase.auth.signInWithPassword(pending);
      // Success: the session changes and the app moves on by itself.
      if (error) setMessage({ kind: 'error', key: authErrorKey(error) });
    } catch (error) {
      setMessage({ kind: 'error', key: authErrorKey(error) });
    } finally {
      setBusy(null);
    }
  }

  async function resend() {
    setMessage(null);
    setBusy('resend');
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: authRedirectUrl() },
      });
      setMessage(
        error
          ? { kind: 'error', key: authErrorKey(error) }
          : { kind: 'success', key: 'verify.resent' },
      );
    } catch (error) {
      setMessage({ kind: 'error', key: authErrorKey(error) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen centered>
      <Text style={styles.title} accessibilityRole="header">
        {t('verify.title')}
      </Text>
      <Text style={styles.body}>{t('verify.body', { email })}</Text>
      <Text style={styles.muted}>{t('verify.spam')}</Text>

      {message ? <Notice kind={message.kind} message={t(message.key)} /> : null}

      <Button
        label={t('verify.confirmed')}
        onPress={() => void confirmed()}
        loading={busy === 'confirm'}
        disabled={busy !== null}
      />
      <Button
        label={t('verify.resend')}
        variant="secondary"
        onPress={() => void resend()}
        loading={busy === 'resend'}
        disabled={busy !== null}
      />
      <Button label={t('verify.useDifferent')} variant="link" onPress={() => router.back()} />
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
    body: { fontSize: fontSize.body, color: colors.text, lineHeight: 24 },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
