// After finishing: duration, sets, weight lifted and records (FR-2.18, FR-2.23), and how it felt
// (FR-2.21). The workout is saved already; "Done" only adds the note and the rating.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Workout } from '@easyfit/shared';
import type { BodyWish } from '@/body/stage';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { inLanguage } from '@/i18n/names';
import type { ExerciseRecord } from '@/gym/progress';
import { FeelAndNote, WorkoutFacts } from '@/gym/WorkoutFacts';
import { keepFinished, useWorkouts } from '@/gym/workouts';
import { fontSize, spacing, themed } from '@/theme';

const WINNING: BodyWish = { x: 290, feetY: 400, size: 165, turn: -0.3, pose: 'win', liquid: 1 };

export default function WorkoutSummary() {
  const { userId, summary } = useWorkouts();
  useEffect(() => {
    if (userId && !summary) router.dismissTo('/gym');
  }, [userId, summary]);
  return summary ? <Summary {...summary} /> : null;
}

function Summary({ workout, records }: { workout: Workout; records: ExerciseRecord[] }) {
  const styles = useStyles();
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
      hero={{
        top: <Text style={styles.muted}>{inLanguage(workout.name)}</Text>,
        title: t('gym.summary.title'),
        body: WINNING,
        height: 416,
      }}
      footer={
        <View style={styles.footer}>
          <Button label={t('gym.summary.done')} large onPress={done} />
        </View>
      }
    >
      <WorkoutFacts workout={workout} records={records} />
      <FeelAndNote feel={feel} note={note} onFeel={setFeel} onNote={setNote} />
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    footer: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
