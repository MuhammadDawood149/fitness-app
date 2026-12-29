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
  foodResponseSchema,
  foodsResponseSchema,
  gymResponseSchema,
  meResponseSchema,
  onboardingStepResponseSchema,
  recentFoodsResponseSchema,
  targetResponseSchema,
  targetsPreviewResponseSchema,
} from '@easyfit/shared';
import type {
  ApiErrorCode,
  CopyMealRequest,
  CustomFoodRequest,
  EntryPatchRequest,
  GymPreferencesRequest,
  NewEntryRequest,
  OnboardingStepRequest,
  ProfilePatchRequest,
  TargetsPreviewRequest,
} from '@easyfit/shared';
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

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function request<T>(method: Method, path: string, schema: ZodType<T>, body?: unknown) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token ?? '';

  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'The backend could not be reached.');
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

export const api = {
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

  /** Today's weight (FR-0.23); same ask-first rule as updateProfile (D-13). */
  saveWeight: (weightKg: number, confirmReplaceCustom?: boolean) =>
    request('POST', '/weights', changeResponseSchema, {
      today: localToday(),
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
    request('POST', '/entries', entryResponseSchema, { ...body, today: localToday() }),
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
};
