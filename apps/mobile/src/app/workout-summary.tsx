// After finishing: duration, sets, weight lifted and records (FR-2.18, FR-2.23), and how it felt
// (FR-2.21). The workout is saved already; "Done" only adds the note and the rating.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Workout } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import type { ExerciseRecord } from '@/gym/progress';
import { FeelAndNote, WorkoutFacts } from '@/gym/WorkoutFacts';
import { keepFinished, useWorkouts } from '@/gym/workouts';
import { colors, fontSize, spacing } from '@/theme';

export default function WorkoutSummary() {
  const { userId, summary } = useWorkouts();
  useEffect(() => {
    if (userId && !summary) router.dismissTo('/gym');
  }, [userId, summary]);
  return summary ? <Summary {...summary} /> : null;
}

function Summary({ workout, records }: { workout: Workout; records: ExerciseRecord[] }) {
  const { t } = useTranslation();
  const [feel, setFeel] = useState<number | null>(null);
  const [note, setNote] = useState('');

  function done() {
    const text = note.trim() || null;
    if (feel !== null || text) keepFinished({ ...workout, feel, note: text });
    router.dismissTo('/gym');
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <Button label={t('gym.summary.done')} large onPress={done} />
        </View>
      }
    >
      <View>
        <Text style={styles.title} accessibilityRole="header">
          {t('gym.summary.title')}
        </Text>
        <Text style={styles.muted}>{workout.name}</Text>
      </View>
      <WorkoutFacts workout={workout} records={records} />
      <FeelAndNote feel={feel} note={note} onFeel={setFeel} onNote={setNote} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  muted: { fontSize: fontSize.small, color: colors.textMuted },
});
