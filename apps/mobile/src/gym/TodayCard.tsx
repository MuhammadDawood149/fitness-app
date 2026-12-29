// "Today's workout" or "Rest day" on Home (FR-2.11). It uses the plan that is on the phone, so it
// is there without internet and costs no request (P2-D-34).
import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { weekdayOf } from '@easyfit/shared';
import { colors, fontSize, radius, spacing, touchSize } from '@/theme';
import { useGymAnswers, useKnownPlan } from './queries';

export function TodayCard({ today }: { today: string }) {
  const { t } = useTranslation();
  const trains = useGymAnswers()?.trains === true;
  const plan = useKnownPlan();
  if (!trains || plan === undefined) return null;

  const day = plan?.days.find((d) => d.weekday === weekdayOf(today));
  let title = t('gym.today.none');
  let detail: string | null = t('gym.today.noneHint');
  if (day) {
    title = day.name;
    detail = t('gym.exerciseCount', { count: day.exercises.length });
  } else if (plan) {
    title = t('gym.restDay');
    detail = null;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('day.named', { name: t('gym.today.title'), date: title })}
      accessibilityHint={detail ?? undefined}
      onPress={() => router.push('/gym')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Text style={styles.muted}>{t('gym.today.title')}</Text>
      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.muted}>{detail}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: touchSize,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successSurface,
    gap: 2,
  },
  pressed: { opacity: 0.6 },
  title: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
  muted: { fontSize: fontSize.small, color: colors.text },
});
