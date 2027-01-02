// Food data from the backend, and the changes to it. Lists are kept for a few minutes and updated
// on the phone after a change, to stay inside the free plan's number of calls (P1-D-17).
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { uuid } from 'expo';
import type {
  CustomFoodRequest,
  Entry,
  EntryPatchRequest,
  Food,
  FoodsResponse,
  Meal,
  RecentFoodsResponse,
  Amount,
} from '@easyfit/shared';
import { useAuth } from '@/auth/AuthProvider';
import { language } from '@/i18n/language';
import { api } from '@/lib/api';
import { localToday, useToday } from '@/lib/dates';
import { useMe } from '@/lib/queries';
import { changeDay } from './change-day';
import { putEntries, removeEntry } from './day';
import { dayKey, FAVOURITES, foodKey, MINE, RECENT, SEARCH, SYSTEM, WAITING } from './keys';
import {
  dropWaiting,
  emptyDay,
  entryOfWaiting,
  findWaiting,
  isOffline,
  keepWaiting,
  oneAtATime,
  RETRY_MS,
  sendWaiting,
  useWaiting,
} from './offline';
import type { SystemList, WaitingEntry } from './phone-copy';
import { makeIndex, searchIndex } from './search';

const MINUTE = 60 * 1000;

const useUserId = () => useAuth().session?.user.id ?? '';

/**
 * One day, with the foods that are still waiting to be sent. `offline` means it comes from the
 * phone because the backend can't be reached (NFR-1.4).
 */
export function useDay(date: string) {
  const query = useQuery({
    queryKey: dayKey(date),
    queryFn: () => api.day(date),
    staleTime: MINUTE,
    // Without internet, look again now and then.
    refetchInterval: ({ state }) =>
      isOffline(state.error) || (state.data && state.dataUpdatedAt === 0) ? RETRY_MS : false,
  });
  const waiting = useWaiting();
  const target = useMe().data?.target ?? null;
  const today = useToday();

  // Stays the same during a new try, so the screen doesn't change back and forth.
  const [offline, setOffline] = useState(false);
  const failed = isOffline(query.error) || (query.data !== undefined && query.dataUpdatedAt === 0);
  if (!query.isFetching && failed !== offline) setOffline(failed);
  const saved = query.data;
  const data = useMemo(() => {
    // A new day without internet: nothing can have been logged elsewhere, so it starts empty.
    const day = saved ?? (offline && waiting && date >= today ? emptyDay(date, target) : undefined);
    const ofDay = (waiting ?? []).filter((item) => item.body.date === date && !item.refused);
    return day && ofDay.length > 0 ? putEntries(day, ofDay.map(entryOfWaiting)) : day;
  }, [saved, offline, waiting, date, today, target]);

  const { error, isError, isFetching, refetch } = query;
  const isPending = data === undefined && query.isPending;
  return { data, offline, error, isError, isPending, isFetching, refetch };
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

/**
 * Searches as the user types, from 2 characters (FR-1.7). The phone has the food list, so results
 * are there at once and without internet (NFR-1.1, P1-D-38). Until it has the list, for example
 * right after installing, the backend searches. `upToDate`: the results are for the typed text.
 */
export function useFoodSearch(typed: string) {
  const wanted = typed.trim();
  const searching = wanted.length >= 2;

  const { data: list } = useQuery<SystemList>({ queryKey: SYSTEM, queryFn: skipToken });
  const mine = useMyFoods(searching);
  const index = useMemo(
    () => (list ? makeIndex(mine.data?.foods ?? [], list.foods) : null),
    [list, mine.data],
  );
  const found = useMemo(
    () => (index && searching ? searchIndex(index, wanted) : undefined),
    [index, searching, wanted],
  );

  const text = useSettled(wanted);
  const query = useQuery({
    queryKey: [...SEARCH, text.toLowerCase()],
    queryFn: () => api.searchFoods(text),
    enabled: !index && searching && text.length >= 2,
    staleTime: 10 * MINUTE,
    placeholderData: keepPreviousData, // no flicker between letters
  });

  const { error, isError, isFetching, refetch } = query;
  if (found) {
    const upToDate = !mine.isLoading; // the user's own foods are in it
    return { foods: found, upToDate, error: null, isError: false, isFetching, refetch };
  }
  const upToDate = text === wanted && !query.isPlaceholderData;
  return { foods: query.data?.foods, upToDate, error, isError, isFetching, refetch };
}

const urduNames = (list: SystemList) =>
  new Map(
    language === 'ur'
      ? list.foods.flatMap(({ id, nameUr }) => (nameUr ? [[id, nameUr] as const] : []))
      : [],
  );

/**
 * A food's name in the app's language (FR-7.11). What was eaten is saved with its English name;
 * the food list on the phone knows the Urdu one. The user's own foods have only one name.
 */
export function useFoodName() {
  const { data } = useQuery<SystemList, Error, Map<string, string>>({
    queryKey: SYSTEM,
    queryFn: skipToken,
    select: urduNames,
  });
  return (id: string | null, name: string) => (id && data?.get(id)) || name;
}

/** This food from a list that is already on the phone. */
function knownFood(client: QueryClient, id: string): Food | undefined {
  const recent = client.getQueryData<RecentFoodsResponse>(RECENT)?.recent ?? [];
  const waiting = client.getQueryData<WaitingEntry[] | null>(WAITING) ?? [];
  const lists = [FAVOURITES, MINE].flatMap(
    (key) => client.getQueryData<FoodsResponse>(key)?.foods ?? [],
  );
  const system = client.getQueryData<SystemList>(SYSTEM)?.foods ?? [];
  return [...recent, ...waiting]
    .map((item) => item.food)
    .concat(lists, system)
    .find((food) => food.id === id);
}

export function useFood(id: string | null) {
  const client = useQueryClient();
  return useQuery({
    queryKey: foodKey(id ?? ''),
    queryFn: async () => (await api.food(id ?? '')).food,
    enabled: id !== null,
    staleTime: 5 * MINUTE,
    initialData: () => (id === null ? undefined : knownFood(client, id)),
    initialDataUpdatedAt: 0, // shown at once, and still loaded fresh
  });
}

/** Hands a food from a list to its detail screen, so that opens without waiting. */
export function useRememberFood() {
  const client = useQueryClient();
  return (food: Food) => client.setQueryData(foodKey(food.id), food);
}

export type NewEntry = { food: Food; amount: Amount; date: string; meal: Meal };

/**
 * Logs a food (FR-1.11). Without internet it goes on the waiting list (NFR-1.5). If this phone has
 * none and the user taps again, the same id is sent, so the food is saved once (P1-D-12).
 */
export function useAddEntry() {
  const client = useQueryClient();
  const userId = useUserId();
  const unsure = useRef(new Map<string, string>());
  return useMutation({
    mutationFn: async ({ food, amount, date, meal }: NewEntry) => {
      const attempt = JSON.stringify([food.id, amount, date, meal]);
      const id = unsure.current.get(attempt) ?? uuid.v4();
      unsure.current.set(attempt, id);
      const body = { id, date, meal, foodId: food.id, amount };
      try {
        const { entry } = await api.addEntry(body);
        await changeDay(client, entry.date, (day) => putEntries(day, [entry]));
      } catch (error) {
        if (!isOffline(error) || !client.getQueryData(WAITING)) throw error;
        await keepWaiting(client, userId, {
          body: { ...body, today: localToday() },
          food,
          refused: false,
        });
      }
      unsure.current.delete(attempt);
    },
  });
}

export function useUpdateEntry() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: EntryPatchRequest }) =>
      oneAtATime(async () => {
        const item = findWaiting(client, id);
        if (item) {
          return keepWaiting(client, userId, { ...item, body: { ...item.body, ...change } });
        }
        const { entry } = await api.updateEntry(id, change);
        await changeDay(client, entry.date, (day) => putEntries(day, [entry]));
      }),
  });
}

/** Deleted before they were sent, so Undo must find them on the phone. */
const undoKey = (id: string) => ['deleted', id];

export function useDeleteEntry() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (entry: Entry) =>
      oneAtATime(async () => {
        const item = findWaiting(client, entry.id);
        if (item) {
          client.setQueryData(undoKey(entry.id), item);
          return dropWaiting(client, entry.id);
        }
        await api.deleteEntry(entry.id);
        await changeDay(client, entry.date, (day) => removeEntry(day, entry.id));
      }),
  });
}

/** Undo of a delete (FR-1.28). */
export function useRestoreEntry() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async (id: string) => {
      const item = client.getQueryData<WaitingEntry>(undoKey(id));
      if (item) return keepWaiting(client, userId, item);
      const { entry } = await api.restoreEntry(id);
      await changeDay(client, entry.date, (day) => putEntries(day, [entry]));
    },
  });
}

/** Removes a food the backend refused from the waiting list. */
export function useDismissRefused() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => oneAtATime(() => dropWaiting(client, id)),
  });
}

export function useCopyMeal() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async ({
      date,
      fromDate,
      meal,
    }: {
      date: string;
      fromDate: string;
      meal: Meal;
    }) => {
      // The backend copies what it has, so it needs the waiting foods first.
      await sendWaiting(client, userId);
      const { entries } = await api.copyMeal(date, { fromDate, meal });
      await changeDay(client, date, (day) => putEntries(day, entries));
    },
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

/** After a change to the user's own foods. The list of system foods stays as it is. */
function refreshLists(client: QueryClient) {
  return Promise.all(
    [RECENT, FAVOURITES, MINE, SEARCH].map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}

/** Creates a custom food, or changes the one with this id (FR-1.16, FR-1.18). */
export function useSaveFood(id: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (food: CustomFoodRequest) =>
      id === null ? api.createFood(food) : api.updateFood(id, food),
    onSuccess: async ({ food }) => {
      client.setQueryData(foodKey(food.id), food);
      await refreshLists(client);
    },
  });
}

export function useDeleteFood() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteFood(id),
    onSuccess: async (_done, id) => {
      client.removeQueries({ queryKey: foodKey(id) });
      await refreshLists(client);
    },
  });
}
