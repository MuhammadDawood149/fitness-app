// Add food: search on top, below it the recent foods, favourites and the user's own foods
// (FR-1.7 to FR-1.10, FR-1.15, FR-1.20, FR-1.21). "+" logs a food at once and stays here.
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Food } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { defaultStart, toAmount } from '@/food/amount';
import type { StartAmount } from '@/food/amount';
import { BottomBar } from '@/food/BottomBar';
import { FoodRow } from '@/food/FoodRow';
import { LoadProblem } from '@/food/LoadProblem';
import { useMealParams } from '@/food/params';
import {
  useAddEntry,
  useFavourites,
  useFoodName,
  useFoodSearch,
  useMyFoods,
  useRecentFoods,
  useRememberFood,
} from '@/food/queries';
import { TitledScreen } from '@/food/TitledScreen';
import { apiErrorKey } from '@/lib/api-errors';
import { fontSize, spacing, touchSize, themed, useColors } from '@/theme';

const TABS = ['recent', 'favourites', 'mine'] as const;
type Tab = (typeof TABS)[number];
const EMPTY = {
  recent: 'food.add.noRecent',
  favourites: 'food.add.noFavourites',
  mine: 'food.add.noMine',
} as const;

type Item = { food: Food; start: StartAmount };
const withDefault = (food: Food): Item => ({ food, start: defaultStart(food) });

export default function AddFood() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const foodName = useFoodName();
  const { date, meal } = useMealParams();
  const [typed, setTyped] = useState('');
  const [tab, setTab] = useState<Tab>('recent');
  const [added, setAdded] = useState<string | null>(null);

  const searching = typed.trim().length >= 2;
  const search = useFoodSearch(typed);
  const recent = useRecentFoods(tab === 'recent');
  const favourites = useFavourites(tab === 'favourites');
  const mine = useMyFoods(tab === 'mine');
  const add = useAddEntry();
  const remember = useRememberFood();

  const query = searching ? search : { recent, favourites, mine }[tab];
  let items: Item[] | undefined;
  if (searching) items = search.foods?.map(withDefault);
  else if (tab === 'recent')
    items = recent.data?.recent.map(({ food, ...start }) => ({ food, start }));
  else items = (tab === 'favourites' ? favourites : mine).data?.foods.map(withDefault);
  // Only once the answer is for the text in the box (FR-1.10).
  const nothingFound = searching && search.upToDate && items?.length === 0;

  function open({ food, start }: Item) {
    remember(food);
    router.push({
      pathname: '/food',
      params: {
        date,
        meal,
        foodId: food.id,
        servingId: start.servingId ?? '',
        quantity: String(start.quantity ?? ''),
        grams: String(start.grams),
      },
    });
  }

  function addNow({ food, start }: Item) {
    add.mutate(
      { food, amount: toAmount(food, start), date, meal },
      { onSuccess: () => setAdded(foodName(food.id, food.name)) },
    );
  }

  return (
    <TitledScreen
      title={t('food.add.title', { meal: t(`meals.${meal}`) })}
      footer={
        added ? (
          <BottomBar
            message={t('food.add.added', { name: added })}
            action={t('food.add.done')}
            onAction={() => router.dismissTo('/home')}
          />
        ) : null
      }
    >
      <TextField
        label={t('food.add.search')}
        placeholder={t('food.add.searchPlaceholder')}
        value={typed}
        onChangeText={setTyped}
        autoCorrect={false}
        returnKeyType="search"
        maxLength={100}
      />

      {searching ? null : (
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((name) => (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityLabel={t(`food.add.${name}`)}
              accessibilityState={{ selected: tab === name }}
              onPress={() => setTab(name)}
              style={[styles.tab, tab === name && styles.tabSelected]}
            >
              <Text style={[styles.tabText, tab === name && styles.tabTextSelected]}>
                {t(`food.add.${name}`)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {add.isError ? <Notice kind="error" message={t(apiErrorKey(add.error))} /> : null}
      {query.isError && !items ? <LoadProblem query={query} /> : null}
      {!items && !query.isError ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('app.loading')} />
      ) : null}

      <View>
        {items?.map((item) => (
          <FoodRow
            key={item.food.id}
            food={item.food}
            start={item.start}
            onOpen={() => open(item)}
            onAdd={() => addNow(item)}
            adding={add.isPending && add.variables.food.id === item.food.id}
          />
        ))}
      </View>
      {nothingFound ? (
        <Text style={styles.empty}>{t('food.add.nothing', { text: typed.trim() })}</Text>
      ) : null}
      {!searching && items?.length === 0 ? <Text style={styles.empty}>{t(EMPTY[tab])}</Text> : null}

      <Button
        label={t('food.add.create')}
        variant={nothingFound ? 'primary' : 'secondary'}
        onPress={() =>
          router.push({
            pathname: '/custom-food',
            params: { date, meal, name: searching ? typed.trim() : '' },
          })
        }
      />
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    tabs: { flexDirection: 'row' },
    tab: {
      flex: 1,
      minHeight: touchSize,
      alignItems: 'center',
      justifyContent: 'center',
      borderBottomWidth: 2,
      borderBottomColor: colors.border,
    },
    tabSelected: { borderBottomColor: colors.primary },
    tabText: { fontSize: fontSize.small, fontWeight: '600', color: colors.textMuted },
    tabTextSelected: { color: colors.text },
    empty: { fontSize: fontSize.body, color: colors.textMuted, paddingVertical: spacing.sm },
  }),
);
