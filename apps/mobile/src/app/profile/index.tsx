// Profile: every answer, tap a row to edit it (FR-0.22), plus sign out (FR-0.5) and delete
// account (FR-0.24).
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BODY_TEST } from '@/body/speed';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useMe } from '@/lib/queries';
import { supabase } from '@/lib/supabase';
import { SummaryRow } from '@/profile/SummaryRow';
import { summaryLines } from '@/profile/summary';
import { colors, fontSize } from '@/theme';

const ROWS = [
  { key: 'about', label: 'profile.about', path: '/profile/about' },
  { key: 'body', label: 'profile.body', path: '/profile/body' },
  { key: 'activity', label: 'profile.activity', path: '/profile/activity' },
  { key: 'goal', label: 'profile.goal', path: '/profile/goal' },
  { key: 'training', label: 'profile.training', path: '/profile/training' },
  { key: 'target', label: 'profile.target', path: '/profile/target' },
] as const;

export default function Profile() {
  const { t } = useTranslation();
  const me = useMe().data;
  const lines = me ? summaryLines(t, me) : null;

  return (
    <Screen>
      <View style={styles.top}>
        <Button label={t('common.back')} variant="link" onPress={() => router.back()} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {t('profile.title')}
      </Text>
      <View>
        {ROWS.map((row) => (
          <SummaryRow
            key={row.key}
            label={t(row.label)}
            value={lines?.[row.key] ?? ''}
            onPress={() => router.push(row.path)}
          />
        ))}
      </View>
      <Button
        label={t('profile.signOut')}
        variant="secondary"
        onPress={() => void supabase.auth.signOut()}
      />
      <Button
        label={t('profile.deleteAccount')}
        variant="link"
        onPress={() => router.push('/profile/delete-account')}
      />
      {BODY_TEST ? (
        <Button
          label={t('bodyTest.open')}
          variant="link"
          onPress={() => router.push('/body-test' as never)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row' },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
});
