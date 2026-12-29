// The week at a glance: which weekdays have a workout, with today marked (FR-2.10).
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Plan } from '@easyfit/shared';
import { weekdayName } from '@/lib/format';
import { colors, fontSize, radius, spacing } from '@/theme';

export function WeekStrip({ days, today }: { days: Plan['days']; today: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.week}>
      {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
        const day = days.find((d) => d.weekday === weekday);
        const spoken = t('day.named', {
          name: weekdayName(weekday),
          date: day?.name ?? t('gym.restDay'),
        });
        return (
          <View
            key={weekday}
            accessible
            accessibilityLabel={spoken}
            style={[styles.cell, day && styles.workout, weekday === today && styles.today]}
          >
            <Text style={[styles.label, day && styles.labelWorkout]}>
              {weekdayName(weekday, 'short')}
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
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
  },
  workout: { backgroundColor: colors.successSurface, borderColor: colors.successSurface },
  today: { borderColor: colors.primary },
  label: { fontSize: fontSize.small, color: colors.textMuted },
  labelWorkout: { color: colors.success, fontWeight: '700' },
});
