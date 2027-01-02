// One meal on Home: its entries, the calories together, and "+ Add" (FR-1.25).
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import type { DayResponse, Entry } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { formatNumber } from '@/lib/format';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';
import { amountText } from './amount';
import { useFoodName } from './queries';

type Props = {
  meal: DayResponse['meals'][number];
  /** Ids of entries that are not sent yet. */
  waiting: Set<string>;
  onAdd: () => void;
  onCopy: () => void;
  onOpen: (entry: Entry) => void;
};

export function MealCard({
  meal: { meal, totals, entries },
  waiting,
  onAdd,
  onCopy,
  onOpen,
}: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const foodName = useFoodName();
  const name = t(`meals.${meal}`);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.titles}>
          <Text style={styles.name} accessibilityRole="header">
            {name}
          </Text>
          <Text style={styles.muted}>{t('day.kcal', { kcal: formatNumber(totals.kcal) })}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('day.addTo', { meal: name })}
          onPress={onAdd}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          <Text style={styles.addText}>{t('day.add')}</Text>
        </Pressable>
      </View>
      {entries.map((entry) => {
        const kcal = t('day.kcal', { kcal: formatNumber(entry.kcal) });
        const amount = amountText(t, entry);
        const food = foodName(entry.foodId, entry.foodName);
        return (
          <Pressable
            key={entry.id}
            accessibilityRole="button"
            accessibilityLabel={food}
            accessibilityHint={t('day.named', { name: amount, date: kcal })}
            onPress={() => onOpen(entry)}
            style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
          >
            <View style={styles.titles}>
              <Text style={styles.food}>{food}</Text>
              <Text style={styles.muted}>{amount}</Text>
              {waiting.has(entry.id) ? (
                <Text style={styles.muted}>{t('offline.waiting')}</Text>
              ) : null}
            </View>
            <Text style={styles.kcal}>{kcal}</Text>
          </Pressable>
        );
      })}
      {entries.length === 0 ? (
        <Button
          label={t('day.copy')}
          spokenLabel={t('day.copyTo', { meal: name })}
          variant="link"
          onPress={onCopy}
        />
      ) : null}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      padding: spacing.md,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    titles: { flex: 1, gap: 2 },
    name: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    add: {
      minHeight: touchSize,
      minWidth: touchSize,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      backgroundColor: colors.tile,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addText: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    pressed: { opacity: 0.6 },
    entry: {
      minHeight: touchSize,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      marginTop: spacing.sm,
    },
    food: { fontSize: fontSize.body, color: colors.text },
    kcal: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  }),
);
