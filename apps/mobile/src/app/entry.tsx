// Edit an entry: its amount or its meal (FR-1.27), or delete it; Home then offers Undo (FR-1.28).
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { meals } from '@easyfit/shared';
import type { Entry, EntryPatchRequest, Meal, Serving } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { Notice } from '@/components/Notice';
import { useAmount } from '@/food/amount';
import { AmountPicker } from '@/food/AmountPicker';
import { entriesOf } from '@/food/day';
import { LoadProblem } from '@/food/LoadProblem';
import { useMealParams } from '@/food/params';
import { useDay, useDeleteEntry, useFood, useFoodName, useUpdateEntry } from '@/food/queries';
import { goBack, TitledScreen } from '@/food/TitledScreen';
import { apiErrorKey } from '@/lib/api-errors';
import { useColors } from '@/theme';

export default function EditEntry() {
  const colors = useColors();
  const { t } = useTranslation();
  const foodName = useFoodName();
  const { date } = useMealParams();
  const { entryId } = useLocalSearchParams<{ entryId: string }>();
  const day = useDay(date);
  // Kept from when the screen opened, so it doesn't disappear while a delete is finishing.
  const found = day.data ? entriesOf(day.data).find((entry) => entry.id === entryId) : undefined;
  const [opened, setOpened] = useState<Entry | undefined>(found);
  if (!opened && found) setOpened(found);
  const food = useFood(opened?.foodId ?? null);
  // The servings come from the food. If it was deleted or can't be loaded, grams still work.
  const ready = opened && (opened.foodId === null || !food.isPending);

  return (
    <TitledScreen title={opened ? foodName(opened.foodId, opened.foodName) : t('food.entry.title')}>
      {day.isError && !opened ? <LoadProblem query={day} /> : null}
      {day.data && !opened ? <Notice kind="error" message={t('food.entry.missing')} /> : null}
      {ready ? <EditForm entry={opened} servings={food.data?.servings ?? []} /> : null}
      {day.isPending || (opened && !ready) ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('app.loading')} />
      ) : null}
    </TitledScreen>
  );
}

function EditForm({ entry, servings }: { entry: Entry; servings: Serving[] }) {
  const { t } = useTranslation();
  const foodName = useFoodName();
  const [meal, setMeal] = useState<Meal>(entry.meal);
  const picked = useAmount(servings, entry);
  // What the form started with: an amount that wasn't touched isn't sent.
  const [firstAmount] = useState(JSON.stringify(picked.amount));
  const update = useUpdateEntry();
  const remove = useDeleteEntry();
  const error = update.error ?? remove.error;

  function save() {
    if (picked.amount === null) return;
    const change: EntryPatchRequest = {};
    if (meal !== entry.meal) change.meal = meal;
    if (JSON.stringify(picked.amount) !== firstAmount) change.amount = picked.amount;
    if (Object.keys(change).length === 0) goBack();
    else update.mutate({ id: entry.id, change }, { onSuccess: goBack });
  }

  return (
    <>
      <AmountPicker servings={servings} per100g={entry.per100g} picked={picked} />
      <ChoiceGroup<Meal>
        title={t('food.entry.meal')}
        value={meal}
        onChange={setMeal}
        choices={meals.map((value) => ({ value, label: t(`meals.${value}`) }))}
      />
      {error ? <Notice kind="error" message={t(apiErrorKey(error))} /> : null}
      <Button
        label={t('food.entry.save')}
        onPress={save}
        disabled={picked.amount === null || remove.isPending}
        loading={update.isPending}
      />
      <Button
        label={t('food.entry.delete')}
        variant="secondary"
        disabled={update.isPending}
        loading={remove.isPending}
        onPress={() =>
          remove.mutate(entry, {
            onSuccess: () =>
              router.dismissTo({
                pathname: '/home',
                params: {
                  removedId: entry.id,
                  removedName: foodName(entry.foodId, entry.foodName),
                },
              }),
          })
        }
      />
    </>
  );
}
