// What the food routes need from the database (Phase 1). Part of `Store` in deps.ts.
import type {
  Entry,
  Food,
  RecentFoodsResponse,
  SystemFood,
  SystemFoodRequest,
} from '@easyfit/shared';

export interface SavedEntry {
  entry: Entry;
  /** Set when the entry was deleted and can still be restored (P1-D-2). */
  deletedAt: string | null;
}

export interface FoodStore {
  /** Matching foods, the user's own first, then best match first (FR-1.7 to FR-1.9). */
  searchFoods(query: string, limit: number): Promise<Food[]>;
  /** Changes whenever the list of system foods changes. */
  systemFoodsVersion(): Promise<string>;
  /** Every system food that isn't hidden. */
  systemFoods(): Promise<SystemFood[]>;
  /** The foods logged most recently, with the amount used last time (FR-1.20). */
  recentFoods(limit: number): Promise<RecentFoodsResponse['recent']>;
  /** The user's own foods, by name. */
  myFoods(): Promise<Food[]>;
  /** A system food or one of the user's own; null for anything else. */
  getFood(id: string): Promise<Food | null>;
  /**
   * Creates (id null) or replaces a food with its servings, all or nothing (P1-D-4).
   * Returns its id, or null if the user has no such food to change.
   */
  saveFood(id: string | null, isSystem: boolean, food: SystemFoodRequest): Promise<string | null>;
  /** Deletes one of the user's own foods. False if there is no such food. */
  deleteFood(id: string): Promise<boolean>;

  favourites(): Promise<Food[]>;
  addFavourite(foodId: string): Promise<void>;
  removeFavourite(foodId: string): Promise<void>;

  /** That day's entries, oldest first, without deleted ones. */
  entriesOn(date: string): Promise<Entry[]>;
  getEntry(id: string): Promise<SavedEntry | null>;
  /** Adds entries. One whose id already exists is left as it is (P1-D-12). */
  insertEntries(entries: Entry[]): Promise<void>;
  updateEntry(entry: Entry): Promise<void>;
  /** Marks an entry as deleted, or restores it with null. */
  setEntryDeleted(id: string, deletedAt: string | null): Promise<void>;
  /** Removes entries for good that were deleted before this moment. */
  purgeDeletedEntries(before: string): Promise<void>;
}
