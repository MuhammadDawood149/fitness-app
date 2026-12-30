// Create a food, or change or delete one of your own (FR-1.16 to FR-1.18).
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { kcalFromMacros, kcalLooksWrong } from '@easyfit/shared';
import type { Food } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { NUMBERS, readNumbers, readServing, toRequest } from '@/food/custom';
import type { Basis, NumberTexts, ServingText } from '@/food/custom';
import { LoadProblem } from '@/food/LoadProblem';
import { useMealParams } from '@/food/params';
import { useDeleteFood, useFood, useSaveFood } from '@/food/queries';
import { goBack, TitledScreen } from '@/food/TitledScreen';
import { apiErrorKey } from '@/lib/api-errors';
import { formatNumber } from '@/lib/format';
import { numberText, parseDecimal } from '@/lib/numbers';
import { fontSize, radius, spacing, themed, useColors } from '@/theme';

const LABELS = {
  kcal: 'food.custom.kcal',
  proteinG: 'food.custom.protein',
  carbsG: 'food.custom.carbs',
  fatG: 'food.custom.fat',
} as const;
const MAX_SERVINGS = 20;

export default function CustomFood() {
  const colors = useColors();
  const { t } = useTranslation();
  const { foodId, name } = useLocalSearchParams<{ foodId?: string; name?: string }>();
  const food = useFood(foodId ?? null);

  return (
    <TitledScreen title={t(foodId ? 'food.custom.editTitle' : 'food.custom.title')}>
      {foodId && food.isError && !food.data ? <LoadProblem query={food} /> : null}
      {foodId && food.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('app.loading')} />
      ) : null}
      {!foodId || food.data ? <FoodForm food={food.data ?? null} startName={name ?? ''} /> : null}
    </TitledScreen>
  );
}

function FoodForm({ food, startName }: { food: Food | null; startName: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { date, meal } = useMealParams();
  const [name, setName] = useState(food?.name ?? startName);
  const [servings, setServings] = useState<ServingText[]>(
    food?.servings.map(({ id, name, grams }) => ({ id, name, grams: String(grams) })) ?? [
      { name: '', grams: '' },
    ],
  );
  const [basis, setBasis] = useState<Basis>('per100g');
  const [texts, setTexts] = useState<NumberTexts>({
    kcal: numberText(food?.per100g.kcal),
    proteinG: numberText(food?.per100g.proteinG),
    carbsG: numberText(food?.per100g.carbsG),
    fatG: numberText(food?.per100g.fatG),
  });
  /** After the first "Save", fields that are not right yet show what is missing. */
  const [checked, setChecked] = useState(false);
  const [tooHigh, setTooHigh] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const save = useSaveFood(food?.id ?? null);
  const remove = useDeleteFood();
  const error = save.error ?? remove.error;

  const numbers = readNumbers(texts);

  function changeServing(index: number, change: Partial<ServingText>) {
    setServings(servings.map((serving, i) => (i === index ? { ...serving, ...change } : serving)));
  }

  function submit() {
    setChecked(true);
    setTooHigh(false);
    const read = servings.flatMap((serving) => readServing(serving) ?? []);
    if (name.trim() === '' || read.length !== servings.length || !numbers) return;
    const request = toRequest(name, read, numbers, basis);
    if (!request) {
      setTooHigh(true);
      return;
    }
    save.mutate(request, {
      onSuccess: ({ food: saved }) => {
        // A new food goes on to its own screen, where it is logged like any other (SRS section 7).
        if (food) goBack();
        else router.replace({ pathname: '/food', params: { date, meal, foodId: saved.id } });
      },
    });
  }

  return (
    <>
      <TextField
        label={t('food.custom.name')}
        value={name}
        onChangeText={setName}
        error={checked && name.trim() === '' ? t('food.custom.nameError') : undefined}
        maxLength={100}
      />

      <View style={styles.group}>
        <Text style={styles.heading}>{t('food.custom.servings')}</Text>
        <Text style={styles.hint}>{t('food.custom.servingsHint')}</Text>
        {servings.map((serving, i) => (
          <View key={i} style={styles.serving}>
            <View style={styles.row}>
              <View style={styles.wide}>
                <TextField
                  label={t('food.custom.servingName', { number: i + 1 })}
                  placeholder={t('food.custom.servingNamePlaceholder')}
                  value={serving.name}
                  onChangeText={(text) => changeServing(i, { name: text })}
                  maxLength={60}
                />
              </View>
              <View style={styles.narrow}>
                <TextField
                  label={t('food.custom.servingGrams')}
                  value={serving.grams}
                  onChangeText={(text) => changeServing(i, { grams: text })}
                  keyboardType="decimal-pad"
                  maxLength={7}
                />
              </View>
            </View>
            {checked && !readServing(serving) ? (
              <Text style={styles.error}>{t('food.custom.servingError')}</Text>
            ) : null}
            {servings.length > 1 ? (
              <Button
                label={t('food.custom.removeServing', { number: i + 1 })}
                variant="link"
                onPress={() => setServings(servings.filter((_, other) => other !== i))}
              />
            ) : null}
          </View>
        ))}
        {servings.length < MAX_SERVINGS ? (
          <Button
            label={t('food.custom.addServing')}
            variant="link"
            onPress={() => setServings([...servings, { name: '', grams: '' }])}
          />
        ) : null}
      </View>

      <ChoiceGroup<Basis>
        title={t('food.custom.basis')}
        value={basis}
        onChange={setBasis}
        row
        choices={[
          { value: 'per100g', label: t('food.custom.per100g') },
          { value: 'perServing', label: t('food.custom.perServing') },
        ]}
      />
      {NUMBERS.map((field) => (
        <TextField
          key={field}
          label={t(LABELS[field])}
          value={texts[field]}
          onChangeText={(text) => setTexts({ ...texts, [field]: text })}
          error={
            checked && parseDecimal(texts[field]) === null
              ? t('food.custom.numberError')
              : undefined
          }
          keyboardType="decimal-pad"
          maxLength={7}
        />
      ))}

      {/* A remark, not a refusal: the food can be saved like this (FR-1.17). */}
      {numbers && kcalLooksWrong(numbers) ? (
        <View style={styles.box} accessibilityLiveRegion="polite">
          <Text style={styles.boxText}>
            {t('food.custom.check', { kcal: formatNumber(Math.round(kcalFromMacros(numbers))) })}
          </Text>
        </View>
      ) : null}
      {tooHigh ? <Notice kind="error" message={t('food.custom.tooHigh')} /> : null}
      {error ? <Notice kind="error" message={t(apiErrorKey(error))} /> : null}
      <Button
        label={t('food.custom.save')}
        onPress={submit}
        loading={save.isPending}
        disabled={remove.isPending}
      />

      {food && !askDelete ? (
        <Button
          label={t('food.custom.delete')}
          variant="link"
          onPress={() => setAskDelete(true)}
          disabled={save.isPending}
        />
      ) : null}
      {food && askDelete ? (
        <View style={styles.box} accessibilityRole="alert">
          <Text style={styles.boxText}>{t('food.custom.deleteQuestion')}</Text>
          <Button
            label={t('food.custom.deleteYes')}
            variant="danger"
            loading={remove.isPending}
            onPress={() =>
              // Two screens back: the food's own screen has nothing to show any more.
              remove.mutate(food.id, { onSuccess: () => router.dismissTo('/home') })
            }
          />
          <Button
            label={t('food.custom.cancel')}
            variant="secondary"
            onPress={() => setAskDelete(false)}
            disabled={remove.isPending}
          />
        </View>
      ) : null}
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    group: { gap: spacing.sm },
    heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    hint: { fontSize: fontSize.small, color: colors.textMuted },
    serving: { gap: spacing.xs },
    row: { flexDirection: 'row', gap: spacing.sm },
    wide: { flex: 2 },
    narrow: { flex: 1 },
    error: { fontSize: fontSize.small, color: colors.danger },
    box: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    boxText: { fontSize: fontSize.body, color: colors.text },
  }),
);
