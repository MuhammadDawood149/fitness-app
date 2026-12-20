// Temporary signed-in screen until onboarding (milestone 6) and the real Home and Profile
// (milestone 7) exist. Sign out moves to the Profile screen then (FR-0.5).
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { colors, fontSize } from '@/theme';

export default function Home() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await supabase.auth.signOut();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen centered>
      <Text style={styles.title} accessibilityRole="header">
        {t('home.title')}
      </Text>
      <Text style={styles.body}>{t('home.signedInAs', { email: session?.user.email ?? '' })}</Text>
      <Text style={styles.muted}>{t('home.comingSoon')}</Text>
      <Button
        label={t('home.signOut')}
        variant="secondary"
        onPress={() => void signOut()}
        loading={busy}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  body: { fontSize: fontSize.body, color: colors.text },
  muted: { fontSize: fontSize.small, color: colors.textMuted },
});
