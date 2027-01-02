// One earlier workout: its numbers, records and sets, with Edit and Delete (FR-2.20).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { UnitSystem } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { goBack, TitledScreen } from '@/food/TitledScreen';
import { inLanguage } from '@/i18n/names';
import { Loading } from '@/gym/Loading';
import { setsByExercise, useDeleteWorkout, usePastWorkout } from '@/gym/past';
import { useExercises } from '@/gym/queries';
import { setText } from '@/gym/set-text';
import { WorkoutFacts } from '@/gym/WorkoutFacts';
import { apiErrorKey } from '@/lib/api-errors';
import { formatDate } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { fontSize, spacing, themed } from '@/theme';

const FEELS = [1, 2, 3, 4, 5] as const;

export default function PastWorkout() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const { query, workout, records } = usePastWorkout(id);
  const { byId } = useExercises();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const remove = useDeleteWorkout();
  const [asking, setAsking] = useState(false);
  const feel = FEELS.find((value) => value === workout?.feel);

  if (!workout)
    return (
      <TitledScreen title={t('gym.past.title')}>
        <Loading of={[query]} />
      </TitledScreen>
    );
  return (
    <TitledScreen title={inLanguage(workout.name)}>
      <Text style={styles.muted}>{formatDate(workout.date)}</Text>
      <WorkoutFacts workout={workout} records={records} />
      {setsByExercise(workout).map(({ exerciseId, sets }) => (
        <View key={exerciseId}>
          <Text style={styles.name}>{byId.get(exerciseId)?.name ?? t('gym.unknownExercise')}</Text>
          <Text style={styles.text}>{sets.map((set) => setText(t, set, units)).join(', ')}</Text>
        </View>
      ))}
      {feel ? (
        <Text style={styles.text}>
          {t('gym.past.feel', { feel: t(`gym.summary.feels.${feel}`) })}
        </Text>
      ) : null}
      {workout.note ? <Text style={styles.text}>{workout.note}</Text> : null}
      {remove.error ? <Notice kind="error" message={t(apiErrorKey(remove.error))} /> : null}
      {asking ? (
        <View style={styles.question} accessibilityRole="alert">
          <Text style={styles.text}>{t('gym.past.deleteQuestion')}</Text>
          <Button
            label={t('gym.workout.deleteYes')}
            variant="danger"
            loading={remove.isPending}
            onPress={() => remove.mutate(id, { onSuccess: goBack })}
          />
          <Button
            label={t('gym.past.keep')}
            variant="secondary"
            disabled={remove.isPending}
            onPress={() => setAsking(false)}
          />
        </View>
      ) : (
        <>
          <Button
            label={t('gym.past.edit')}
            variant="secondary"
            onPress={() => router.push({ pathname: '/edit-workout', params: { id } })}
          />
          <Button label={t('gym.deleteWorkout')} variant="link" onPress={() => setAsking(true)} />
        </>
      )}
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    name: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    text: { fontSize: fontSize.body, color: colors.text, lineHeight: 22 },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    question: { gap: spacing.sm },
  }),
);
