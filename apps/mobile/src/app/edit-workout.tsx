// Changing an earlier workout: its date, sets, rating and note (FR-2.20). Nothing is saved before
// "Save changes".
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { UnitSystem, Workout } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { DateBar } from '@/food/DateBar';
import { goBack, TitledScreen } from '@/food/TitledScreen';
import { Loading } from '@/gym/Loading';
import { editedWorkout, toItems, usePastWorkout, useSaveWorkout } from '@/gym/past';
import { replaceAt } from '@/gym/plan';
import { useExercises } from '@/gym/queries';
import { columnTitles, SetLine } from '@/gym/SetLine';
import { addRow, changeRow, isComplete } from '@/gym/workout';
import type { WorkoutItem } from '@/gym/workout';
import { FeelAndNote } from '@/gym/WorkoutFacts';
import { apiErrorKey } from '@/lib/api-errors';
import { useToday } from '@/lib/dates';
import { useMe } from '@/lib/queries';
import { fontSize, spacing, themed } from '@/theme';

const MAX_SETS = 30; // P2-D-16

export default function EditWorkout() {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const { query, workout } = usePastWorkout(id);
  const exercises = useExercises();
  if (workout && exercises.list) return <Editor workout={workout} />;
  return (
    <TitledScreen title={t('gym.past.edit')}>
      <Loading of={workout ? [exercises] : [query, exercises]} />
    </TitledScreen>
  );
}

function Editor({ workout }: { workout: Workout }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { byId } = useExercises();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const today = useToday();
  const save = useSaveWorkout();
  const [items, setItems] = useState(() => toItems(workout, byId));
  const [date, setDate] = useState(workout.date);
  const [feel, setFeel] = useState(workout.feel);
  const [note, setNote] = useState(workout.note ?? '');
  const complete = items.every(({ type, rows }) => rows.every((row) => isComplete(type, row)));
  const total = items.reduce((sum, { rows }) => sum + rows.length, 0);

  const change = (index: number, item: WorkoutItem) => setItems(replaceAt(items, index, item));
  const removeLast = (index: number, item: WorkoutItem) => {
    const rows = item.rows.slice(0, -1);
    if (rows.length > 0) change(index, { ...item, rows });
    else setItems(items.filter((_, i) => i !== index));
  };
  const submit = () =>
    save.mutate(editedWorkout(workout, { items, date, feel, note: note.trim() || null }), {
      onSuccess: goBack,
    });

  return (
    <TitledScreen
      title={t('gym.past.edit')}
      footer={
        <View style={styles.footer}>
          {complete ? null : <Text style={styles.error}>{t('gym.past.incomplete')}</Text>}
          {save.error ? <Notice kind="error" message={t(apiErrorKey(save.error))} /> : null}
          <Button
            label={t('gym.past.save')}
            disabled={!complete}
            loading={save.isPending}
            onPress={submit}
          />
        </View>
      }
    >
      <DateBar date={date} today={today} latest={today} onChange={setDate} />
      {items.map((item, index) => {
        const name = byId.get(item.exerciseId)?.name ?? t('gym.unknownExercise');
        const titles = columnTitles(t, item.type, units);
        return (
          <View key={item.exerciseId} style={styles.exercise}>
            <Text style={styles.name} accessibilityRole="header">
              {name}
            </Text>
            <View
              style={styles.titles}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {titles.weight ? <Text style={styles.column}>{titles.weight}</Text> : null}
              <Text style={styles.column}>{titles.amount}</Text>
            </View>
            {item.rows.map((row, i) => (
              <SetLine
                key={row.id}
                number={i + 1}
                type={item.type}
                row={row}
                units={units}
                onChange={(numbers) => change(index, changeRow(item, i, numbers))}
              />
            ))}
            <View style={styles.links}>
              <Button
                label={t('gym.workout.addSet')}
                spokenLabel={t('gym.past.addSetTo', { name })}
                variant="link"
                disabled={item.rows.length >= MAX_SETS}
                onPress={() => change(index, addRow(item))}
              />
              <Button
                label={t('gym.workout.removeSet')}
                spokenLabel={t('gym.past.removeSetOf', { name })}
                variant="link"
                disabled={total === 1}
                onPress={() => removeLast(index, item)}
              />
            </View>
          </View>
        );
      })}
      <FeelAndNote feel={feel} note={note} onFeel={setFeel} onNote={setNote} />
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    footer: {
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    exercise: { gap: spacing.sm },
    name: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    error: { fontSize: fontSize.small, color: colors.danger },
    titles: { flexDirection: 'row', gap: spacing.sm, paddingLeft: 32 },
    column: { flex: 1, textAlign: 'center', fontSize: fontSize.small, color: colors.textMuted },
    links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  }),
);
