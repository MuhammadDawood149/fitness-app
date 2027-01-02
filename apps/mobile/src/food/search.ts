// Searching foods on the phone (NFR-1.1, P1-D-38). It follows the same rules as search_foods in
// the database, so both give the same results: a food matches when its name or another name
// contains the text, or is spelled almost like it ("bryani" finds "biryani", FR-1.8). Different
// ways to write a Roman Urdu word count as the same (FR-7.10).
import { foldSpelling } from '@easyfit/shared';
import type { Food, SystemFood } from '@easyfit/shared';

/** How alike a misspelled word must be, and how many foods are shown; as in the database. */
const MIN_SIMILARITY = 0.4;
const LIMIT = 20;

type Item = {
  food: Food;
  /** The name and the other names, in the simple spelling. */
  all: string[];
  /** The name in English and in Urdu script. */
  first: string[];
  names: string;
  trigrams: string[];
  /** The same as they are really written: a typing mistake may be closer to that. */
  written: string[];
};

/**
 * All pieces of 3 letters, word by word, with 2 spaces before and 1 after each word:
 * "daal" -> "  d", " da", "daa", "aal", "al ".
 */
function trigramsOf(text: string): string[] {
  return (text.match(/[\p{L}\p{N}]+/gu) ?? []).flatMap((word) => {
    const padded = `  ${word} `;
    return Array.from({ length: padded.length - 2 }, (_, i) => padded.slice(i, i + 3));
  });
}

/**
 * How well the text fits the best part of the names, from 0 to 1 (word_similarity of Postgres):
 * the pieces both have, divided by all pieces of either.
 */
function similarity(wanted: Set<string>, trigrams: string[]): number {
  let best = 0;
  for (let start = 0; start < trigrams.length; start++) {
    // The best part always starts and ends with a piece that fits.
    if (!wanted.has(trigrams[start] ?? '')) continue;
    const part = new Set<string>();
    let shared = 0;
    for (let end = start; end < trigrams.length; end++) {
      const piece = trigrams[end] ?? '';
      if (part.has(piece)) continue;
      part.add(piece);
      if (!wanted.has(piece)) {
        // Too many pieces that don't fit: a longer part can't be better any more.
        if (wanted.size / (part.size + wanted.size - shared) < best) break;
        continue;
      }
      shared++;
      best = Math.max(best, shared / (wanted.size + part.size - shared));
    }
  }
  return best;
}

/** Prepares the foods once, so each search is fast. */
export function makeIndex(own: Food[], system: SystemFood[]): Item[] {
  const item = (food: Food, aliases: string[]): Item => {
    const urdu = food.nameUr ? [food.nameUr] : [];
    const all = [food.name, ...aliases, ...urdu].map(foldSpelling);
    const names = all.join(' ');
    const written = trigramsOf([food.name, ...aliases].join(' ').toLowerCase());
    const first = [food.name, ...urdu].map(foldSpelling);
    return { food, all, first, names, trigrams: trigramsOf(names), written };
  };
  return [
    ...own.map((food) => item(food, [])),
    ...system.map(({ aliases, ...food }) => item(food, aliases)),
  ];
}

export function searchIndex(index: Item[], text: string): Food[] {
  const term = foldSpelling(text);
  const wanted = new Set(trigramsOf(term));
  const typed = new Set(trigramsOf(text.toLowerCase()));
  return index
    .map((item) => {
      const contains = item.names.includes(term);
      const alike = similarity(wanted, item.trigrams);
      return {
        ...item,
        starts: item.first.some((name) => name.startsWith(term)),
        whole: item.all.includes(term),
        contains,
        alike: contains ? alike : Math.max(alike, similarity(typed, item.written)),
      };
    })
    .filter((match) => match.contains || match.alike >= MIN_SIMILARITY)
    .sort(
      (a, b) =>
        Number(b.food.isCustom) - Number(a.food.isCustom) || // the user's own foods first (FR-1.9)
        Number(b.whole) - Number(a.whole) || // "chawal" is rice before any dish with rice
        Number(b.starts) - Number(a.starts) ||
        Number(b.contains) - Number(a.contains) ||
        b.alike - a.alike ||
        (a.food.name < b.food.name ? -1 : 1),
    )
    .slice(0, LIMIT)
    .map((match) => match.food);
}
