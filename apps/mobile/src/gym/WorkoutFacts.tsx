// The numbers and records of a finished workout (FR-2.18, FR-2.23), and the fields for how it felt
// (FR-2.21).
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { shownWeight, volumeKg } from '@easyfit/shared';
import type { UnitSystem, Workout } from '@easyfit/shared';
import { TextField } from '@/components/TextField';
import { formatNumber } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { fontSize, radius, spacing, themed } from '@/theme';
import { Chips } from './Chips';
import type { ExerciseRecord } from './progress';
import { useExercises } from './queries';
import { unitText, weightText } from './set-text';

const FEELS = [1, 2, 3, 4, 5] as const;

export function WorkoutFacts({
  workout,
  records,
}: {
  workout: Workout;
  records: ExerciseRecord[];
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const { byId } = useExercises();

  const ms = Date.parse(workout.finishedAt ?? workout.startedAt) - Date.parse(workout.startedAt);
  const total = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const volume = Math.round(shownWeight(volumeKg(workout.sets), units));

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
    <>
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
    </>
  );
}

type FeelAndNoteProps = {
  feel: number | null;
  note: string;
  onFeel: (feel: number | null) => void;
  onNote: (note: string) => void;
};

export function FeelAndNote({ feel, note, onFeel, onNote }: FeelAndNoteProps) {
  const { t } = useTranslation();
  return (
    <>
      <Chips<number | null>
        title={t('gym.summary.feel')}
        value={feel}
        onChange={(value) => onFeel(value === feel ? null : value)}
        choices={FEELS.map((value) => ({ value, label: t(`gym.summary.feels.${value}`) }))}
      />
      <TextField
        label={t('gym.summary.note')}
        value={note}
        onChangeText={onNote}
        maxLength={500}
        multiline
      />
    </>
  );
}

function Fact({ name, value }: { name: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.fact} accessible>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.muted}>{name}</Text>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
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
      backgroundColor: colors.surface,
    },
  }),
);
