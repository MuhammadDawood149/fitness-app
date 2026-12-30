// Using the food diary without internet (NFR-1.4, NFR-1.5).
//
// Foods logged without internet go on a waiting list on the phone. They are shown in their day
// right away and sent later, oldest first. The phone made their ids, so sending one twice saves
// it once (P1-D-12).
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import {
  addDays,
  DEFAULT_WATER_GOAL,
  gramsOf,
  meals,
  nutrientsFor,
  sumNutrients,
} from '@easyfit/shared';
import type { DayResponse, Entry, Nutrients } from '@easyfit/shared';
import { useAuth } from '@/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';
import { localToday } from '@/lib/dates';
import { changeDay } from './change-day';
import { putEntries } from './day';
import { dayKey, SYSTEM, WAITING } from './keys';
import {
  DAYS_BACK,
  forgetSaved,
  putWaiting,
  readSaved,
  readWaiting,
  removeWaiting,
  save,
  savedName,
} from './phone-copy';
import type { SystemList, WaitingEntry } from './phone-copy';

/** How often the app tries again while there is no internet. */
export const RETRY_MS = 20 * 1000;

/** The list of system foods rarely changes, so one question a day is enough (P1-D-38). */
const CHECK_LIST_MS = 24 * 60 * 60 * 1000;
const RETRY_LIST_MS = 5 * 60 * 1000;

export const isOffline = (error: unknown) => error instanceof ApiError && error.code === 'NETWORK';

/** Answers that won't change by sending the same thing again. */
const REFUSALS = ['VALIDATION', 'DATE_TOO_FAR', 'FOOD_NOT_FOUND', 'EXERCISE_NOT_FOUND'];
export const isRefusal = (error: unknown) =>
  error instanceof ApiError && REFUSALS.includes(error.code);

/** The entry as the backend will save it. */
export function entryOfWaiting({ body, food }: WaitingEntry): Entry {
  const { amount } = body;
  const serving =
    'grams' in amount ? undefined : food.servings.find((s) => s.id === amount.servingId);
  const quantity = 'grams' in amount || !serving ? null : amount.quantity;
  let grams = 0;
  if ('grams' in amount) grams = amount.grams;
  else if (serving) grams = gramsOf(serving.grams, amount.quantity);
  return {
    id: body.id,
    date: body.date,
    meal: body.meal,
    foodId: food.id,
    foodName: food.name,
    servingId: serving?.id ?? null,
    servingName: serving?.name ?? null,
    quantity,
    per100g: food.per100g,
    ...nutrientsFor(food.per100g, grams),
    grams,
  };
}

export function emptyDay(date: string, target: Nutrients | null): DayResponse {
  const totals = sumNutrients([]);
  return {
    date,
    target,
    totals,
    meals: meals.map((meal) => ({ meal, totals, entries: [] })),
    checkedIn: false,
    water: { glasses: 0, goalGlasses: DEFAULT_WATER_GOAL },
  };
}

/** The waiting list; null while it is being read or if this phone can't keep one. */
export function useWaiting(): WaitingEntry[] | null {
  const userId = useAuth().session?.user.id;
  const { data } = useQuery({
    queryKey: WAITING,
    queryFn: () => readWaiting(userId ?? ''),
    enabled: userId !== undefined,
    staleTime: Infinity,
  });
  return data ?? null;
}

// Sending, changing and deleting waiting foods happen one at a time. Otherwise a food could be
// deleted on the phone in the same moment in which it is sent.
let line: Promise<unknown> = Promise.resolve();
export function oneAtATime<T>(job: () => Promise<T>): Promise<T> {
  const result = line.then(job);
  line = result.catch(() => undefined);
  return result;
}

const listed = (client: QueryClient) => client.getQueryData<WaitingEntry[] | null>(WAITING) ?? [];

export const findWaiting = (client: QueryClient, id: string) =>
  listed(client).find((item) => item.body.id === id);

export async function keepWaiting(client: QueryClient, userId: string, item: WaitingEntry) {
  await putWaiting(userId, item);
  const { id } = item.body;
  client.setQueryData<WaitingEntry[]>(
    WAITING,
    findWaiting(client, id)
      ? listed(client).map((other) => (other.body.id === id ? item : other))
      : [...listed(client), item],
  );
}

export async function dropWaiting(client: QueryClient, id: string) {
  await removeWaiting(id);
  client.setQueryData<WaitingEntry[]>(
    WAITING,
    listed(client).filter((item) => item.body.id !== id),
  );
}

/** Sends the waiting foods, oldest first. Stops at the first sign that there is no internet. */
export function sendWaiting(client: QueryClient, userId: string, stillHere = () => true) {
  return oneAtATime(async () => {
    for (const item of listed(client)) {
      if (item.refused) continue;
      if (!stillHere()) return;
      try {
        const { entry } = await api.addEntry(item.body);
        if (!stillHere()) return; // it is sent again next time, which does no harm
        await changeDay(client, entry.date, (day) => putEntries(day, [entry]));
        await dropWaiting(client, entry.id);
      } catch (error) {
        if (!isRefusal(error)) return;
        // Never dropped silently: Home tells the user.
        await keepWaiting(client, userId, { ...item, refused: true });
      }
    }
  });
}

/** While something is waiting: tries now, every so often, and when the app is opened again. */
export function useKeepSending(send: (stillHere: () => boolean) => unknown, waiting: boolean) {
  useEffect(() => {
    if (!waiting) return;
    let here = true;
    const trySending = () => void send(() => here);
    trySending();
    const timer = setInterval(trySending, RETRY_MS);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') trySending();
    });
    return () => {
      here = false;
      clearInterval(timer);
      listener.remove();
    };
  }, [waiting, send]);
}

/**
 * Keeps the phone's copy of the food diary up to date. Used once, in the root layout, for users
 * who finished onboarding. True once the saved copies were read.
 */
export function useOffline(ready: boolean): boolean {
  const { loading, session } = useAuth();
  const userId = session?.user.id;
  const client = useQueryClient();
  const active = ready ? userId : undefined;
  const waiting = useWaiting();
  const toSend = waiting?.some((item) => !item.refused) ?? false;
  const gotDays = useRef<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  // The food list for searching on the phone (NFR-1.1). It waits for the saved copy, so the whole
  // list isn't sent again each time the app starts.
  useQuery({
    queryKey: SYSTEM,
    queryFn: async (): Promise<SystemList> => {
      const known = client.getQueryData<SystemList>(SYSTEM);
      const { version, foods } = await api.systemFoods(known?.version);
      return { version, foods: foods ?? known?.foods ?? [], checkedAt: Date.now() };
    },
    enabled: active !== undefined && loadedFor === active,
    staleTime: CHECK_LIST_MS,
    refetchInterval: ({ state }) => (state.status === 'error' ? RETRY_LIST_MS : CHECK_LIST_MS),
  });

  useEffect(() => {
    if (!loading && !userId) void forgetSaved();
  }, [loading, userId]);

  // What was saved shows at once; the fresh answers replace it when they arrive.
  useEffect(() => {
    if (!active) return;
    let here = true;

    const loaded = readSaved(active, localToday()).then((saved) => {
      if (!here) return;
      for (const { queryKey, data } of saved) {
        // updatedAt 0 marks it as old, so it is never mistaken for a fresh answer. Lists that
        // rarely change know when they were checked, and count as fresh for a while.
        const { checkedAt = 0 } = data as { checkedAt?: number };
        if (client.getQueryData(queryKey) === undefined)
          client.setQueryData(queryKey, data, { updatedAt: checkedAt });
      }
      setLoadedFor(active);
    });

    /** Loads the days before today that aren't on the phone yet: usually only once. */
    async function getMissingDays(today: string) {
      await loaded;
      if ((await readWaiting(active ?? '')) === null) return; // nowhere to keep them
      for (let back = 1; back <= DAYS_BACK && here; back++) {
        const queryKey = dayKey(addDays(today, -back));
        if (client.getQueryData(queryKey) === undefined)
          await client.fetchQuery({ queryKey, queryFn: () => api.day(addDays(today, -back)) });
      }
    }

    const stop = client.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'success') return;
      const { queryKey, state } = event.query;
      if (state.dataUpdatedAt === 0) return; // it just came from the phone
      const today = localToday();
      const name = savedName(queryKey, today);
      if (name === null) return;
      void save(active, name, state.data);
      // An answer from the backend, so there is internet.
      if (event.action.manual) return;
      if (listed(client).length > 0) void sendWaiting(client, active, () => here);
      if (name === `day:${today}` && gotDays.current !== `${active} ${today}`) {
        gotDays.current = `${active} ${today}`;
        getMissingDays(today).catch(() => (gotDays.current = null));
      }
    });
    return () => {
      here = false;
      stop();
    };
  }, [active, client]);

  useKeepSending(
    useCallback(
      (stillHere) => (active ? sendWaiting(client, active, stillHere) : undefined),
      [active, client],
    ),
    active !== undefined && toSend,
  );

  return active !== undefined && loadedFor === active;
}
