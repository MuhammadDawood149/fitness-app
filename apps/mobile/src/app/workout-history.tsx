// The workouts of a month, newest first (FR-2.20). A tap opens one.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@/components/IconButton';
import { TitledScreen } from '@/food/TitledScreen';
import { inLanguage } from '@/i18n/names';
import { Loading } from '@/gym/Loading';
import { otherMonth, useMonth } from '@/gym/past';
import { useToday } from '@/lib/dates';
import { formatDay, formatMonth } from '@/lib/format';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';

export default function WorkoutHistory() {
  const styles = useStyles();
  const { t } = useTranslation();
  const thisMonth = `${useToday().slice(0, 7)}-01`;
  const [month, setMonth] = useState(thisMonth);
  const { query, workouts, waitingIds } = useMonth(month);

  return (
    <TitledScreen title={t('gym.past.title')}>
      <View style={styles.month}>
        <IconButton
          icon="left"
          label={t('gym.past.previousMonth')}
          onPress={() => setMonth(otherMonth(month, -1))}
        />
        <Text style={styles.name}>{formatMonth(month)}</Text>
        <IconButton
          icon="right"
          label={t('gym.past.nextMonth')}
          disabled={month >= thisMonth}
          onPress={() => setMonth(otherMonth(month, 1))}
        />
      </View>
      <Loading of={[query]} />
      {workouts.map(({ id, name, date, sets }) => {
        const count = t('gym.past.sets', { count: sets.length });
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/past-workout', params: { id } })}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <Text style={styles.name}>{inLanguage(name)}</Text>
            <Text style={styles.muted}>
              {t('gym.past.row', { day: formatDay(date), sets: count })}
            </Text>
            {waitingIds.has(id) ? <Text style={styles.muted}>{t('gym.past.waiting')}</Text> : null}
          </Pressable>
        );
      })}
      {query.data && workouts.length === 0 ? (
        <Text style={styles.muted}>{t('gym.past.none')}</Text>
      ) : null}
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    name: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    card: {
      gap: 2,
      minHeight: touchSize,
      padding: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
    },
    pressed: { opacity: 0.6 },
  }),
);
