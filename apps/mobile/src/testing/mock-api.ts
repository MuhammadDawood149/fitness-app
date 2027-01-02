// A stand-in for the backend client (src/lib/api.ts), used in every test instead of real
// network calls. Tests set what each call answers; by default the user has finished onboarding.
import {
  DEFAULT_WATER_GOAL,
  meals,
  nutrientsFor,
  proposalTypes,
  sumNutrients,
} from '@easyfit/shared';
import type {
  DayResponse,
  Entry,
  Food,
  Gym,
  MeResponse,
  Profile,
  SuggestionsResponse,
  Target,
  TargetsPreviewResponse,
} from '@easyfit/shared';

// The real error class, so screens can check `instanceof ApiError` as they do in the app.
export const { ApiError } = jest.requireActual<typeof import('@/lib/api')>('@/lib/api');

export const api = {
  me: jest.fn(),
  saveStep: jest.fn(),
  under16: jest.fn(),
  previewTargets: jest.fn(),
  completeOnboarding: jest.fn(),
  setCustomTarget: jest.fn(),
  deleteAccount: jest.fn(),
  clearCustomTarget: jest.fn(),
  updateProfile: jest.fn(),
  saveWeight: jest.fn(),
  saveGym: jest.fn(),
  day: jest.fn(),
  searchFoods: jest.fn(),
  systemFoods: jest.fn(),
  recentFoods: jest.fn(),
  favourites: jest.fn(),
  myFoods: jest.fn(),
  food: jest.fn(),
  createFood: jest.fn(),
  updateFood: jest.fn(),
  deleteFood: jest.fn(),
  setFavourite: jest.fn(),
  addEntry: jest.fn(),
  updateEntry: jest.fn(),
  deleteEntry: jest.fn(),
  restoreEntry: jest.fn(),
  copyMeal: jest.fn(),
  exercises: jest.fn(),
  createExercise: jest.fn(),
  templates: jest.fn(),
  template: jest.fn(),
  planSuggestion: jest.fn(),
  activePlan: jest.fn(),
  createPlan: jest.fn(),
  savePlan: jest.fn(),
  exerciseProgress: jest.fn(),
  saveWorkout: jest.fn(),
  workouts: jest.fn(),
  workout: jest.fn(),
  deleteWorkout: jest.fn(),
  exerciseHistory: jest.fn(),
  weights: jest.fn(),
  checkIns: jest.fn(),
  saveCheckIn: jest.fn(),
  measurements: jest.fn(),
  saveMeasurement: jest.fn(),
  saveWater: jest.fn(),
  streaks: jest.fn(),
  weeks: jest.fn(),
  weekSummary: jest.fn(),
  runSuggestions: jest.fn(),
  config: jest.fn(),
  sendFeedback: jest.fn(),
  exportData: jest.fn(),
  answerProposal: jest.fn(),
  undoProposal: jest.fn(),
  dismissPattern: jest.fn(),
  watchFood: jest.fn(),
  unwatchFood: jest.fn(),
  saveSuggestionSettings: jest.fn(),
};

export const noSuggestions: SuggestionsResponse = {
  settings: { enabled: true, types: [...proposalTypes] },
  open: [],
  decided: [],
  patterns: [],
  watched: [],
};

export const fullProfile: Profile = {
  displayName: 'Sara',
  sex: 'female',
  dateOfBirth: '2000-05-17',
  unitSystem: 'metric',
  heightCm: 165,
  activityLevel: 'moderate',
  goal: 'lose',
  pace: 'steady',
  targetWeightKg: null,
  onboardingStep: 7,
  onboardingCompletedAt: '2026-12-01T10:00:00Z',
  termsAcceptedAt: '2026-12-01T09:00:00Z',
  disclaimerAcceptedAt: '2026-12-01T10:00:00Z',
  weightDisplay: 'number',
  language: 'en',
};

export const fullGym: Gym = {
  trains: true,
  daysPerWeek: 3,
  experience: 'beginner',
  equipment: 'full_gym',
  planChoice: 'suggest',
  limitsNote: null,
};

export const fullTarget: Target = {
  validFrom: '2026-12-01',
  kcal: 1800,
  proteinG: 112,
  carbsG: 203,
  fatG: 60,
  isCustom: false,
  limitApplied: null,
  lessPrecise: false,
};

/** /me for a finished user. */
export function completedMe(): MeResponse {
  return {
    profile: fullProfile,
    currentWeight: { entryDate: '2026-12-01', weightKg: 70 },
    gym: fullGym,
    target: fullTarget,
    onboarding: { step: 7, completed: true },
  };
}

/**
 * /me for someone who has reached `step` but not finished. Answers from earlier steps are filled
 * in; later ones are empty, as the backend would return them.
 */
export function meAtStep(step: number, gym: Gym | null = step > 5 ? fullGym : null): MeResponse {
  if (step <= 1) {
    return {
      profile: null,
      currentWeight: null,
      gym: null,
      target: null,
      onboarding: { step: 1, completed: false },
    };
  }
  return {
    profile: {
      ...fullProfile,
      unitSystem: step > 2 ? 'metric' : null,
      heightCm: step > 2 ? 165 : null,
      activityLevel: step > 3 ? 'moderate' : null,
      goal: step > 4 ? 'lose' : null,
      pace: step > 4 ? 'steady' : null,
      onboardingStep: step,
      onboardingCompletedAt: null,
      disclaimerAcceptedAt: null,
      weightDisplay: 'number',
      language: null,
    },
    currentWeight: step > 2 ? { entryDate: '2026-12-01', weightKg: 70 } : null,
    gym,
    target: null,
    onboarding: { step, completed: false },
  };
}

export const preview: TargetsPreviewResponse = {
  kcal: 1650,
  proteinG: 112,
  carbsG: 178,
  fatG: 55,
  tdee: 2150,
  limitApplied: null,
  lessPrecise: false,
};

export const biryani: Food = {
  id: 'biryani',
  name: 'Chicken biryani',
  isCustom: false,
  isEstimate: true,
  source: 'test',
  per100g: { kcal: 160, proteinG: 8, carbsG: 20, fatG: 5 },
  fibreG: null,
  sugarG: null,
  sodiumMg: null,
  servings: [
    { id: 'plate', name: '1 plate', grams: 300, isDefault: true },
    { id: 'cup', name: '1 cup', grams: 180, isDefault: false },
  ],
};

/** An entry of 1 plate of biryani (480 kcal), as the backend returns it. */
export function entryOf(changes: Partial<Entry> = {}): Entry {
  const grams = changes.grams ?? 300;
  return {
    id: 'entry-1',
    date: '2026-12-28',
    meal: 'lunch',
    foodId: biryani.id,
    foodName: biryani.name,
    servingId: 'plate',
    servingName: '1 plate',
    quantity: 1,
    per100g: biryani.per100g,
    ...nutrientsFor(biryani.per100g, grams),
    ...changes,
    grams,
  };
}

/** GET /days/:date with these entries. */
export function dayWith(date: string, entries: Entry[] = []): DayResponse {
  return {
    date,
    target: { kcal: 1800, proteinG: 112, carbsG: 203, fatG: 60 },
    totals: sumNutrients(entries),
    meals: meals.map((meal) => {
      const ofMeal = entries.filter((entry) => entry.meal === meal);
      return { meal, totals: sumNutrients(ofMeal), entries: ofMeal };
    }),
    checkedIn: false,
    water: { glasses: 0, goalGlasses: DEFAULT_WATER_GOAL },
  };
}

export function resetMockApi() {
  for (const fn of Object.values(api)) fn.mockReset();
  api.me.mockResolvedValue(completedMe());
  api.previewTargets.mockResolvedValue(preview);
  api.day.mockImplementation((date: string) => Promise.resolve(dayWith(date)));
  api.recentFoods.mockResolvedValue({ recent: [] });
  // Without the food list, the app searches in the backend.
  api.systemFoods.mockRejectedValue(new ApiError(500, 'INTERNAL', 'no list'));
  api.searchFoods.mockResolvedValue({ foods: [] });
  api.favourites.mockResolvedValue({ foods: [] });
  api.myFoods.mockResolvedValue({ foods: [] });
  api.food.mockResolvedValue({ food: biryani });
  api.activePlan.mockResolvedValue({ plan: null });
  api.exercises.mockResolvedValue({ exercises: [] });
  api.templates.mockResolvedValue({ templates: [] });
  api.exerciseProgress.mockResolvedValue({ progress: [] });
  api.saveWorkout.mockImplementation((workout) => Promise.resolve({ workout }));
  api.workouts.mockResolvedValue({ workouts: [] });
  api.deleteWorkout.mockResolvedValue({ done: true });
  api.exerciseHistory.mockResolvedValue({ workouts: [] });
  api.weights.mockResolvedValue({ weights: [] });
  api.checkIns.mockResolvedValue({ checkIns: [] });
  api.saveCheckIn.mockImplementation((date, body) =>
    Promise.resolve({ checkIn: { date, ...body }, seeDoctor: false }),
  );
  api.measurements.mockResolvedValue({ measurements: [] });
  api.saveMeasurement.mockImplementation((body) => Promise.resolve({ measurements: [body] }));
  api.saveWater.mockImplementation((_date, water) => Promise.resolve({ water }));
  const none = { current: 0, longest: 0 };
  api.streaks.mockResolvedValue({ food: none, checkIn: none });
  api.weeks.mockResolvedValue({ weeks: [] });
  api.runSuggestions.mockResolvedValue(noSuggestions);
  api.config.mockResolvedValue({ minimumVersion: '0.0.1', maintenance: false });
}
