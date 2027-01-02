// One training day of a plan or template: its name and exercises. A tap on an exercise opens it.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Exercise, PlanExercise } from '@easyfit/shared';
import { inLanguage } from '@/i18n/names';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';
import { prescriptionText } from './prescription';

type Props = {
  name: string;
  /** Shown below the name, such as the weekday. */
  note?: string;
  exercises: PlanExercise[];
  library: ReadonlyMap<string, Exercise>;
  children?: ReactNode;
};

export function DayCard({ name, note, exercises, library, children }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <View>
        <Text style={styles.name} accessibilityRole="header">
          {inLanguage(name)}
        </Text>
        {note ? <Text style={styles.muted}>{note}</Text> : null}
      </View>
      {children}
      <View>
        {exercises.map((item, i) => {
          const exercise = library.get(item.exerciseId);
          const label = exercise?.name ?? t('gym.unknownExercise');
          const amount = prescriptionText(t, item, exercise?.type);
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityHint={amount}
              onPress={() =>
                router.push({ pathname: '/exercise', params: { exerciseId: item.exerciseId } })
              }
              style={({ pressed }) => [styles.exercise, pressed && styles.pressed]}
            >
              <Text style={styles.exerciseName}>{label}</Text>
              <Text style={styles.muted}>{amount}</Text>
            </Pressable>
          );
        })}
        {exercises.length === 0 ? <Text style={styles.muted}>{t('gym.noExercises')}</Text> : null}
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: {
      gap: spacing.sm,
      padding: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
    },
    name: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    exercise: {
      minHeight: touchSize,
      justifyContent: 'center',
      paddingVertical: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    exerciseName: { fontSize: fontSize.body, color: colors.text },
    pressed: { opacity: 0.6 },
  }),
);
