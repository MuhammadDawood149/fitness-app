// An exercise's earlier workouts and the chart of its estimated one-rep max (FR-2.24).
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { bestsOf, shownWeight } from '@easyfit/shared';
import type { ExerciseHistoryResponse, UnitSystem } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { LineChart } from '@/components/LineChart';
import { formatDate } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { fontSize, spacing, touchSize, themed } from '@/theme';
import { Loading } from './Loading';
import { useExerciseHistory } from './past';
import { useProgress } from './queries';
import { setText, unitText, weightText } from './set-text';

const PAGE = 10;

export function ExerciseHistory({ exerciseId }: { exerciseId: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const [shown, setShown] = useState(PAGE);
  // An exercise that was never done needs no request.
  const done = useProgress().progress.some((item) => item.exerciseId === exerciseId);
  const query = useExerciseHistory(exerciseId, done);
  const workouts = query.data?.workouts ?? [];

  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        {t('gym.past.exerciseTitle')}
      </Text>
      {done ? <Loading of={[query]} /> : <Text style={styles.muted}>{t('gym.past.never')}</Text>}
      <OneRepMaxChart workouts={workouts} units={units} />
      <View>
        {workouts.slice(0, shown).map(({ sessionId, date, sets }) => (
          <Pressable
            key={sessionId}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/past-workout', params: { id: sessionId } })}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Text style={styles.muted}>{formatDate(date)}</Text>
            <Text style={styles.text}>{sets.map((set) => setText(t, set, units)).join(', ')}</Text>
          </Pressable>
        ))}
      </View>
      {workouts.length > shown ? (
        <Button
          label={t('gym.past.more')}
          variant="link"
          onPress={() => setShown(shown + 2 * PAGE)}
        />
      ) : null}
    </View>
  );
}

type ChartProps = { workouts: ExerciseHistoryResponse['workouts']; units: UnitSystem };

function OneRepMaxChart({ workouts, units }: ChartProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  // The backend sends the newest first.
  const best = [...workouts].reverse().flatMap(({ date, sets }) => {
    const kg = bestsOf(sets).oneRepMaxKg;
    return kg === null ? [] : [{ date, kg }];
  });
  const first = best[0];
  const last = best[best.length - 1];
  if (!first || !last || best.length < 2) return null; // one point is no trend

  const [from, to] = [formatDate(first.date), formatDate(last.date)];
  const summary = t('gym.past.chartSpoken', {
    ...{ from, to },
    first: weightText(t, first.kg, units),
    last: weightText(t, last.kg, units),
    highest: weightText(t, Math.max(...best.map(({ kg }) => kg)), units),
  });
  return (
    <View style={styles.section}>
      <Text style={styles.muted}>{t('gym.past.chart')}</Text>
      <LineChart
        points={best.map(({ date, kg }) => ({ x: Date.parse(date), y: shownWeight(kg, units) }))}
        formatY={(weight) => t('gym.summary.weight', { weight, unit: unitText(t, units) })}
        from={from}
        to={to}
        summary={summary}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    section: { gap: spacing.sm },
    heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    text: { fontSize: fontSize.body, color: colors.text, lineHeight: 22 },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    row: {
      minHeight: touchSize,
      justifyContent: 'center',
      paddingVertical: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    pressed: { opacity: 0.6 },
  }),
);
