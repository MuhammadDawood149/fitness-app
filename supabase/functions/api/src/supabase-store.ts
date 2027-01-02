// The real versions of the interfaces in deps.ts, talking to Supabase.
// User data is always read and written AS THE USER (their token + the public key), so RLS
// decides which rows are reachable (NFR-0.3). Only `admin` uses the service-role key (D-4).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ConfigResponse, ExportResponse, FeedbackRequest } from '@easyfit/shared';
import { check } from './check.ts';
import type {
  Admin,
  AppDeps,
  AuthUser,
  GymRow,
  NewProfile,
  ProfileChanges,
  ProfileRow,
  Store,
  TargetRow,
  WeightRow,
} from './deps.ts';
import { supabaseFoodStore } from './food/supabase-food-store.ts';
import { supabaseGymStore } from './gym/supabase-gym-store.ts';
import { supabaseProgressStore } from './progress/supabase-progress-store.ts';
import { supabaseSuggestionStore } from './suggestions/supabase-suggestion-store.ts';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  app: ConfigResponse;
}

const NO_SESSION = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

// ---- Translating between the API's camelCase and the database's snake_case ---------------

interface ProfileDb {
  display_name: string;
  sex: ProfileRow['sex'];
  date_of_birth: string;
  unit_system: ProfileRow['unitSystem'];
  height_cm: number | null;
  activity_level: ProfileRow['activityLevel'];
  goal: ProfileRow['goal'];
  pace: ProfileRow['pace'];
  target_weight_kg: number | null;
  onboarding_step: number;
  onboarding_completed_at: string | null;
  terms_accepted_at: string;
  disclaimer_accepted_at: string | null;
  weight_display: ProfileRow['weightDisplay'];
  language: ProfileRow['language'];
}

const PROFILE_COLUMNS: Record<keyof ProfileRow, keyof ProfileDb> = {
  displayName: 'display_name',
  sex: 'sex',
  dateOfBirth: 'date_of_birth',
  unitSystem: 'unit_system',
  heightCm: 'height_cm',
  activityLevel: 'activity_level',
  goal: 'goal',
  pace: 'pace',
  targetWeightKg: 'target_weight_kg',
  onboardingStep: 'onboarding_step',
  onboardingCompletedAt: 'onboarding_completed_at',
  termsAcceptedAt: 'terms_accepted_at',
  disclaimerAcceptedAt: 'disclaimer_accepted_at',
  weightDisplay: 'weight_display',
  language: 'language',
};

function profileToDb(profile: Partial<ProfileRow>): Partial<ProfileDb> {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(profile)) {
    if (value !== undefined) row[PROFILE_COLUMNS[key as keyof ProfileRow]] = value;
  }
  return row as Partial<ProfileDb>;
}

function profileFromDb(row: ProfileDb): ProfileRow {
  return {
    displayName: row.display_name,
    sex: row.sex,
    dateOfBirth: row.date_of_birth,
    unitSystem: row.unit_system,
    heightCm: row.height_cm === null ? null : Number(row.height_cm),
    activityLevel: row.activity_level,
    goal: row.goal,
    pace: row.pace,
    targetWeightKg: row.target_weight_kg === null ? null : Number(row.target_weight_kg),
    onboardingStep: row.onboarding_step,
    onboardingCompletedAt: row.onboarding_completed_at,
    termsAcceptedAt: row.terms_accepted_at,
    disclaimerAcceptedAt: row.disclaimer_accepted_at,
    weightDisplay: row.weight_display,
    language: row.language,
  };
}

interface TargetDb {
  valid_from: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  is_custom: boolean;
  formula_version: number;
}

const TARGET_COLUMNS = 'valid_from, kcal, protein_g, carbs_g, fat_g, is_custom, formula_version';

function targetFromDb(row: TargetDb): TargetRow {
  return {
    validFrom: row.valid_from,
    kcal: row.kcal,
    proteinG: row.protein_g,
    carbsG: row.carbs_g,
    fatG: row.fat_g,
    isCustom: row.is_custom,
    formulaVersion: row.formula_version,
  };
}

// ---- The store -----------------------------------------------------------------------------

export function supabaseStore(db: SupabaseClient, userId: string): Store {
  return {
    ...supabaseFoodStore(db, userId),
    ...supabaseGymStore(db, userId),
    ...supabaseProgressStore(db, userId),
    ...supabaseSuggestionStore(db, userId),

    async getProfile() {
      const row = check(
        await db.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
      ) as ProfileDb | null;
      return row ? profileFromDb(row) : null;
    },

    async insertProfile(profile: NewProfile) {
      check(await db.from('profiles').insert({ user_id: userId, ...profileToDb(profile) }));
    },

    async updateProfile(changes: ProfileChanges) {
      check(await db.from('profiles').update(profileToDb(changes)).eq('user_id', userId));
    },

    async latestWeight(onOrBefore: string): Promise<WeightRow | null> {
      const row = check(
        await db
          .from('weight_entries')
          .select('entry_date, weight_kg')
          .eq('user_id', userId)
          .lte('entry_date', onOrBefore)
          .order('entry_date', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as { entry_date: string; weight_kg: number } | null;
      return row ? { entryDate: row.entry_date, weightKg: Number(row.weight_kg) } : null;
    },

    async saveWeight(entry: WeightRow) {
      check(
        await db
          .from('weight_entries')
          .upsert(
            { user_id: userId, entry_date: entry.entryDate, weight_kg: entry.weightKg },
            { onConflict: 'user_id,entry_date' },
          ),
      );
    },

    async currentTarget(onOrBefore: string): Promise<TargetRow | null> {
      const row = check(
        await db
          .from('daily_targets')
          .select(TARGET_COLUMNS)
          .eq('user_id', userId)
          .lte('valid_from', onOrBefore)
          .order('valid_from', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as TargetDb | null;
      return row ? targetFromDb(row) : null;
    },

    async firstTarget(): Promise<TargetRow | null> {
      const row = check(
        await db
          .from('daily_targets')
          .select(TARGET_COLUMNS)
          .eq('user_id', userId)
          .order('valid_from', { ascending: true })
          .limit(1)
          .maybeSingle(),
      ) as TargetDb | null;
      return row ? targetFromDb(row) : null;
    },

    async saveTarget(target: TargetRow) {
      check(
        await db.from('daily_targets').upsert(
          {
            user_id: userId,
            valid_from: target.validFrom,
            kcal: target.kcal,
            protein_g: target.proteinG,
            carbs_g: target.carbsG,
            fat_g: target.fatG,
            is_custom: target.isCustom,
            formula_version: target.formulaVersion,
          },
          { onConflict: 'user_id,valid_from' },
        ),
      );
    },

    async getGym(): Promise<GymRow | null> {
      const row = check(
        await db
          .from('gym_preferences')
          .select('trains, days_per_week, experience, equipment, plan_choice, limits_note')
          .eq('user_id', userId)
          .maybeSingle(),
      ) as {
        trains: boolean;
        days_per_week: number | null;
        experience: GymRow['experience'];
        equipment: GymRow['equipment'];
        plan_choice: GymRow['planChoice'];
        limits_note: string | null;
      } | null;
      return row
        ? {
            trains: row.trains,
            daysPerWeek: row.days_per_week,
            experience: row.experience,
            equipment: row.equipment,
            planChoice: row.plan_choice,
            limitsNote: row.limits_note,
          }
        : null;
    },

    async saveFeedback({ message, appVersion }: FeedbackRequest) {
      check(
        await db.from('feedback').insert({ user_id: userId, message, app_version: appVersion }),
      );
    },

    async exportData() {
      return check(await db.rpc('export_my_data')) as ExportResponse['tables'];
    },

    async saveGym(gym: GymRow) {
      check(
        await db.from('gym_preferences').upsert(
          {
            user_id: userId,
            trains: gym.trains,
            days_per_week: gym.daysPerWeek,
            experience: gym.experience,
            equipment: gym.equipment,
            plan_choice: gym.planChoice,
            limits_note: gym.limitsNote,
          },
          { onConflict: 'user_id' },
        ),
      );
    },
  };
}

// ---- Everything the app needs, built from the Edge Function's environment ------------------

export function supabaseDeps(config: SupabaseConfig): AppDeps {
  const publicClient = createClient(config.url, config.anonKey, { auth: NO_SESSION });
  const adminClient = createClient(config.url, config.serviceRoleKey, { auth: NO_SESSION });

  const admin: Admin = {
    async deleteUser(userId) {
      const { error } = await adminClient.auth.admin.deleteUser(userId);
      if (error) throw new Error(`Could not delete user: ${error.message}`);
    },
  };

  return {
    // Asks Supabase Auth, so a deleted user's old token stops working at once.
    async authenticate(token): Promise<AuthUser | null> {
      const { data, error } = await publicClient.auth.getUser(token);
      if (error || !data.user) return null;
      const terms: unknown = data.user.user_metadata['terms_accepted_at'];
      return {
        id: data.user.id,
        termsAcceptedAt: typeof terms === 'string' ? terms : null,
        isAdmin: data.user.app_metadata['role'] === 'admin',
      };
    },

    storeFor(token, user) {
      const asUser = createClient(config.url, config.anonKey, {
        auth: NO_SESSION,
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      return supabaseStore(asUser, user.id);
    },

    admin,
    config: config.app,
    now: () => new Date(),
  };
}
