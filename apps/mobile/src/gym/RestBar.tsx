// The rest after a set, counting down (FR-2.17). The alert at the end is in rest-alert.ts.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { spacing, themed } from '@/theme';
import { changeWorkout } from './workouts';

const STEP_MS = 15 * 1000;

/** 83 seconds -> "1:23" */
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const move = (ms: number) =>
  changeWorkout((old) => ({
    ...old,
    restEndsAt: old.restEndsAt === null ? null : old.restEndsAt + ms,
  }));

/** The seconds that are left of a rest; 0 without one. */
export function useRestLeft(endsAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [endsAt]);
  return endsAt === null ? 0 : Math.max(Math.ceil((endsAt - now) / 1000), 0);
}

export function RestBar({ endsAt }: { endsAt: number }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const left = useRestLeft(endsAt);
  if (left <= 0) return null;
  return (
    <View style={styles.bar}>
      <Text style={styles.time} accessibilityRole="timer">
        {t('gym.workout.rest', { time: clock(left) })}
      </Text>
      <Button
        label={t('gym.workout.less15')}
        spokenLabel={t('gym.workout.restLess')}
        variant="link"
        large
        onPress={() => move(-STEP_MS)}
      />
      <Button
        label={t('gym.workout.more15')}
        spokenLabel={t('gym.workout.restMore')}
        variant="link"
        large
        onPress={() => move(STEP_MS)}
      />
      <Button
        label={t('gym.workout.skipRest')}
        variant="link"
        large
        onPress={() => changeWorkout((old) => ({ ...old, restEndsAt: null }))}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'center' },
    time: {
      flex: 1,
      marginRight: spacing.sm,
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
  }),
);
