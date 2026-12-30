// The day that is shown, arrows to the days next to it, and a calendar to jump to any day
// (FR-1.29). Days after `latest` can't be chosen (FR-1.30).
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { addDays } from '@easyfit/shared';
import { IconButton } from '@/components/IconButton';
import { formatDay } from '@/lib/format';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';
import { Calendar } from './Calendar';

type Props = { date: string; today: string; latest: string; onChange: (date: string) => void };

/** "Today, Mon, Dec 28", or only the date for other days. */
export function dayName(t: TFunction, date: string, today: string): string {
  const shown = formatDay(date);
  if (date === today) return t('day.named', { name: t('day.today'), date: shown });
  if (date === addDays(today, -1)) return t('day.named', { name: t('day.yesterday'), date: shown });
  if (date === addDays(today, 1)) return t('day.named', { name: t('day.tomorrow'), date: shown });
  return shown;
}

export function DateBar({ date, today, latest, onChange }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <View style={styles.bar}>
        <IconButton
          icon="left"
          label={t('day.previous')}
          onPress={() => onChange(addDays(date, -1))}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dayName(t, date, today)}
          accessibilityHint={t('day.choose')}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={({ pressed }) => [styles.date, pressed && styles.pressed]}
        >
          <Text style={styles.dateText}>{dayName(t, date, today)}</Text>
        </Pressable>
        <IconButton
          icon="right"
          label={t('day.next')}
          onPress={() => onChange(addDays(date, 1))}
          disabled={date >= latest}
        />
      </View>
      {open ? (
        <Calendar
          selected={date}
          latest={latest}
          onPick={(picked) => {
            setOpen(false);
            onChange(picked);
          }}
        />
      ) : null}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    date: {
      flex: 1,
      minHeight: touchSize,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
    },
    pressed: { opacity: 0.6 },
    dateText: {
      fontSize: fontSize.body,
      fontWeight: '600',
      color: colors.text,
      textAlign: 'center',
    },
  }),
);
