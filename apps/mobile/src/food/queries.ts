// Food data from the backend, and the changes to it. Lists are kept for a few minutes and updated
// on the phone after a change, to stay inside the free plan's number of calls (P1-D-17).
import { useEffect, useRef, useState } from 'react';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { uuid } from 'expo';
import type {
  CustomFoodRequest,
  DayResponse,
  Entry,
  EntryPatchRequest,
  Food,
  FoodsResponse,
  Meal,
  Amount,
} from '@easyfit/shared';
import { api } from '@/lib/api';
import { putEntries, removeEntry } from './day';

const MINUTE = 60 * 1000;

// The cache is emptied on sign-out (root layout), so these keys need no user id.
const dayKey = (date: string) => ['day', date];
const foodKey = (id: string) => ['food', id];
const RECENT = ['foods', 'recent'];
const FAVOURITES = ['foods', 'favourites'];
const MINE = ['foods', 'mine'];
const SEARCH = ['foods', 'search'];

export function useDay(date: string) {
  return useQuery({
    queryKey: dayKey(date),
    queryFn: () => api.day(date),
    staleTime: MINUTE,
  });
}

export function useRecentFoods(enabled = true) {
  return useQuery({ queryKey: RECENT, queryFn: api.recentFoods, staleTime: 5 * MINUTE, enabled });
}

export function useFavourites(enabled = true) {
  return useQuery({
    queryKey: FAVOURITES,
    queryFn: api.favourites,
    staleTime: 5 * MINUTE,
    enabled,
  });
}

export function useMyFoods(enabled = true) {
  return useQuery({ queryKey: MINE, queryFn: api.myFoods, staleTime: 5 * MINUTE, enabled });
}

/** The text, but only after the user stopped typing for a moment. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 300);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

/** Searches as the user types, from 2 characters (FR-1.7). `text` is what the results are for. */
export function useFoodSearch(typed: string) {
  const wanted = typed.trim();
  const text = useSettled(wanted);
  const query = useQuery({
    queryKey: [...SEARCH, text.toLowerCase()],
    queryFn: () => api.searchFoods(text),
    enabled: text.length >= 2 && wanted.length >= 2,
    staleTime: 10 * MINUTE,
    placeholderData: keepPreviousData, // no flicker between letters
  });
  return { ...query, text, upToDate: text === wanted && !query.isPlaceholderData };
}

export function useFood(id: string | null) {
  return useQuery({
    queryKey: foodKey(id ?? ''),
    queryFn: async () => (await api.food(id ?? '')).food,
    enabled: id !== null,
    staleTime: 5 * MINUTE,
  });
}

/** Hands a food from a list to its detail screen, so that opens without waiting. */
export function useRememberFood() {
  const client = useQueryClient();
  return (food: Food) => client.setQueryData(foodKey(food.id), food);
}

/** Changes a day on the phone; if that day was never loaded, it is loaded when needed. */
function useChangeDay() {
  const client = useQueryClient();
  return async (date: string, change: (day: DayResponse) => DayResponse) => {
    const key: QueryKey = dayKey(date);
    // An answer that was asked for before the change must not overwrite it.
    await client.cancelQueries({ queryKey: key });
    if (client.getQueryData(key)) {
      client.setQueryData<DayResponse>(key, (day) => (day ? change(day) : day));
    } else {
      await client.invalidateQueries({ queryKey: key });
    }
    // The list on the screen shouldn't jump; it is fresh the next time it opens.
    void client.invalidateQueries({ queryKey: RECENT, refetchType: 'none' });
  };
}

export type NewEntry = { food: Food; amount: Amount; date: string; meal: Meal };

/**
 * Logs a food (FR-1.11). If the answer got lost and the user taps again, the same id is sent, so
 * the food is saved once (P1-D-12).
 */
export function useAddEntry() {
  const changeDay = useChangeDay();
  const unsure = useRef(new Map<string, string>());
  return useMutation({
    mutationFn: async ({ food, amount, date, meal }: NewEntry) => {
      const attempt = JSON.stringify([food.id, amount, date, meal]);
      const id = unsure.current.get(attempt) ?? uuid.v4();
      unsure.current.set(attempt, id);
      const { entry } = await api.addEntry({ id, date, meal, foodId: food.id, amount });
      unsure.current.delete(attempt);
      return entry;
    },
    onSuccess: (entry) => changeDay(entry.date, (day) => putEntries(day, [entry])),
  });
}

export function useUpdateEntry() {
  const changeDay = useChangeDay();
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: EntryPatchRequest }) =>
      api.updateEntry(id, change),
    onSuccess: ({ entry }) => changeDay(entry.date, (day) => putEntries(day, [entry])),
  });
}

export function useDeleteEntry() {
  const changeDay = useChangeDay();
  return useMutation({
    mutationFn: (entry: Entry) => api.deleteEntry(entry.id),
    onSuccess: (_done, entry) => changeDay(entry.date, (day) => removeEntry(day, entry.id)),
  });
}

/** Undo of a delete (FR-1.28). */
export function useRestoreEntry() {
  const changeDay = useChangeDay();
  return useMutation({
    mutationFn: (id: string) => api.restoreEntry(id),
    onSuccess: ({ entry }) => changeDay(entry.date, (day) => putEntries(day, [entry])),
  });
}

export function useCopyMeal() {
  const changeDay = useChangeDay();
  return useMutation({
    mutationFn: ({ date, fromDate, meal }: { date: string; fromDate: string; meal: Meal }) =>
      api.copyMeal(date, { fromDate, meal }),
    onSuccess: ({ entries }, { date }) => changeDay(date, (day) => putEntries(day, entries)),
  });
}

export function useSetFavourite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ food, on }: { food: Food; on: boolean }) => api.setFavourite(food.id, on),
    onSuccess: (_done, { food, on }) =>
      client.setQueryData<FoodsResponse>(FAVOURITES, (list) => {
        if (!list) return list;
        const others = list.foods.filter((other) => other.id !== food.id);
        return { foods: on ? [food, ...others] : others };
      }),
  });
}

/** Creates a custom food, or changes the one with this id (FR-1.16, FR-1.18). */
export function useSaveFood(id: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (food: CustomFoodRequest) =>
      id === null ? api.createFood(food) : api.updateFood(id, food),
    onSuccess: async ({ food }) => {
      client.setQueryData(foodKey(food.id), food);
      await client.invalidateQueries({ queryKey: ['foods'] });
    },
  });
}

export function useDeleteFood() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteFood(id),
    onSuccess: async (_done, id) => {
      client.removeQueries({ queryKey: foodKey(id) });
      await client.invalidateQueries({ queryKey: ['foods'] });
    },
  });
}
