// One food: choose the amount, see its calories and macros, and add it to the meal
// (FR-1.11 to FR-1.13), or make it a favourite (FR-1.21).
import { ActivityIndicator, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Food } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { useAmount } from '@/food/amount';
import type { StartAmount } from '@/food/amount';
import { AmountPicker } from '@/food/AmountPicker';
import { LoadProblem } from '@/food/LoadProblem';
import { useMealParams } from '@/food/params';
import { useAddEntry, useFavourites, useFood, useFoodName, useSetFavourite } from '@/food/queries';
import { TitledScreen } from '@/food/TitledScreen';
import { apiErrorKey } from '@/lib/api-errors';
import { useWatchedFood } from '@/suggestions/queries';
import { fontSize, themed, useColors } from '@/theme';

export default function FoodDetail() {
  const colors = useColors();
  const { t } = useTranslation();
  const foodName = useFoodName();
  const { foodId } = useLocalSearchParams<{ foodId: string }>();
  const food = useFood(foodId);

  return (
    <TitledScreen title={food.data ? foodName(food.data.id, food.data.name) : ''}>
      {food.isError && !food.data ? <LoadProblem query={food} /> : null}
      {food.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('app.loading')} />
      ) : null}
      {/* A new key starts the form again after the food's servings were edited. */}
      {food.data ? <AddForm key={JSON.stringify(food.data.servings)} food={food.data} /> : null}
    </TitledScreen>
  );
}

/** The amount passed in the address: the one from last time, for a recent food. */
function useStart(): StartAmount | null {
  const { servingId, quantity, grams } = useLocalSearchParams<{
    servingId?: string;
    quantity?: string;
    grams?: string;
  }>();
  if (!grams) return null;
  return {
    servingId: servingId || null,
    quantity: quantity ? Number(quantity) : null,
    grams: Number(grams),
  };
}

function AddForm({ food }: { food: Food }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { date, meal } = useMealParams();
  const picked = useAmount(food.servings, useStart());
  const add = useAddEntry();
  const favourites = useFavourites();
  const watched = useWatchedFood(food.id);
  const setFavourite = useSetFavourite();
  const isFavourite = favourites.data?.foods.some((other) => other.id === food.id) ?? false;
  const error = add.error ?? setFavourite.error;

  return (
    <>
      {food.isEstimate ? (
        <Text style={styles.note}>
          <Text style={styles.tag}>{t('food.estimated')}</Text>
          {'\n'}
          {t('food.estimatedNote')}
        </Text>
      ) : null}
      {watched ? (
        <Notice
          kind="success"
          message={t('food.watchedNote', { symptom: t(`progress.symptoms.${watched.symptom}`) })}
        />
      ) : null}
      <AmountPicker servings={food.servings} per100g={food.per100g} picked={picked} />
      {error ? <Notice kind="error" message={t(apiErrorKey(error))} /> : null}
      <Button
        label={t('food.detail.save', { meal: t(`meals.${meal}`) })}
        disabled={picked.amount === null}
        loading={add.isPending}
        onPress={() => {
          if (picked.amount === null) return;
          add.mutate(
            { food, amount: picked.amount, date, meal },
            { onSuccess: () => router.dismissTo('/home') },
          );
        }}
      />
      <Button
        label={t(isFavourite ? 'food.detail.unfavourite' : 'food.detail.favourite')}
        variant="secondary"
        disabled={!favourites.data}
        loading={setFavourite.isPending}
        onPress={() => setFavourite.mutate({ food, on: !isFavourite })}
      />
      {food.isCustom ? (
        <Button
          label={t('food.detail.edit')}
          variant="link"
          onPress={() => router.push({ pathname: '/custom-food', params: { foodId: food.id } })}
        />
      ) : null}
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    note: { fontSize: fontSize.small, color: colors.textMuted },
    tag: { fontSize: fontSize.small, fontWeight: '700', color: colors.text },
  }),
);
