// Suggestions the user approves (FR-5.1 to FR-5.17, the part without AI). Only the approve route
// changes a plan, a target or a watched food for a proposal (FR-5.6, NFR-5.1).
import {
  addDays,
  ageOn,
  LATER_DAYS,
  PROPOSAL_DAYS,
  proposalTypes,
  QUIET_DAYS,
  suggestionSettingsRequestSchema,
  todayOnlyRequestSchema,
  TRY_DAYS,
  watchFoodRequestSchema,
  type PatternFinding,
  type Proposal,
  type ProposedChange,
  type SuggestionSettings,
  type SuggestionsResponse,
} from '@easyfit/shared';
import type { Context } from 'hono';
import type { Store } from '../deps.ts';
import type { App, Env } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import {
  CALORIE_DAYS,
  calorieProposal,
  canSwap,
  chooseProposal,
  foodPatterns,
  keyOf,
  lighterWeekProposal,
  painPatterns,
  PATTERN_DAYS,
  swapFor,
  tryResult,
} from '../suggestions/engine.ts';
import type { ProposalRow } from '../suggestions/suggestion-store.ts';
import { checkCustomTarget } from '../targets/custom-target.ts';
import { FORMULA_VERSION } from '../targets/targets.ts';
import { idParam, readBody, readQuery } from '../validate.ts';
import { refuseTarget, savedInputs } from './targets.ts';

const ALL_ON: SuggestionSettings = { enabled: true, types: [...proposalTypes] };
/** At most one a day: more than 3 months. */
const PROPOSALS_LIMIT = 100;

const isOpen = (row: ProposalRow, today: string) => row.status === 'open' && row.expiresOn >= today;

function proposalView(row: ProposalRow, today: string): Proposal {
  // One that ran out is only marked as expired by the next daily run.
  const expired = row.status === 'open' && !isOpen(row, today);
  return {
    id: row.id,
    change: row.change,
    status: expired ? 'expired' : row.status,
    createdOn: row.createdOn,
    decidedOn: expired ? row.expiresOn : row.decidedOn,
    withdrawnReason: row.withdrawnReason,
    canUndo: canUndo(row, today),
  };
}

const canUndo = (row: ProposalRow, today: string) =>
  row.status === 'applied' &&
  row.decidedOn !== null &&
  row.decidedOn >= addDays(today, -QUIET_DAYS);

async function watchedFoods(store: Store, today: string) {
  const watched = await store.watchedFoods();
  const over = watched.filter(({ tryUntil }) => tryUntil < today);
  const first = over.map(({ startedOn }) => startedOn).sort()[0];
  if (first === undefined) return watched.map((food) => ({ ...food, result: null }));
  const [eaten, checkIns] = await Promise.all([
    store.foodsEaten(first, today),
    store.checkInsBetween(addDays(first, -PATTERN_DAYS), today),
  ]);
  return watched.map((food) => ({ ...food, result: tryResult(food, eaten, checkIns, today) }));
}

async function overview(store: Store, today: string): Promise<SuggestionsResponse> {
  const [saved, rows, patterns, watched] = await Promise.all([
    store.suggestionSettings(),
    store.proposals(PROPOSALS_LIMIT),
    store.patterns(),
    watchedFoods(store, today),
  ]);
  const { enabled, types } = saved ?? ALL_ON;
  const visible = (row: ProposalRow) =>
    enabled &&
    types.includes(row.change.type) &&
    (row.hiddenUntil === null || row.hiddenUntil <= today) &&
    // The user may have started the try themselves.
    !(row.change.type === 'watch_food' && isWatched(row.change.foodId));
  const isWatched = (foodId: string) => watched.some((food) => food.foodId === foodId);
  return {
    settings: { enabled, types },
    open: rows
      .filter((row) => isOpen(row, today) && visible(row))
      .map((row) => proposalView(row, today)),
    decided: rows.filter((row) => !isOpen(row, today)).map((row) => proposalView(row, today)),
    patterns: enabled
      ? patterns
          .filter(({ dismissedUntil }) => dismissedUntil === null || dismissedUntil <= today)
          .map(({ id, foundOn, finding }) => ({ id, foundOn, finding }))
      : [],
    watched,
  };
}

/** Everything the engine needs, in one round of questions (NFR-5.8). */
async function runEngine(store: Store, today: string) {
  const { profile, input } = await savedInputs(store, today);
  const from = addDays(today, -PATTERN_DAYS);
  const calorieFrom = addDays(today, -CALORIE_DAYS);
  // A week at a time: the API returns at most 1,000 entries at once.
  const weeks = [0, 7, 14].map((days) => addDays(calorieFrom, days));
  const [eaten, checkIns, workouts, exercises, plan, gym, weights, target, targetBefore, old] =
    await Promise.all([
      store.foodsEaten(from, today),
      store.checkInsBetween(from, today),
      store.workoutsBetween(from, today),
      store.exercises(),
      store.activePlan(),
      store.getGym(),
      store.allWeights(),
      store.currentTarget(today),
      store.currentTarget(calorieFrom),
      store.patterns(),
    ]);
  const [foodDays, rows, watched] = await Promise.all([
    Promise.all(weeks.map((week) => store.foodDaysBetween(week, addDays(week, 6)))),
    store.proposals(PROPOSALS_LIMIT),
    store.watchedFoods(),
  ]);

  const swaps = rows.flatMap(({ status, decidedOn, change }) =>
    status === 'applied' && decidedOn !== null && change.type === 'swap_exercise'
      ? [{ bodyPart: change.bodyPart, appliedOn: decidedOn }]
      : [],
  );
  const pains = painPatterns(workouts, checkIns, exercises, swaps);
  const foods = foodPatterns(eaten, checkIns, today);

  // "Not related" also stops the proposal that belongs to it (FR-5.3).
  const dismissed = new Set(
    old
      .filter(({ dismissedUntil }) => dismissedUntil !== null && dismissedUntil > today)
      .map(({ finding }) => subjectOf(finding)),
  );
  const related = (finding: PatternFinding) => !dismissed.has(subjectOf(finding));

  const calories =
    target &&
    targetBefore &&
    calorieProposal(
      {
        goal: input.goal,
        ageYears: ageOn(profile.dateOfBirth, today),
        foodDays: foodDays.flat(),
        weights,
        targetKcal: target.kcal,
        targetKcalBefore: targetBefore.kcal,
      },
      today,
    );
  // Pain first, then rest, then food, then calories.
  const candidates: (ProposedChange | null)[] = [
    ...pains
      .filter(related)
      .map((finding) => swapFor(finding, exercises, gym?.equipment ?? null, plan)),
    lighterWeekProposal(workouts, checkIns, plan, today),
    ...foods
      .filter(
        (finding) =>
          finding.comparable &&
          related(finding) &&
          !watched.some(({ foodId }) => foodId === finding.foodId),
      )
      .map(({ foodId, foodName, symptom, evidence }) => ({
        type: 'watch_food' as const,
        foodId,
        foodName,
        symptom,
        evidence,
      })),
    // Phase 0's limits: never propose what would be refused (NFR-5.2).
    calories?.type === 'adjust_calories' && checkCustomTarget(calories.toKcal, input).ok
      ? calories
      : null,
  ];

  const quiet = rows.filter(
    (row) => isOpen(row, today) || (row.decidedOn ?? row.expiresOn) > addDays(today, -QUIET_DAYS),
  );
  const { types } = (await store.suggestionSettings()) ?? ALL_ON;
  const change = chooseProposal(
    candidates.filter((candidate) => candidate !== null),
    types,
    rows.filter((row) => isOpen(row, today)).length,
    new Set(quiet.map((row) => keyOf(row.change))),
  );
  await store.saveSuggestionRun(
    today,
    [...pains, ...foods],
    change && { change, expiresOn: addDays(today, PROPOSAL_DAYS) },
  );
}

const subjectOf = (finding: PatternFinding) =>
  finding.kind === 'food_symptom'
    ? `${finding.foodId} ${finding.symptom}`
    : `${finding.exerciseId} ${finding.bodyPart}`;

async function findProposal(c: Context<Env>): Promise<ProposalRow> {
  const id = idParam(c, 'id');
  const row = (await c.var.store.proposals(PROPOSALS_LIMIT)).find((proposal) => proposal.id === id);
  if (!row) throw new ApiFailure(404, 'SUGGESTION_NOT_FOUND', 'This suggestion does not exist.');
  return row;
}

/** Checks the change with the rules of a manual edit, then makes it (FR-5.7). */
async function approve(store: Store, { id, change }: ProposalRow, today: string) {
  const withdraw = (withdrawnReason: 'changed' | 'unsafe') =>
    store.answerProposal(id, { status: 'withdrawn', decidedOn: today, withdrawnReason });

  if (change.type === 'swap_exercise') {
    const [exercises, gym, plan] = await Promise.all([
      store.exercises(),
      store.getGym(),
      store.activePlan(),
    ]);
    const from = exercises.find((exercise) => exercise.id === change.fromExerciseId);
    const to = exercises.find((exercise) => exercise.id === change.toExerciseId);
    const ok =
      from &&
      to &&
      gym?.equipment &&
      plan &&
      canSwap(from, to, change.bodyPart, gym.equipment, plan);
    if (!ok) return withdraw('changed');
  }
  if (change.type === 'adjust_calories') {
    const { input } = await savedInputs(store, today);
    if (input.goal !== change.evidence.goal) return withdraw('changed');
    const checked = checkCustomTarget(change.toKcal, input);
    if (!checked.ok) return withdraw('unsafe');
    return store.applyProposal(id, today, { ...checked, formulaVersion: FORMULA_VERSION });
  }
  return store.applyProposal(id, today, null);
}

export function suggestionRoutes(app: App) {
  app.get('/suggestions', async (c) => {
    const { today } = readQuery(c, todayOnlyRequestSchema);
    return c.json<SuggestionsResponse>(await overview(c.var.store, today));
  });

  // The app calls this when it opens; it only does something once a day (FR-5.1).
  app.post('/suggestions/run', async (c) => {
    const { today } = await readBody(c, todayOnlyRequestSchema);
    const { store } = c.var;
    const settings = await store.suggestionSettings();
    if (!settings || (settings.enabled && settings.lastRunOn !== today)) {
      await runEngine(store, today);
    }
    return c.json<SuggestionsResponse>(await overview(store, today));
  });

  app.put('/suggestions/settings', async (c) => {
    const { today, ...settings } = await readBody(c, suggestionSettingsRequestSchema);
    await c.var.store.saveSuggestionSettings(settings);
    return c.json<SuggestionsResponse>(await overview(c.var.store, today));
  });

  app.post('/patterns/:id/dismiss', async (c) => {
    const { today } = await readBody(c, todayOnlyRequestSchema);
    const id = idParam(c, 'id');
    if (id === null || !(await c.var.store.dismissPattern(id, addDays(today, QUIET_DAYS)))) {
      throw new ApiFailure(404, 'SUGGESTION_NOT_FOUND', 'This pattern does not exist.');
    }
    return c.json<SuggestionsResponse>(await overview(c.var.store, today));
  });

  // ---- Answers to a proposal ---------------------------------------------------------------

  app.post('/proposals/:id/:answer{approve|decline|later}', async (c) => {
    const { today } = await readBody(c, todayOnlyRequestSchema);
    const { store } = c.var;
    const answer = c.req.param('answer');
    const row = await findProposal(c);
    // A tap that is sent twice has no extra effect (section 4.2).
    const again =
      (answer === 'approve' && row.status === 'applied') ||
      (answer === 'decline' && row.status === 'declined');
    if (!again) {
      if (!isOpen(row, today)) {
        throw new ApiFailure(409, 'SUGGESTION_CLOSED', 'This suggestion is no longer open.');
      }
      if (answer === 'approve') await approve(store, row, today);
      else if (answer === 'decline') {
        await store.answerProposal(row.id, { status: 'declined', decidedOn: today });
      } else {
        const hiddenUntil = addDays(today, LATER_DAYS);
        await store.answerProposal(row.id, { status: 'open', hiddenUntil });
      }
    }
    return c.json<SuggestionsResponse>(await overview(store, today));
  });

  app.post('/proposals/:id/undo', async (c) => {
    const { today } = await readBody(c, todayOnlyRequestSchema);
    const { store } = c.var;
    const row = await findProposal(c);
    if (row.status !== 'undone') {
      if (row.change.type === 'adjust_calories') {
        // The old target may not be safe any more after a change of weight (NFR-5.2).
        const { input } = await savedInputs(store, today);
        refuseTarget(checkCustomTarget(row.change.fromKcal, input));
      }
      if (!canUndo(row, today) || !(await store.undoProposal(row.id, today))) {
        throw new ApiFailure(409, 'CANNOT_UNDO', 'This change can no longer be undone.');
      }
    }
    return c.json<SuggestionsResponse>(await overview(store, today));
  });

  // ---- Watched foods, started or stopped by the user ---------------------------------------

  app.put('/watched-foods/:id', async (c) => {
    const { today, symptom } = await readBody(c, watchFoodRequestSchema);
    const { store } = c.var;
    const foodId = idParam(c, 'id');
    if (foodId === null || !(await store.getFood(foodId))) {
      throw new ApiFailure(404, 'FOOD_NOT_FOUND', 'This food does not exist.');
    }
    const tryUntil = addDays(today, TRY_DAYS - 1);
    await store.watchFood({ foodId, symptom, startedOn: today, tryUntil });
    return c.json<SuggestionsResponse>(await overview(store, today));
  });

  app.delete('/watched-foods/:id', async (c) => {
    const { today } = await readBody(c, todayOnlyRequestSchema);
    const foodId = idParam(c, 'id');
    if (foodId !== null) await c.var.store.unwatchFood(foodId);
    return c.json<SuggestionsResponse>(await overview(c.var.store, today));
  });
}
