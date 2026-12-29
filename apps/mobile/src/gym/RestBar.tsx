// The rest after a set, counting down (FR-2.17). The alert at the end is in rest-alert.ts.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { colors, spacing } from '@/theme';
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

export function RestBar({ endsAt }: { endsAt: number }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [endsAt]);

  const left = Math.ceil((endsAt - now) / 1000);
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

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center' },
  time: {
    flex: 1,
    marginRight: spacing.sm,
    fontSize: 20,
    fontWeight: '700',
    color: colors.success,
    fontVariant: ['tabular-nums'],
  },
});
