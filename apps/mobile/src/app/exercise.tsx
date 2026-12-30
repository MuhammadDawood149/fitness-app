// One exercise: its muscles and how to do it (FR-2.1), and its history (FR-2.24).
import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';
import { Text } from '@/components/Text';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TitledScreen } from '@/food/TitledScreen';
import { bodyFor } from '@/gym/exercise-body';
import { ExerciseHistory } from '@/gym/ExerciseHistory';
import { Loading } from '@/gym/Loading';
import { useExercises } from '@/gym/queries';
import { fontSize, spacing, themed } from '@/theme';

export default function ExerciseDetail() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { exerciseId = '' } = useLocalSearchParams<{ exerciseId?: string }>();
  const query = useExercises();
  const exercise = query.byId.get(exerciseId);

  const body = useMemo(() => bodyFor(exercise, null), [exercise]);

  return (
    <TitledScreen title={exercise?.name ?? t('gym.unknownExercise')} body={body}>
      <Loading of={[query]} />
      {query.list && !exercise ? (
        <Text style={styles.text}>{t('errors.exerciseNotFound')}</Text>
      ) : null}
      {exercise ? (
        <>
          <Text style={styles.text}>
            {t('gym.exercises.mainMuscle', { muscle: t(`gym.muscles.${exercise.primaryMuscle}`) })}
          </Text>
          {exercise.secondaryMuscles.length > 0 ? (
            <Text style={styles.text}>
              {t('gym.exercises.otherMuscles', {
                muscles: exercise.secondaryMuscles.map((m) => t(`gym.muscles.${m}`)).join(', '),
              })}
            </Text>
          ) : null}
          {exercise.howTo.length > 0 ? (
            <View style={styles.steps}>
              <Text style={styles.heading} accessibilityRole="header">
                {t('gym.exercises.howTo')}
              </Text>
              {exercise.howTo.map((step, i) => (
                <Text key={i} style={styles.text}>
                  {t('gym.exercises.step', { number: i + 1, step })}
                </Text>
              ))}
            </View>
          ) : null}
          <ExerciseHistory exerciseId={exercise.id} />
        </>
      ) : null}
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    steps: { gap: spacing.sm },
    text: { fontSize: fontSize.body, color: colors.text, lineHeight: 24 },
  }),
);
