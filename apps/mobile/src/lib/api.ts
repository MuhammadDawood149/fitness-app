// Talks to the EasyFit backend (the Hono routes in supabase/functions/api, SRS section 6).
// Every request carries the user's sign-in token, and every answer is checked against the same
// Zod schemas the backend uses, so a mismatch shows up as an error instead of a wrong screen.
import {
  apiErrorSchema,
  changeResponseSchema,
  dayResponseSchema,
  deletedResponseSchema,
  doneResponseSchema,
  entriesResponseSchema,
  entryResponseSchema,
  exerciseResponseSchema,
  exerciseHistoryResponseSchema,
  exercisesResponseSchema,
  foodResponseSchema,
  foodsResponseSchema,
  gymResponseSchema,
  meResponseSchema,
  onboardingStepResponseSchema,
  planResponseSchema,
  progressResponseSchema,
  recentFoodsResponseSchema,
  suggestionResponseSchema,
  systemFoodsResponseSchema,
  targetResponseSchema,
  targetsPreviewResponseSchema,
  templateResponseSchema,
  templatesResponseSchema,
  workoutDetailResponseSchema,
  workoutResponseSchema,
  workoutsResponseSchema,
  checkInResponseSchema,
  checkInsResponseSchema,
  measurementsResponseSchema,
  streaksResponseSchema,
  waterResponseSchema,
  weeklySummaryResponseSchema,
  weeksResponseSchema,
  weightsResponseSchema,
  suggestionsResponseSchema,
  configResponseSchema,
  exportResponseSchema,
} from '@easyfit/shared';
import type {
  FeedbackRequest,
  SuggestionSettings,
  Symptom,
  ApiErrorCode,
  CopyMealRequest,
  CustomExerciseRequest,
  CustomFoodRequest,
  EntryPatchRequest,
  GymPreferencesRequest,
  NewEntryRequest,
  NewPlanRequest,
  OnboardingStepRequest,
  PlanRequest,
  ProfilePatchRequest,
  TargetsPreviewRequest,
  Workout,
  CheckInAnswers,
  Measurement,
  Water,
} from '@easyfit/shared';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import type { ZodType } from 'zod';
import { config } from './config';
import { localToday } from './dates';
import { supabase } from './supabase';

/** An error answer from the backend, or NETWORK when it could not be reached at all. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode | 'NETWORK',
    message: string,
    readonly field?: string,
    readonly limitKcal?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Weak signal can keep a request waiting for minutes; after this long it counts as offline. */
const TIMEOUT_MS = 15 * 1000;
/** Shorter, because the food then goes on the waiting list (NFR-1.5). */
const ADD_ENTRY_TIMEOUT_MS = 6 * 1000;

const unreachable = () => new ApiError(0, 'NETWORK', 'The backend could not be reached.');

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function request<T>(
  method: Method,
  path: string,
  schema: ZodType<T>,
  body?: unknown,
  timeoutMs = TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(unreachable());
    }, timeoutMs);
  });
  try {
    return await Promise.race([send(method, path, schema, body, controller.signal), tooLate]);
  } finally {
    clearTimeout(timer);
  }
}

async function send<T>(
  method: Method,
  path: string,
  schema: ZodType<T>,
  body: unknown,
  signal: AbortSignal,
): Promise<T> {
  const { data, error } = await supabase.auth.getSession();
  // The sign-in had to be refreshed first, and that couldn't reach the internet.
  if (!data.session && isAuthRetryableFetchError(error)) throw unreachable();
  const token = data.session?.access_token ?? '';

  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      method,
      signal,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw unreachable();
  }

  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(json);
    if (!parsed.success)
      throw new ApiError(response.status, 'INTERNAL', 'Unexpected error answer.');
    const { code, message, field, limitKcal } = parsed.data.error;
    throw new ApiError(response.status, code, message, field, limitKcal);
  }
  return schema.parse(json);
}

/** Leaves out `today`: the client adds the phone's date to every request that needs it. */
type WithoutToday<T> = T extends unknown ? Omit<T, 'today'> : never;

const suggestion = (method: Method, path: string, body: object = {}) =>
  request(method, path, suggestionsResponseSchema, { ...body, today: localToday() });

export const api = {
  /** The oldest app that still works (FR-6.17). Also works without a sign-in. */
  config: () => request('GET', '/config', configResponseSchema),
  sendFeedback: (body: FeedbackRequest) => request('POST', '/feedback', doneResponseSchema, body),
  exportData: () => request('GET', '/export', exportResponseSchema, undefined, 60 * 1000),

  me: () => request('GET', `/me?today=${localToday()}`, meResponseSchema),

  saveStep: (body: WithoutToday<OnboardingStepRequest>) =>
    request('PATCH', '/onboarding/step', onboardingStepResponseSchema, {
      ...body,
      today: localToday(),
    }),

  under16: (dateOfBirth: string) =>
    request('POST', '/onboarding/under-16', deletedResponseSchema, {
      today: localToday(),
      dateOfBirth,
    }),

  previewTargets: (body: WithoutToday<TargetsPreviewRequest>) =>
    request('POST', '/targets/preview', targetsPreviewResponseSchema, {
      ...body,
      today: localToday(),
    }),

  completeOnboarding: () =>
    request('POST', '/onboarding/complete', targetResponseSchema, {
      today: localToday(),
      disclaimerAccepted: true,
    }),

  setCustomTarget: (kcal: number) =>
    request('PUT', '/targets/custom', targetResponseSchema, { today: localToday(), kcal }),

  clearCustomTarget: () =>
    request('DELETE', '/targets/custom', targetResponseSchema, { today: localToday() }),

  /** Edits answers after onboarding (FR-0.22). confirmReplaceCustom: see D-33. */
  updateProfile: (body: WithoutToday<ProfilePatchRequest>) =>
    request('PATCH', '/profile', changeResponseSchema, { ...body, today: localToday() }),

  /** A day's weight (FR-0.23, FR-3.1); same ask-first rule as updateProfile (D-13). */
  saveWeight: (weightKg: number, confirmReplaceCustom?: boolean, date = localToday()) =>
    request('POST', '/weights', changeResponseSchema, {
      today: localToday(),
      date,
      weightKg,
      confirmReplaceCustom,
    }),

  saveGym: (body: GymPreferencesRequest) =>
    request('PUT', '/gym-preferences', gymResponseSchema, body),

  deleteAccount: () => request('DELETE', '/account', deletedResponseSchema, { confirm: 'DELETE' }),

  // ---- Food (Phase 1 SRS section 5) ----

  /** One day's entries, totals and target. */
  day: (date: string) => request('GET', `/days/${date}`, dayResponseSchema),

  searchFoods: (text: string) =>
    request('GET', `/foods/search?q=${encodeURIComponent(text)}`, foodsResponseSchema),
  /** The whole food list; `foods` is null if `version` is still the newest. */
  systemFoods: (version = '') =>
    request(
      'GET',
      `/foods/system?version=${encodeURIComponent(version)}`,
      systemFoodsResponseSchema,
    ),
  recentFoods: () => request('GET', '/foods/recent', recentFoodsResponseSchema),
  favourites: () => request('GET', '/favourites', foodsResponseSchema),
  myFoods: () => request('GET', '/foods/mine', foodsResponseSchema),
  food: (id: string) => request('GET', `/foods/${id}`, foodResponseSchema),

  createFood: (body: CustomFoodRequest) => request('POST', '/foods', foodResponseSchema, body),
  updateFood: (id: string, body: CustomFoodRequest) =>
    request('PATCH', `/foods/${id}`, foodResponseSchema, body),
  deleteFood: (id: string) => request('DELETE', `/foods/${id}`, doneResponseSchema),
  setFavourite: (id: string, on: boolean) =>
    request(on ? 'PUT' : 'DELETE', `/favourites/${id}`, doneResponseSchema),

  addEntry: (body: WithoutToday<NewEntryRequest>) =>
    request(
      'POST',
      '/entries',
      entryResponseSchema,
      { ...body, today: localToday() },
      ADD_ENTRY_TIMEOUT_MS,
    ),
  updateEntry: (id: string, body: EntryPatchRequest) =>
    request('PATCH', `/entries/${id}`, entryResponseSchema, body),
  deleteEntry: (id: string) => request('DELETE', `/entries/${id}`, doneResponseSchema),
  /** Undo of deleteEntry. */
  restoreEntry: (id: string) => request('POST', `/entries/${id}/restore`, entryResponseSchema),
  copyMeal: (date: string, body: WithoutToday<CopyMealRequest>) =>
    request('POST', `/days/${date}/copy-meal`, entriesResponseSchema, {
      ...body,
      today: localToday(),
    }),

  // ---- Gym (Phase 2 SRS section 4) ----

  /** The whole library, with the user's own exercises. */
  exercises: () => request('GET', '/exercises', exercisesResponseSchema),
  createExercise: (body: CustomExerciseRequest) =>
    request('POST', '/exercises', exerciseResponseSchema, body),
  templates: () => request('GET', '/templates', templatesResponseSchema),
  template: (id: string) => request('GET', `/templates/${id}`, templateResponseSchema),
  planSuggestion: () => request('GET', '/plans/suggestion', suggestionResponseSchema),
  /** `plan` is null if there is none yet. */
  activePlan: () => request('GET', '/plans/active', planResponseSchema),
  createPlan: (body: NewPlanRequest) => request('POST', '/plans', planResponseSchema, body),
  savePlan: (id: string, body: PlanRequest) =>
    request('PATCH', `/plans/${id}`, planResponseSchema, body),
  exerciseProgress: () => request('GET', '/exercises/progress', progressResponseSchema),
  /** The whole workout; sending it again changes it (P2-D-30). */
  saveWorkout: ({ id, ...body }: Workout) =>
    request('PUT', `/sessions/${id}`, workoutResponseSchema, { ...body, today: localToday() }),
  workout: (id: string) => request('GET', `/sessions/${id}`, workoutDetailResponseSchema),
  deleteWorkout: (id: string) => request('DELETE', `/sessions/${id}`, doneResponseSchema),
  exerciseHistory: (id: string) =>
    request('GET', `/exercises/${id}/history`, exerciseHistoryResponseSchema),
  workouts: (from: string, to: string) =>
    request('GET', `/sessions?from=${from}&to=${to}`, workoutsResponseSchema),

  // ---- Progress (Phase 3 SRS section 4) ----

  /** Every weight, oldest first. */
  weights: () => request('GET', '/progress/weight', weightsResponseSchema),
  checkIns: (from: string, to: string) =>
    request('GET', `/check-ins?from=${from}&to=${to}`, checkInsResponseSchema),
  saveCheckIn: (date: string, body: CheckInAnswers) =>
    request('PUT', `/check-ins/${date}`, checkInResponseSchema, { ...body, today: localToday() }),
  measurements: () => request('GET', '/measurements', measurementsResponseSchema),
  saveMeasurement: (body: Measurement) =>
    request('POST', '/measurements', measurementsResponseSchema, { ...body, today: localToday() }),
  saveWater: (date: string, body: Water) =>
    request('PUT', `/water/${date}`, waterResponseSchema, { ...body, today: localToday() }),
  streaks: () => request('GET', `/streaks?today=${localToday()}`, streaksResponseSchema),
  weeks: () => request('GET', `/summaries/weekly?today=${localToday()}`, weeksResponseSchema),
  /** `week` is a Monday. */
  weekSummary: (week: string) =>
    request(
      'GET',
      `/summaries/weekly?today=${localToday()}&week=${week}`,
      weeklySummaryResponseSchema,
    ),

  // ---- Suggestions (Phase 5 SRS section 5): each answers with everything the screens show ----

  /** The daily run, and what there is now. */
  runSuggestions: () => suggestion('POST', '/suggestions/run'),
  answerProposal: (id: string, answer: 'approve' | 'decline' | 'later') =>
    suggestion('POST', `/proposals/${id}/${answer}`),
  undoProposal: (id: string) => suggestion('POST', `/proposals/${id}/undo`),
  dismissPattern: (id: string) => suggestion('POST', `/patterns/${id}/dismiss`),
  watchFood: (foodId: string, symptom: Symptom) =>
    suggestion('PUT', `/watched-foods/${foodId}`, { symptom }),
  unwatchFood: (foodId: string) => suggestion('DELETE', `/watched-foods/${foodId}`),
  saveSuggestionSettings: (settings: SuggestionSettings) =>
    suggestion('PUT', '/suggestions/settings', settings),
};
