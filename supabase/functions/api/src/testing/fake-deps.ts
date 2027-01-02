// An in-memory stand-in for Supabase, for route tests on Node (no network, no Docker).
// It keeps each user's rows apart the way RLS does. The real database rules are tested
// separately: pgTAP in "Database tests", the real routes in "API tests".
import type { FeedbackRequest } from '@easyfit/shared';
import type {
  AppDeps,
  AuthUser,
  GymRow,
  ProfileRow,
  Store,
  TargetRow,
  WeightRow,
} from '../deps.ts';
import { FakeFoods, fakeFoodStore, type FoodData } from './fake-food-store.ts';
import { FakeGym, fakeGymStore, type GymData } from './fake-gym-store.ts';
import { fakeProgressStore, type ProgressData } from './fake-progress-store.ts';
import {
  fakeSuggestionStore,
  noSuggestions,
  type SuggestionData,
} from './fake-suggestion-store.ts';

export interface UserData {
  profile: ProfileRow | null;
  weights: WeightRow[];
  targets: TargetRow[];
  gym: GymRow | null;
  food: FoodData;
  workouts: GymData;
  progress: ProgressData;
  suggestions: SuggestionData;
  feedback: FeedbackRequest[];
}

const copy = <T>(value: T): T => structuredClone(value);

function fakeStore(data: UserData, user: AuthUser, foods: FakeFoods, gym: FakeGym): Store {
  return {
    ...fakeFoodStore(data.food, user, foods),
    ...fakeGymStore(data.workouts, user, gym),
    ...fakeProgressStore(data),
    ...fakeSuggestionStore(data),
    getProfile: async () => copy(data.profile),
    insertProfile: async (profile) => {
      if (data.profile) throw new Error('duplicate key value violates unique constraint');
      data.profile = {
        ...profile,
        unitSystem: null,
        heightCm: null,
        activityLevel: null,
        goal: null,
        pace: null,
        targetWeightKg: null,
        onboardingCompletedAt: null,
        disclaimerAcceptedAt: null,
        weightDisplay: 'number',
        language: null,
      };
    },
    updateProfile: async (changes) => {
      if (!data.profile) return; // like UPDATE ... WHERE: no row, nothing happens
      data.profile = { ...data.profile, ...copy(changes) };
    },
    latestWeight: async (onOrBefore) =>
      copy(
        data.weights
          .filter((w) => w.entryDate <= onOrBefore)
          .sort((a, b) => b.entryDate.localeCompare(a.entryDate))[0] ?? null,
      ),
    saveWeight: async (entry) => {
      data.weights = [...data.weights.filter((w) => w.entryDate !== entry.entryDate), copy(entry)];
    },
    currentTarget: async (onOrBefore) =>
      copy(
        data.targets
          .filter((t) => t.validFrom <= onOrBefore)
          .sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0] ?? null,
      ),
    firstTarget: async () =>
      copy([...data.targets].sort((a, b) => a.validFrom.localeCompare(b.validFrom))[0] ?? null),
    saveTarget: async (target) => {
      data.targets = [
        ...data.targets.filter((t) => t.validFrom !== target.validFrom),
        copy(target),
      ];
    },
    getGym: async () => copy(data.gym),
    saveGym: async (gym) => {
      data.gym = copy(gym);
    },
    saveFeedback: async (feedback) => void data.feedback.push(copy(feedback)),
    exportData: async () => ({ profiles: data.profile ? [{ ...data.profile }] : [] }),
  };
}

/** The fake server clock: 20 December 2026, 09:00 UTC, so "today" is 2026-12-20. */
export const FAKE_NOW = new Date('2026-12-20T09:00:00Z');
export const TODAY = '2026-12-20';

export function createFakeDeps() {
  const tokens = new Map<string, AuthUser>();
  const users = new Map<string, UserData>();
  const deletedUserIds: string[] = [];
  const foods = new FakeFoods();
  const gym = new FakeGym();

  const dataFor = (userId: string): UserData => {
    let data = users.get(userId);
    if (!data) {
      data = {
        profile: null,
        weights: [],
        targets: [],
        gym: null,
        food: { entries: [], favourites: [] },
        workouts: { plan: null, workouts: [] },
        progress: { checkIns: [], measurements: [], water: [] },
        suggestions: noSuggestions(),
        feedback: [],
      };
      users.set(userId, data);
    }
    return data;
  };

  const deps: AppDeps = {
    config: { minimumVersion: '0.1.0', maintenance: false },
    authenticate: async (token) => tokens.get(token) ?? null,
    storeFor: (_token, user) => fakeStore(dataFor(user.id), user, foods, gym),
    admin: {
      deleteUser: async (userId) => {
        for (const [token, user] of tokens) if (user.id === userId) tokens.delete(token);
        users.delete(userId); // like ON DELETE CASCADE
        deletedUserIds.push(userId);
      },
    },
    now: () => FAKE_NOW,
  };

  return {
    deps,
    /** Every food in the fake database, system and custom. */
    foods,
    /** Every exercise and template in the fake database. */
    gym,
    deletedUserIds,
    /** Signs in a user: requests with this token act as them. */
    addUser(token: string, user: Partial<AuthUser> = {}): AuthUser {
      const authUser: AuthUser = {
        id: user.id ?? `user-${token}`,
        termsAcceptedAt:
          user.termsAcceptedAt === undefined ? '2026-12-20T08:00:00Z' : user.termsAcceptedAt,
        isAdmin: user.isAdmin ?? false,
      };
      tokens.set(token, authUser);
      return authUser;
    },
    /** The user's rows, to set up or inspect a test. */
    dataFor,
  };
}
