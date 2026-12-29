// After finishing: duration, sets, weight lifted and records (FR-2.18, FR-2.23), and how it felt
// (FR-2.21). The workout is saved already; "Done" only adds the note and the rating.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { shownWeight, volumeKg } from '@easyfit/shared';
import type { UnitSystem, Workout } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { Chips } from '@/gym/Chips';
import type { ExerciseRecord } from '@/gym/progress';
import { useExercises } from '@/gym/queries';
import { unitText, weightText } from '@/gym/set-text';
import { keepFinished, useWorkouts } from '@/gym/workouts';
import { formatNumber } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { colors, fontSize, radius, spacing } from '@/theme';

const FEELS = [1, 2, 3, 4, 5] as const;

export default function WorkoutSummary() {
  const { userId, summary } = useWorkouts();
  useEffect(() => {
    if (userId && !summary) router.dismissTo('/gym');
  }, [userId, summary]);
  return summary ? <Summary {...summary} /> : null;
}

function Summary({ workout, records }: { workout: Workout; records: ExerciseRecord[] }) {
  const { t } = useTranslation();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const { byId } = useExercises();
  const [feel, setFeel] = useState<number | null>(null);
  const [note, setNote] = useState('');

  const ms = Date.parse(workout.finishedAt ?? workout.startedAt) - Date.parse(workout.startedAt);
  const total = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const volume = Math.round(shownWeight(volumeKg(workout.sets), units));

  function done() {
    const text = note.trim() || null;
    if (feel !== null || text) keepFinished({ ...workout, feel, note: text });
    router.dismissTo('/gym');
  }

  function recordText({ exerciseId, record }: ExerciseRecord): string {
    const name = byId.get(exerciseId)?.name ?? t('gym.unknownExercise');
    const weight = weightText(t, record.kg, units);
    if (record.kind !== 'most_reps') return t(`gym.summary.${record.kind}`, { name, weight });
    const { reps } = record;
    return record.kg === 0
      ? t('gym.summary.most_reps_bodyweight', { name, reps })
      : t('gym.summary.most_reps', { name, reps, weight });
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
      <View style={styles.numbers}>
        <Fact
          name={t('gym.summary.duration')}
          value={
            hours > 0
              ? t('gym.summary.hours', { hours, minutes })
              : t('gym.summary.minutes', { minutes })
          }
        />
        <Fact name={t('gym.summary.sets')} value={formatNumber(workout.sets.length)} />
        {volume > 0 ? (
          <Fact
            name={t('gym.summary.volume')}
            value={t('gym.summary.weight', {
              weight: formatNumber(volume),
              unit: unitText(t, units),
            })}
          />
        ) : null}
      </View>
      {records.length > 0 ? (
        <View style={styles.records}>
          <Text style={styles.heading} accessibilityRole="header">
            {t('gym.summary.records')}
          </Text>
          {records.map((record, i) => (
            <Text key={i} style={styles.text}>
              {recordText(record)}
            </Text>
          ))}
        </View>
      ) : null}
      <Chips<number | null>
        title={t('gym.summary.feel')}
        value={feel}
        onChange={(value) => setFeel(value === feel ? null : value)}
        choices={FEELS.map((value) => ({ value, label: t(`gym.summary.feels.${value}`) }))}
      />
      <TextField
        label={t('gym.summary.note')}
        value={note}
        onChangeText={setNote}
        maxLength={500}
        multiline
      />
    </Screen>
  );
}

function Fact({ name, value }: { name: string; value: string }) {
  return (
    <View style={styles.fact} accessible>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.muted}>{name}</Text>
    </View>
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
  heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.success },
  text: { fontSize: fontSize.body, color: colors.text, lineHeight: 22 },
  muted: { fontSize: fontSize.small, color: colors.textMuted },
  numbers: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  fact: { flex: 1, alignItems: 'center' },
  value: { fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' },
  records: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successSurface,
  },
});
