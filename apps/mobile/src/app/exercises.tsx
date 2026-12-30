// The exercise library: search by name, filter by muscle and equipment (FR-2.2). It is also where
// an exercise is chosen for the plan; for a swap it starts with the same muscle (FR-2.8, T2-13).
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { equipmentSchema } from '@easyfit/shared';
import type { Equipment, Exercise, Muscle } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { TextField } from '@/components/TextField';
import { TitledScreen } from '@/food/TitledScreen';
import { Chips } from '@/gym/Chips';
import { muscleChoices } from '@/gym/labels';
import { Loading } from '@/gym/Loading';
import { usePick } from '@/gym/pick';
import { findExercises } from '@/gym/plan';
import { useExercises, useGymAnswers } from '@/gym/queries';
import { fontSize, spacing, touchSize, themed } from '@/theme';

export default function Exercises() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { params, pick, swapping } = usePick();
  const gym = useGymAnswers();
  const query = useExercises();
  const [text, setText] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(swapping?.primaryMuscle ?? null);
  const [equipment, setEquipment] = useState<Equipment | null>(gym?.equipment ?? null);
  const found = findExercises(query.list ?? [], { text, muscle, equipment }).filter(
    (exercise) => exercise.id !== swapping?.id,
  );

  // For a swap, the muscle that is already chosen comes first, where it can be seen.
  const start = swapping?.primaryMuscle;
  const muscles = muscleChoices(t).sort(
    (a, b) => Number(b.value === start) - Number(a.value === start),
  );

  const openDetail = (exercise: Exercise) =>
    router.push({ pathname: '/exercise', params: { exerciseId: exercise.id } });
  function choose(exercise: Exercise) {
    if (!pick) return openDetail(exercise);
    pick(exercise);
    router.back();
  }

  let title = t('gym.library');
  if (pick) title = t('gym.editor.addExercise');
  if (swapping) title = t('gym.editor.swapName', { name: swapping.name });

  return (
    <TitledScreen title={title}>
      <TextField
        label={t('gym.exercises.search')}
        value={text}
        onChangeText={setText}
        autoCorrect={false}
        maxLength={60}
      />
      <Chips<Muscle | null>
        title={t('gym.exercises.muscle')}
        value={muscle}
        onChange={setMuscle}
        oneLine
        choices={[{ value: null, label: t('gym.exercises.all') }, ...muscles]}
      />
      <Chips<Equipment | null>
        title={t('onboarding.trainingDetails.equipment')}
        value={equipment}
        onChange={setEquipment}
        oneLine
        choices={[
          { value: null, label: t('gym.exercises.all') },
          ...equipmentSchema.options.map((value) => ({
            value,
            label: t(`onboarding.trainingDetails.${value}`),
          })),
        ]}
      />
      <Loading of={[query]} />
      <View>
        {found.map((exercise) => {
          const muscleName = t(`gym.muscles.${exercise.primaryMuscle}`);
          return (
            <View key={exercise.id} style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={exercise.name}
                accessibilityHint={muscleName}
                onPress={() => choose(exercise)}
                style={({ pressed }) => [styles.open, pressed && styles.pressed]}
              >
                <Text style={styles.name}>{exercise.name}</Text>
                <Text style={styles.muted}>{muscleName}</Text>
              </Pressable>
              {pick ? (
                <IconButton
                  icon="right"
                  label={t('gym.exercises.about', { name: exercise.name })}
                  onPress={() => openDetail(exercise)}
                />
              ) : null}
            </View>
          );
        })}
      </View>
      {query.list && found.length === 0 ? (
        <Text style={styles.nothing}>{t('gym.exercises.nothing')}</Text>
      ) : null}
      {query.list ? (
        <Button
          label={t('gym.custom.title')}
          variant="secondary"
          onPress={() => router.push({ pathname: '/custom-exercise', params })}
        />
      ) : null}
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    open: { flex: 1, minHeight: touchSize, justifyContent: 'center', paddingVertical: spacing.sm },
    pressed: { opacity: 0.6 },
    name: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    nothing: { fontSize: fontSize.body, color: colors.textMuted },
  }),
);
