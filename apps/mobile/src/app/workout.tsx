// The workout that is going on: one exercise at a time, with its sets (FR-2.13 to FR-2.19,
// FR-2.22). Everything is saved on the phone at once, so it goes on after the app was closed.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useTranslation } from 'react-i18next';
import type { UnitSystem } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { TitledScreen } from '@/food/TitledScreen';
import { inLanguage } from '@/i18n/names';
import { Chips } from '@/gym/Chips';
import { bodyFor } from '@/gym/exercise-body';
import { useRestLeft } from '@/gym/RestBar';
import { prescriptionText } from '@/gym/prescription';
import { useExercises, useProgress } from '@/gym/queries';
import { RestBar } from '@/gym/RestBar';
import { columnTitles, SetLine } from '@/gym/SetLine';
import { hintText, setText } from '@/gym/set-text';
import {
  addRow,
  canAddRow,
  changeItem,
  changeRow,
  doneRows,
  isDone,
  removeItem,
  removeRow,
  toggleRow,
} from '@/gym/workout';
import type { Ongoing } from '@/gym/workout';
import { changeWorkout, discardWorkout, finishWorkout, useWorkouts } from '@/gym/workouts';
import { useMe } from '@/lib/queries';
import { fontSize, radius, spacing, themed } from '@/theme';

type Question = 'finish' | 'nothing' | 'delete' | 'remove';

export default function WorkoutScreen() {
  const { userId, ongoing, summary } = useWorkouts();
  useKeepAwake(); // P2-D-10

  // Finished or deleted.
  useEffect(() => {
    if (!userId || ongoing) return;
    if (summary) router.replace('/workout-summary');
    else router.dismissTo('/gym');
  }, [userId, ongoing, summary]);

  return ongoing ? <OngoingWorkout workout={ongoing} /> : null;
}

function OngoingWorkout({ workout }: { workout: Ongoing }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { unsaved } = useWorkouts();
  const { byId } = useExercises();
  const { progress } = useProgress();
  const [question, setQuestion] = useState<Question | null>(null);
  const { items, current } = workout;
  const item = items[current];
  const nameOf = (id: string) => byId.get(id)?.name ?? t('gym.unknownExercise');
  const rows = items.flatMap(({ rows: all }) => all);
  const left = rows.filter((row) => row.completedAt === null).length;

  const exercise = item && byId.get(item.exerciseId);
  const next = item?.rows.find((row) => row.completedAt === null) ?? item?.rows.at(-1);
  const barKg = next?.weightKg ?? null;
  const restLeft = useRestLeft(workout.restEndsAt);
  // During a rest the body is full of liquid, which drains until the next set.
  const rest = restLeft > 0 && item ? Math.min(restLeft / (item.restSeconds || 1), 1) : undefined;
  const lifting = useMemo(() => bodyFor(exercise, barKg), [exercise, barKg]);
  const body = useMemo(
    () => (rest === undefined ? lifting : { ...lifting, amount: 0, liquid: rest }),
    [lifting, rest],
  );

  const show = (index: number) => changeWorkout((old) => ({ ...old, current: index }));
  const remove = () => {
    setQuestion(null);
    changeWorkout((old) => removeItem(old, current));
  };
  function finish() {
    if (left === rows.length) setQuestion('nothing');
    else if (left > 0) setQuestion('finish');
    else finishWorkout(progress);
  }

  const last = current >= items.length - 1;
  const questions = {
    finish: {
      text: t('gym.workout.notDone', { count: left }),
      yes: t('gym.workout.finishAnyway'),
      act: () => finishWorkout(progress),
    },
    nothing: {
      text: t('gym.workout.nothingDone'),
      yes: t('gym.workout.deleteYes'),
      act: discardWorkout,
    },
    delete: {
      text: t('gym.workout.deleteQuestion'),
      yes: t('gym.workout.deleteYes'),
      act: discardWorkout,
    },
    remove: {
      text: t('gym.workout.removeQuestion', { name: item ? nameOf(item.exerciseId) : '' }),
      yes: t('gym.editor.removeShort'),
      act: remove,
    },
  };
  const asking = question && questions[question];

  return (
    <TitledScreen
      title={inLanguage(workout.name)}
      body={body}
      footer={
        <View style={styles.footer}>
          {asking ? (
            <View style={styles.question} accessibilityRole="alert">
              <Text style={styles.text}>{asking.text}</Text>
              <Button
                label={asking.yes}
                variant={question === 'finish' ? 'primary' : 'danger'}
                large
                onPress={asking.act}
              />
              <Button
                label={t('gym.workout.keepGoing')}
                variant="secondary"
                large
                onPress={() => setQuestion(null)}
              />
            </View>
          ) : (
            <>
              {workout.restEndsAt !== null ? <RestBar endsAt={workout.restEndsAt} /> : null}
              {last ? null : (
                <Button label={t('gym.workout.next')} large onPress={() => show(current + 1)} />
              )}
              <Button
                label={t('gym.workout.finish')}
                variant={last ? 'primary' : 'link'}
                large={last}
                onPress={finish}
              />
            </>
          )}
        </View>
      }
    >
      {unsaved ? <Notice kind="error" message={t('gym.workout.unsaved')} /> : null}
      {items.length > 0 ? (
        <Chips
          title={t('gym.workout.exercises')}
          value={current}
          onChange={show}
          oneLine
          choices={items.map((other, value) => {
            const name = nameOf(other.exerciseId);
            return isDone(other)
              ? {
                  value,
                  label: t('gym.workout.checked', { name }),
                  spokenLabel: t('gym.workout.allDone', { name }),
                }
              : { value, label: name };
          })}
        />
      ) : (
        <Text style={styles.text}>{t('gym.workout.empty')}</Text>
      )}
      {item ? <CurrentExercise key={current} workout={workout} index={current} /> : null}
      {item ? (
        <View style={styles.links}>
          <Button
            label={t('gym.workout.howTo')}
            variant="link"
            onPress={() =>
              router.push({ pathname: '/exercise', params: { exerciseId: item.exerciseId } })
            }
          />
          <Button
            label={t('gym.editor.swap')}
            spokenLabel={t('gym.editor.swapName', { name: nameOf(item.exerciseId) })}
            variant="link"
            onPress={() =>
              router.push({ pathname: '/exercises', params: { workout: '1', at: current } })
            }
          />
          <Button
            label={t('gym.editor.removeShort')}
            spokenLabel={t('gym.editor.remove', { name: nameOf(item.exerciseId) })}
            variant="link"
            onPress={() => (doneRows(item).length > 0 ? setQuestion('remove') : remove())}
          />
        </View>
      ) : null}
      <Button
        label={t('gym.editor.addExercise')}
        variant="secondary"
        onPress={() => router.push({ pathname: '/exercises', params: { workout: '1' } })}
      />
      <Button label={t('gym.deleteWorkout')} variant="link" onPress={() => setQuestion('delete')} />
    </TitledScreen>
  );
}

/** The exercise with its hint, last time's numbers and its sets. */
function CurrentExercise({ workout, index }: { workout: Ongoing; index: number }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { byId } = useExercises();
  const { progress } = useProgress();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const item = workout.items[index];
  if (!item) return null;

  const exercise = byId.get(item.exerciseId);
  const past = progress.find((other) => other.exerciseId === item.exerciseId);
  const hint = exercise ? hintText(t, exercise, item, past, units) : null;
  const titles = columnTitles(t, item.type, units);
  const change = (next: Parameters<typeof changeItem>[2]) =>
    changeWorkout((old) => changeItem(old, index, next));
  let before = t(item.type === 'weight_reps' ? 'gym.workout.first' : 'gym.workout.firstOther');
  if (past)
    before = t('gym.workout.last', {
      sets: past.last.map((set) => setText(t, set, units)).join(', '),
    });

  return (
    <View style={styles.exercise}>
      <View>
        <Text style={styles.name} accessibilityRole="header">
          {exercise?.name ?? t('gym.unknownExercise')}
        </Text>
        <Text style={styles.muted}>{prescriptionText(t, item, item.type)}</Text>
        <Text style={styles.muted}>{before}</Text>
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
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
          onChange={(numbers) => change((old) => changeRow(old, i, numbers))}
          onToggle={() => changeWorkout((old) => toggleRow(old, index, i))}
        />
      ))}
      <View style={styles.links}>
        <Button
          label={t('gym.workout.addSet')}
          variant="link"
          disabled={!canAddRow(workout, item)}
          onPress={() => change(addRow)}
        />
        <Button
          label={t('gym.workout.removeSet')}
          variant="link"
          disabled={item.rows[item.rows.length - 1]?.completedAt !== null}
          onPress={() => change(removeRow)}
        />
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    footer: {
      gap: spacing.xs,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    question: { gap: spacing.sm },
    exercise: { gap: spacing.sm },
    name: { fontSize: 20, fontWeight: '700', color: colors.text },
    text: { fontSize: fontSize.body, color: colors.text, lineHeight: 22 },
    muted: { fontSize: fontSize.small, color: colors.textMuted, lineHeight: 20 },
    hint: {
      padding: spacing.sm + 4,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      fontSize: fontSize.body,
      fontWeight: '600',
      color: colors.text,
    },
    titles: { flexDirection: 'row', gap: spacing.sm, paddingLeft: 32, paddingRight: 64 },
    column: { flex: 1, textAlign: 'center', fontSize: fontSize.small, color: colors.textMuted },
    links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  }),
);
