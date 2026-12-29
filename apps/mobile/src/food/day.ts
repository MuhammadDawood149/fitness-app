// Changing a day that is already on the phone, so the screen is right at once and the backend
// isn't asked for the whole day again (P1-D-17). Totals are added up like the backend does it.
import { sumNutrients } from '@easyfit/shared';
import type { DayResponse, Entry } from '@easyfit/shared';

function withEntries(day: DayResponse, entries: Entry[]): DayResponse {
  return {
    ...day,
    totals: sumNutrients(entries),
    meals: day.meals.map(({ meal }) => {
      const ofMeal = entries.filter((entry) => entry.meal === meal);
      return { meal, totals: sumNutrients(ofMeal), entries: ofMeal };
    }),
  };
}

export function entriesOf(day: DayResponse): Entry[] {
  return day.meals.flatMap((meal) => meal.entries);
}

/** Adds the entries, or replaces those that are already there. */
export function putEntries(day: DayResponse, changed: Entry[]): DayResponse {
  const byId = new Map(changed.map((entry) => [entry.id, entry]));
  const kept = entriesOf(day).map((entry) => byId.get(entry.id) ?? entry);
  const keptIds = new Set(kept.map((entry) => entry.id));
  return withEntries(day, [...kept, ...changed.filter((entry) => !keptIds.has(entry.id))]);
}

export function removeEntry(day: DayResponse, id: string): DayResponse {
  return withEntries(
    day,
    entriesOf(day).filter((entry) => entry.id !== id),
  );
}
