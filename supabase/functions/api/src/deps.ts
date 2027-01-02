// What the routes need from the outside world, as plain interfaces.
// index.ts plugs in the real Supabase versions (supabase-store.ts); tests plug in an in-memory
// fake (testing/fake-deps.ts). The routes never know which one they are talking to.
import type {
  ActivityLevel,
  ConfigResponse,
  Equipment,
  Experience,
  ExportResponse,
  FeedbackRequest,
  Goal,
  Language,
  Pace,
  PlanChoice,
  Sex,
  UnitSystem,
  WeightDisplay,
} from '@easyfit/shared';
import type { FoodStore } from './food/food-store.ts';
import type { GymStore } from './gym/gym-store.ts';
import type { ProgressStore } from './progress/progress-store.ts';
import type { SuggestionStore } from './suggestions/suggestion-store.ts';

/** The signed-in user, as Supabase Auth reports them. */
export interface AuthUser {
  id: string;
  /** Saved in the auth user's metadata when they ticked the terms box (D-1, D-2). */
  termsAcceptedAt: string | null;
  /** May change system foods (FR-1.6, P1-D-7). */
  isAdmin: boolean;
}

// ---- Rows, in camelCase (the stores translate to and from the database's snake_case) -----

export interface ProfileRow {
  displayName: string;
  sex: Sex;
  dateOfBirth: string;
  unitSystem: UnitSystem | null;
  heightCm: number | null;
  activityLevel: ActivityLevel | null;
  goal: Goal | null;
  pace: Pace | null;
  targetWeightKg: number | null;
  onboardingStep: number;
  onboardingCompletedAt: string | null;
  termsAcceptedAt: string;
  disclaimerAcceptedAt: string | null;
  weightDisplay: WeightDisplay;
  language: Language | null;
}

export type NewProfile = Pick<
  ProfileRow,
  'displayName' | 'sex' | 'dateOfBirth' | 'termsAcceptedAt' | 'onboardingStep'
>;

export type ProfileChanges = Partial<Omit<ProfileRow, 'termsAcceptedAt'>>;

export interface WeightRow {
  entryDate: string;
  weightKg: number;
}

export interface TargetRow {
  validFrom: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  isCustom: boolean;
  formulaVersion: number;
}

export interface GymRow {
  trains: boolean;
  daysPerWeek: number | null;
  experience: Experience | null;
  equipment: Equipment | null;
  planChoice: PlanChoice | null;
  limitsNote: string | null;
}

/**
 * Reads and writes the signed-in user's own rows. The real store talks to the database AS the
 * user, so RLS applies: it cannot reach anyone else's rows even if a route had a bug.
 */
export interface Store extends FoodStore, GymStore, ProgressStore, SuggestionStore {
  getProfile(): Promise<ProfileRow | null>;
  insertProfile(profile: NewProfile): Promise<void>;
  updateProfile(changes: ProfileChanges): Promise<void>;

  /** The newest weight entry on or before `date` (current weight, D-11). */
  latestWeight(onOrBefore: string): Promise<WeightRow | null>;
  /** One weight per day: replaces that day's entry if there is one (FR-0.23). */
  saveWeight(entry: WeightRow): Promise<void>;

  /** The target that applies on `date`: the newest row with valid_from on or before it. */
  currentTarget(onOrBefore: string): Promise<TargetRow | null>;
  /** The user's very first target, for days before it (P1-D-10). */
  firstTarget(): Promise<TargetRow | null>;
  /** One target row per day: replaces that day's row if there is one (D-12). */
  saveTarget(target: TargetRow): Promise<void>;

  getGym(): Promise<GymRow | null>;
  saveGym(gym: GymRow): Promise<void>;

  saveFeedback(feedback: FeedbackRequest): Promise<void>;
  /** Every row of the user (FR-6.13). */
  exportData(): Promise<ExportResponse['tables']>;
}

/** Things only the service-role key can do. Used by DELETE /account and the under-16 stop (D-4). */
export interface Admin {
  /** Deletes the sign-in; the database's ON DELETE CASCADE removes all their rows (FR-0.24). */
  deleteUser(userId: string): Promise<void>;
}

export interface AppDeps {
  /** Who owns this sign-in token? null if it is missing, expired or the user was deleted. */
  authenticate(token: string): Promise<AuthUser | null>;
  /** A store that acts as this user. */
  storeFor(token: string, user: AuthUser): Store;
  admin: Admin;
  config: ConfigResponse;
  /** The server's clock, replaceable in tests (D-35). */
  now(): Date;
}
