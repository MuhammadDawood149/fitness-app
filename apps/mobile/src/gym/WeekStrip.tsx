// The week next to the body: which weekdays have a workout, with today marked, and which
// were done or missed (FR-2.10). A missed day is only grey: no warning colours (NFR-2.9).
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import type { Plan } from '@easyfit/shared';
import { inLanguage } from '@/i18n/names';
import { weekdayName } from '@/lib/format';
import type { DayState } from './progress';
import { fontSize, spacing, themed } from '@/theme';

type Props = {
  days: Plan['days'];
  today: number;
  stateOf: (day: Plan['days'][number]) => DayState;
};

const shortName = (weekday: number) => weekdayName(weekday, 'short');

export function WeekStrip({ days, today, stateOf }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View>
      {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
        const day = days.find((d) => d.weekday === weekday);
        const workout = day ? inLanguage(day.name) : t('gym.restDay');
        const state = day && stateOf(day);
        const status = !state || state === 'open' ? null : t(`gym.status.${state}`);
        const planned = t('day.named', {
          name: weekdayName(weekday),
          date: workout,
        });
        return (
          <View
            key={weekday}
            accessible
            accessibilityLabel={status ? t('day.named', { name: planned, date: status }) : planned}
            style={[styles.row, weekday === today && styles.today]}
          >
            <Text style={[styles.label, weekday === today && styles.now]}>
              {shortName(weekday)}
            </Text>
            <Text
              style={[styles.label, styles.workout, weekday === today && styles.now]}
              numberOfLines={1}
            >
              {status ?? workout}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: {
      minHeight: 34,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    today: { borderTopWidth: 3, borderTopColor: colors.accent },
    label: { fontSize: fontSize.small, color: colors.textMuted },
    workout: { flex: 1, textAlign: 'right' },
    now: { color: colors.text, fontWeight: '600' },
  }),
);
