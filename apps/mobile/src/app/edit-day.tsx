// Editing one day of the plan: name, weekday, and its exercises with sets, reps and rest (FR-2.8,
// FR-2.10). The changes go into the draft; the plan screen saves them.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { PlanExercise } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { TextField } from '@/components/TextField';
import { goBack, TitledScreen } from '@/food/TitledScreen';
import { changeDraft, useDraft } from '@/gym/draft';
import { MAX_EXERCISES, move, removeAt, replaceAt, setReps, setWeekday } from '@/gym/plan';
import type { DraftDay } from '@/gym/plan';
import { prescriptionText } from '@/gym/prescription';
import { useExercises } from '@/gym/queries';
import { Stepper } from '@/gym/Stepper';
import { WeekdayPicker } from '@/gym/WeekdayPicker';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';

export default function EditDay() {
  const styles = useStyles();
  const { t } = useTranslation();
  const index = Number(useLocalSearchParams<{ day?: string }>().day);
  const draft = useDraft();
  const { byId } = useExercises();
  /** The exercise whose numbers are open for changing. */
  const [open, setOpen] = useState<number | null>(null);
  const day = draft?.days[index];
  if (!day) return <Redirect href="/gym" />;

  const changeDay = (next: (day: DraftDay) => Partial<DraftDay>) =>
    changeDraft(({ days }) => ({
      days: days.map((old, i) => (i === index ? { ...old, ...next(old) } : old)),
    }));
  const setExercise = (at: number, exercise: PlanExercise) =>
    changeDay((old) => ({ exercises: replaceAt(old.exercises, at, exercise) }));

  function moveExercise(at: number, step: -1 | 1) {
    changeDay((old) => ({ exercises: move(old.exercises, at, step) }));
    setOpen(at + step); // stays open while it moves
  }

  return (
    <TitledScreen title={t('gym.editor.dayTitle')}>
      <TextField
        label={t('gym.editor.dayName')}
        value={day.name}
        onChangeText={(name) => changeDay(() => ({ name }))}
        error={day.name.trim() === '' ? t('gym.editor.nameError') : undefined}
        maxLength={60}
      />
      <WeekdayPicker
        title={t('gym.editor.weekday')}
        value={day.weekday}
        onChange={(weekday) =>
          changeDraft(({ days }) => ({ days: setWeekday(days, index, weekday) }))
        }
        mayBeEmpty
      />
      <Text style={styles.heading} accessibilityRole="header">
        {t('gym.editor.exercises')}
      </Text>
      {day.exercises.map((item, i) => {
        const exercise = byId.get(item.exerciseId);
        const name = exercise?.name ?? t('gym.unknownExercise');
        const timed = exercise?.type === 'timed';
        const amount = prescriptionText(t, item, exercise?.type);
        const reps = timed ? { max: 600, step: 5, min: 5 } : { max: 100, step: 1, min: 1 };
        return (
          <View key={i} style={styles.exercise}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={name}
              accessibilityHint={amount}
              accessibilityState={{ expanded: open === i }}
              onPress={() => setOpen(open === i ? null : i)}
              style={({ pressed }) => [styles.open, pressed && styles.pressed]}
            >
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.muted}>
                {t('day.named', {
                  name: amount,
                  date: t('gym.rest', { seconds: item.restSeconds }),
                })}
              </Text>
            </Pressable>
            {open === i ? (
              <View style={styles.numbers}>
                <Stepper
                  label={t('gym.editor.sets')}
                  value={item.sets}
                  min={1}
                  max={10}
                  onChange={(sets) => setExercise(i, { ...item, sets })}
                />
                <Stepper
                  label={t(timed ? 'gym.editor.secondsFrom' : 'gym.editor.repsFrom')}
                  value={item.repMin}
                  {...reps}
                  onChange={(repMin) => setExercise(i, setReps(item, { repMin }))}
                />
                <Stepper
                  label={t(timed ? 'gym.editor.secondsTo' : 'gym.editor.repsTo')}
                  value={item.repMax}
                  {...reps}
                  onChange={(repMax) => setExercise(i, setReps(item, { repMax }))}
                />
                <Stepper
                  label={t('gym.editor.rest')}
                  value={item.restSeconds}
                  text={t('gym.seconds', { seconds: item.restSeconds })}
                  min={0}
                  max={600}
                  step={15}
                  onChange={(restSeconds) => setExercise(i, { ...item, restSeconds })}
                />
                <View style={styles.actions}>
                  <IconButton
                    icon="up"
                    label={t('gym.editor.up', { name })}
                    disabled={i === 0}
                    onPress={() => moveExercise(i, -1)}
                  />
                  <IconButton
                    icon="down"
                    label={t('gym.editor.down', { name })}
                    disabled={i === day.exercises.length - 1}
                    onPress={() => moveExercise(i, 1)}
                  />
                  <Button
                    label={t('gym.editor.swap')}
                    spokenLabel={t('gym.editor.swapName', { name })}
                    variant="link"
                    onPress={() =>
                      router.push({ pathname: '/exercises', params: { day: index, at: i } })
                    }
                  />
                  <Button
                    label={t('gym.editor.removeShort')}
                    spokenLabel={t('gym.editor.remove', { name })}
                    variant="link"
                    onPress={() => {
                      changeDay((old) => ({ exercises: removeAt(old.exercises, i) }));
                      setOpen(null);
                    }}
                  />
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
      {day.exercises.length < MAX_EXERCISES ? (
        <Button
          label={t('gym.editor.addExercise')}
          variant="secondary"
          onPress={() => router.push({ pathname: '/exercises', params: { day: index } })}
        />
      ) : null}
      <Button label={t('food.add.done')} onPress={goBack} />
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    exercise: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
    },
    open: { minHeight: touchSize, justifyContent: 'center' },
    pressed: { opacity: 0.6 },
    name: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    numbers: { gap: spacing.sm, paddingVertical: spacing.sm },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  }),
);
