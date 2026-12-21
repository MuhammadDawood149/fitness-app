// The under-16 stop (FR-0.9, D-3): a kind message and one "OK" button. Nothing was saved; the
// backend deletes the account and the app signs out.
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { api, ApiError } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { supabase } from '@/lib/supabase';
import type { TranslationKey } from '@/i18n';
import { colors, fontSize } from '@/theme';

export default function UnderSixteen() {
  const { t } = useTranslation();
  const { dob = '' } = useLocalSearchParams<{ dob?: string }>();
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);

  // D-3: no going back to change the date. Android's Back button does nothing here.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, []);

  async function ok() {
    setErrorKey(null);
    setBusy(true);
    try {
      try {
        await api.under16(dob);
      } catch (error) {
        // Someone who went back to Step 1 already has a profile: delete the account instead.
        if (error instanceof ApiError && error.code === 'PROFILE_EXISTS') await api.deleteAccount();
        else throw error;
      }
      // The account is gone on the server; forget the session on this phone only.
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      setErrorKey(apiErrorKey(error));
      setBusy(false);
    }
  }

  return (
    <Screen centered>
      <Text style={styles.title} accessibilityRole="header">
        {t('onboarding.under16.title')}
      </Text>
      <Text style={styles.body}>{t('onboarding.under16.body')}</Text>
      {errorKey ? <Notice kind="error" message={t(errorKey)} /> : null}
      <Button label={t('onboarding.under16.ok')} onPress={() => void ok()} loading={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  body: { fontSize: fontSize.body, color: colors.text, lineHeight: 24 },
});
