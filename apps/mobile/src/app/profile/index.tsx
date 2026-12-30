// Profile: every answer, tap a row to edit it (FR-0.22), plus sign out (FR-0.5) and delete
// account (FR-0.24).
import { View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BODY_TEST } from '@/body/speed';
import { Button } from '@/components/Button';
import { BUST, Screen, useHeroText } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { useMe } from '@/lib/queries';
import { supabase } from '@/lib/supabase';
import { SummaryRow } from '@/profile/SummaryRow';
import { summaryLines } from '@/profile/summary';

const ROWS = [
  { key: 'about', label: 'profile.about', path: '/profile/about' },
  { key: 'body', label: 'profile.body', path: '/profile/body' },
  { key: 'activity', label: 'profile.activity', path: '/profile/activity' },
  { key: 'goal', label: 'profile.goal', path: '/profile/goal' },
  { key: 'training', label: 'profile.training', path: '/profile/training' },
  { key: 'target', label: 'profile.target', path: '/profile/target' },
] as const;

export default function Profile() {
  const heroText = useHeroText();
  const { t } = useTranslation();
  const me = useMe().data;
  const lines = me ? summaryLines(t, me) : null;

  return (
    <Screen
      footer={<TabBar current="profile" />}
      hero={{
        top: (
          <>
            <Text style={heroText.small}>{t('profile.title')}</Text>
            <ThemeSwitch />
          </>
        ),
        title: me?.profile?.displayName ?? t('profile.title'),
        body: BUST,
      }}
    >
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
