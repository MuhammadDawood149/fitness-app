// "Today's workout" or "Rest day" on Home (FR-2.11). It uses the plan that is on the phone, so it
// is there without internet and costs no request (P2-D-34).
// One tap starts the workout, or goes on with the one that was started.
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { weekdayOf } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { inLanguage } from '@/i18n/names';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';
import { dayState } from './progress';
import { useGymAnswers, useKnownPlan, useWeek } from './queries';
import { useStart } from './start';
import { useWorkouts } from './workouts';

export function TodayCard({ today }: { today: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const trains = useGymAnswers()?.trains === true;
  const plan = useKnownPlan();
  const week = useWeek(today);
  const start = useStart();
  const { ongoing } = useWorkouts();

  if (trains && ongoing) {
    return (
      <View style={styles.card}>
        <View style={styles.open}>
          <Text style={styles.muted}>{t('gym.goingOn')}</Text>
          <Text style={styles.title}>{inLanguage(ongoing.name)}</Text>
        </View>
        <Button label={t('gym.continue')} large onPress={() => router.push('/workout')} />
      </View>
    );
  }
  if (!trains || plan === undefined) return null;

  const day = plan?.days.find((d) => d.weekday === weekdayOf(today));
  const done = day && plan && dayState(day, plan, week, today) === 'done';
  let title = t('gym.today.none');
  let detail: string | null = t('gym.today.noneHint');
  if (day) {
    title = inLanguage(day.name);
    detail = done ? t('gym.status.done') : t('gym.exerciseCount', { count: day.exercises.length });
  } else if (plan) {
    title = t('gym.restDay');
    detail = null;
  }

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('day.named', { name: t('gym.today.title'), date: title })}
        accessibilityHint={detail ?? undefined}
        onPress={() => router.push('/gym')}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <Text style={styles.muted}>{t('gym.today.title')}</Text>
        <Text style={styles.title}>{title}</Text>
        {detail ? <Text style={styles.muted}>{detail}</Text> : null}
      </Pressable>
      {day && start && !done && day.exercises.length > 0 ? (
        <Button
          label={t('gym.startDay')}
          spokenLabel={t('gym.startNamed', { name: inLanguage(day.name) })}
          large
          onPress={() => start(day)}
        />
      ) : null}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      gap: spacing.sm,
    },
    open: { flex: 1, minHeight: touchSize, justifyContent: 'center', gap: 2 },
    pressed: { opacity: 0.6 },
    title: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.text },
  }),
);
