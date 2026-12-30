// A month of days to pick from (FR-1.29). Weeks start on Monday.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { addDays } from '@easyfit/shared';
import { IconButton } from '@/components/IconButton';
import { formatDate, formatMonth, formatNumber, formatWeekday } from '@/lib/format';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';

type Props = { selected: string; latest: string; onPick: (date: string) => void };

const A_MONDAY = '2026-01-05';
const WEEK = [0, 1, 2, 3, 4, 5, 6];

/** All days of the month, after empty places for the weekdays before the 1st. */
function cellsOf(first: string): (string | null)[] {
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const cells: (string | null)[] = Array.from({ length: weekday }, () => null);
  for (let day = first; day.slice(0, 7) === first.slice(0, 7); day = addDays(day, 1)) {
    cells.push(day);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function Calendar({ selected, latest, onPick }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [first, setFirst] = useState(`${selected.slice(0, 7)}-01`);
  const cells = cellsOf(first);
  const nextFirst = `${addDays(first, 31).slice(0, 7)}-01`;
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <View style={styles.calendar}>
      <View style={styles.head}>
        <IconButton
          icon="left"
          label={t('day.previousMonth')}
          onPress={() => setFirst(`${addDays(first, -1).slice(0, 7)}-01`)}
        />
        <Text style={styles.month} accessibilityLiveRegion="polite">
          {formatMonth(first)}
        </Text>
        <IconButton
          icon="right"
          label={t('day.nextMonth')}
          onPress={() => setFirst(nextFirst)}
          disabled={nextFirst > latest}
        />
      </View>
      <View style={styles.week}>
        {WEEK.map((i) => (
          <Text key={i} style={styles.weekday}>
            {formatWeekday(addDays(A_MONDAY, i))}
          </Text>
        ))}
      </View>
      {weeks.map((week, i) => (
        <View key={i} style={styles.week}>
          {week.map((day, j) =>
            day === null ? (
              <View key={j} style={styles.cell} />
            ) : (
              <Pressable
                key={j}
                accessibilityRole="button"
                accessibilityLabel={formatDate(day)}
                accessibilityState={{ selected: day === selected, disabled: day > latest }}
                disabled={day > latest}
                onPress={() => onPick(day)}
                style={({ pressed }) => [
                  styles.cell,
                  day === selected && styles.selected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.day,
                    day === selected && styles.daySelected,
                    day > latest && styles.dayOff,
                  ]}
                >
                  {formatNumber(Number(day.slice(8)))}
                </Text>
              </Pressable>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    // Uses part of the screen's side padding, so each day is about 48 dp wide on most phones.
    calendar: { marginHorizontal: -spacing.md },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
    },
    month: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    week: { flexDirection: 'row' },
    weekday: {
      flex: 1,
      textAlign: 'center',
      paddingVertical: spacing.sm,
      fontSize: fontSize.small,
      color: colors.textMuted,
    },
    cell: {
      flex: 1,
      minHeight: touchSize,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
    },
    selected: { backgroundColor: colors.primary },
    pressed: { opacity: 0.6 },
    day: { fontSize: fontSize.body, color: colors.text },
    daySelected: { color: colors.onPrimary, fontWeight: '700' },
    dayOff: { color: colors.border },
  }),
);
