// Copy a meal from another day (FR-1.22). It starts with the day before.
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { addDays } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { amountText } from '@/food/amount';
import { DateBar } from '@/food/DateBar';
import { LoadProblem } from '@/food/LoadProblem';
import { useMealParams } from '@/food/params';
import { useCopyMeal, useDay, useFoodName } from '@/food/queries';
import { TitledScreen } from '@/food/TitledScreen';
import { apiErrorKey } from '@/lib/api-errors';
import { useToday } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import { fontSize, spacing, themed, useColors } from '@/theme';

export default function CopyMeal() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const foodName = useFoodName();
  const { date, meal } = useMealParams();
  const today = useToday();
  const [fromDate, setFromDate] = useState(addDays(date, -1));
  const day = useDay(fromDate);
  const copy = useCopyMeal();
  const entries = day.data?.meals.find((one) => one.meal === meal)?.entries;

  return (
    <TitledScreen title={t('food.copy.title', { meal: t(`meals.${meal}`) })}>
      <Text style={styles.label}>{t('food.copy.from')}</Text>
      <DateBar date={fromDate} today={today} latest={today} onChange={setFromDate} />
      {day.isError && !day.data ? <LoadProblem query={day} /> : null}
      {day.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('app.loading')} />
      ) : null}
      <View>
        {entries?.map((entry) => (
          <View key={entry.id} style={styles.entry}>
            <Text style={styles.name}>{foodName(entry.foodId, entry.foodName)}</Text>
            <Text style={styles.line}>
              {t('food.line', { amount: amountText(t, entry), kcal: formatNumber(entry.kcal) })}
            </Text>
          </View>
        ))}
      </View>
      {entries?.length === 0 ? <Text style={styles.line}>{t('food.copy.empty')}</Text> : null}
      {copy.isError ? <Notice kind="error" message={t(apiErrorKey(copy.error))} /> : null}
      <Button
        label={t('food.copy.save')}
        disabled={!entries || entries.length === 0 || fromDate === date}
        loading={copy.isPending}
        onPress={() =>
          copy.mutate({ date, fromDate, meal }, { onSuccess: () => router.dismissTo('/home') })
        }
      />
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    label: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
    entry: {
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    name: { fontSize: fontSize.body, color: colors.text },
    line: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
