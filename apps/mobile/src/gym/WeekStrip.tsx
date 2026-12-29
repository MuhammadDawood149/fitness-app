// The week at a glance: which weekdays have a workout, with today marked, and which
// were done or missed (FR-2.10). A missed day is only grey: no warning colours (NFR-2.9).
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Plan } from '@easyfit/shared';
import { weekdayName } from '@/lib/format';
import type { DayState } from './progress';
import { colors, fontSize, radius, spacing } from '@/theme';

type Props = {
  days: Plan['days'];
  today: number;
  stateOf: (day: Plan['days'][number]) => DayState;
};

const shortName = (weekday: number) => weekdayName(weekday, 'short');

export function WeekStrip({ days, today, stateOf }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.week}>
      {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
        const day = days.find((d) => d.weekday === weekday);
        const state = day && stateOf(day);
        const status = !state || state === 'open' ? null : t(`gym.status.${state}`);
        const workout = day && state !== 'missed';
        const planned = t('day.named', {
          name: weekdayName(weekday),
          date: day?.name ?? t('gym.restDay'),
        });
        return (
          <View
            key={weekday}
            accessible
            accessibilityLabel={status ? t('day.named', { name: planned, date: status }) : planned}
            style={[styles.cell, workout && styles.workout, weekday === today && styles.today]}
          >
            <Text style={[styles.label, workout && styles.labelWorkout]}>{shortName(weekday)}</Text>
            <Text
              style={[styles.status, workout && styles.labelWorkout]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {status ?? ' '}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: spacing.xs },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
  },
  workout: { backgroundColor: colors.successSurface, borderColor: colors.successSurface },
  today: { borderColor: colors.primary },
  label: { fontSize: fontSize.small, color: colors.textMuted },
  status: { fontSize: 11, color: colors.textMuted },
  labelWorkout: { color: colors.success, fontWeight: '700' },
});
