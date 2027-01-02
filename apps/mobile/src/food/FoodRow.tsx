// A food in a list: its name, an amount with the calories (FR-1.9), and a "+" that logs exactly
// that amount with one tap (NFR-1.3, FR-1.15). A tap on the row opens the food.
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { nutrientsFor } from '@easyfit/shared';
import type { Food } from '@easyfit/shared';
import { IconButton } from '@/components/IconButton';
import { formatNumber } from '@/lib/format';
import { language } from '@/i18n/language';
import { useWatchedFood } from '@/suggestions/queries';
import { fontSize, spacing, touchSize, themed } from '@/theme';
import { amountText } from './amount';
import type { StartAmount } from './amount';

type Props = {
  food: Food;
  start: StartAmount;
  onOpen: () => void;
  onAdd: () => void;
  adding: boolean;
};

export function FoodRow({ food, start, onOpen, onAdd, adding }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const serving = food.servings.find((s) => s.id === start.servingId);
  const amount = amountText(t, {
    servingName: serving?.name ?? null,
    quantity: start.quantity,
    grams: start.grams,
  });
  const watched = useWatchedFood(food.id);
  // The other script is shown small next to the name (FR-7.11).
  const urduFirst = language === 'ur' && Boolean(food.nameUr);
  const name = (urduFirst && food.nameUr) || food.name;
  const other = urduFirst ? food.name : food.nameUr;
  const line = t('food.line', {
    amount,
    kcal: formatNumber(nutrientsFor(food.per100g, start.grams).kcal),
  });
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityHint={line}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={styles.names}>
          <Text style={styles.name}>{name}</Text>
          {other ? <Text style={styles.tag}>{other}</Text> : null}
        </View>
        <Text style={styles.line}>{line}</Text>
        {watched ? (
          <Text style={styles.tag}>
            {t('food.watched', { symptom: t(`progress.symptoms.${watched.symptom}`) })}
          </Text>
        ) : null}
        {food.isEstimate ? <Text style={styles.tag}>{t('food.estimated')}</Text> : null}
      </Pressable>
      <IconButton
        icon="plus"
        label={t('food.add.quick', { name, amount })}
        onPress={onAdd}
        loading={adding}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    open: { flex: 1, minHeight: touchSize, justifyContent: 'center', paddingVertical: spacing.sm },
    pressed: { opacity: 0.6 },
    names: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm },
    name: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
    line: { fontSize: fontSize.small, color: colors.text },
    tag: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
