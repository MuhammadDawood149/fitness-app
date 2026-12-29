// The gym: exercises, templates, the plan and workouts (FR-2.1 to FR-2.24).
import {
  addDays,
  customExerciseRequestSchema,
  newPlanRequestSchema,
  planRequestSchema,
  suggestPlan,
  templatesQuerySchema,
  workoutRequestSchema,
  workoutsQuerySchema,
  type DoneResponse,
  type Exercise,
  type ExerciseHistoryResponse,
  type ExerciseResponse,
  type ExercisesResponse,
  type LoggedSet,
  type PlanResponse,
  type ProgressResponse,
  type SuggestionResponse,
  type TemplateResponse,
  type TemplatesResponse,
  type WorkoutDetailResponse,
  type WorkoutResponse,
  type WorkoutsResponse,
} from '@easyfit/shared';
import type { Store } from '../deps.ts';
import type { App } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { idParam, readBody, readQuery } from '../validate.ts';

/** The most workouts in an exercise's history: about 2 years of once a week. */
const HISTORY_LIMIT = 100;
const MAX_REPS = 100;

const notFound = {
  template: () => new ApiFailure(404, 'TEMPLATE_NOT_FOUND', 'This plan template does not exist.'),
  plan: () => new ApiFailure(404, 'PLAN_NOT_FOUND', 'This plan does not exist.'),
  workout: () => new ApiFailure(404, 'WORKOUT_NOT_FOUND', 'This workout does not exist.'),
};
const invalid = (field: string, message: string) =>
  new ApiFailure(400, 'VALIDATION', `${field}: ${message}`, { field });

/** The types of these exercises, or 404 if one doesn't exist or belongs to someone else. */
async function typesOf(store: Store, items: { exerciseId: string }[]) {
  const ids = [...new Set(items.map((item) => item.exerciseId))];
  const types = await store.exerciseTypes(ids);
  if (ids.some((id) => !types.has(id))) {
    throw new ApiFailure(404, 'EXERCISE_NOT_FOUND', 'This exercise does not exist.');
  }
  return types;
}

/** FR-2.15: reps, for weights with the weight, or only seconds. */
function fits(type: Exercise['type'] | undefined, set: LoggedSet): boolean {
  if (type === 'timed') return set.seconds !== null && set.reps === null && set.weightKg === null;
  const needsWeight = type === 'weight_reps';
  return set.reps !== null && set.seconds === null && !(needsWeight && set.weightKg === null);
}

export function gymRoutes(app: App) {
  // ---- Exercises -------------------------------------------------------------------------

  // The phone keeps the library and searches it itself (FR-2.2, P2-D-31).
  app.get('/exercises', async (c) =>
    c.json<ExercisesResponse>({ exercises: await c.var.store.exercises() }),
  );

  app.post('/exercises', async (c) => {
    const body = await readBody(c, customExerciseRequestSchema);
    return c.json<ExerciseResponse>({ exercise: await c.var.store.insertExercise(body) });
  });

  // The last times and bests of every exercise, for hints and records (FR-2.13, FR-2.22).
  app.get('/exercises/progress', async (c) =>
    c.json<ProgressResponse>({ progress: await c.var.store.exerciseProgress(null) }),
  );

  // An exercise that doesn't exist simply has no history.
  app.get('/exercises/:id/history', async (c) => {
    const id = idParam(c, 'id');
    const workouts = id === null ? [] : await c.var.store.exerciseHistory(id, HISTORY_LIMIT);
    return c.json<ExerciseHistoryResponse>({ workouts });
  });

  // ---- Templates and the plan ------------------------------------------------------------

  app.get('/templates', async (c) => {
    const filter = readQuery(c, templatesQuerySchema);
    return c.json<TemplatesResponse>({ templates: await c.var.store.templates(filter) });
  });

  app.get('/templates/:id', async (c) => {
    const id = idParam(c, 'id');
    const template = id === null ? null : await c.var.store.getTemplate(id);
    if (!template) throw notFound.template();
    return c.json<TemplateResponse>({ template });
  });

  // FR-2.6: the template that fits the gym answers (section 3.2).
  app.get('/plans/suggestion', async (c) => {
    const gym = await c.var.store.getGym();
    if (!gym?.daysPerWeek || !gym.experience || !gym.equipment) {
      throw new ApiFailure(409, 'GYM_ANSWERS_MISSING', 'Answer the gym questions first.');
    }
    const { daysPerWeek, experience, equipment } = gym;
    const pick = suggestPlan({ daysPerWeek, experience, equipment });
    const templates = await c.var.store.templates({ days: pick.daysPerWeek, equipment });
    const template = templates.find((t) => t.split === pick.split && t.level === pick.level);
    if (!template) throw new Error(`No template for ${JSON.stringify(pick)}`);
    return c.json<SuggestionResponse>({ template, fewerDays: pick.fewerDays });
  });

  app.get('/plans/active', async (c) =>
    c.json<PlanResponse>({ plan: await c.var.store.activePlan() }),
  );

  app.post('/plans', async (c) => {
    const { templateId, weekdays } = await readBody(c, newPlanRequestSchema);
    const template = await c.var.store.getTemplate(templateId);
    if (!template) throw notFound.template();
    if (weekdays.length !== template.days.length) {
      throw invalid('weekdays', `This plan has ${template.days.length} days.`);
    }
    await c.var.store.createPlan(templateId, weekdays);
    return c.json<PlanResponse>({ plan: await c.var.store.activePlan() });
  });

  // Only the active plan can be changed; archived ones stay as they were (FR-2.9).
  app.patch('/plans/:id', async (c) => {
    const body = await readBody(c, planRequestSchema);
    const id = idParam(c, 'id');
    const { store } = c.var;
    const plan = await store.activePlan();
    if (id === null || plan?.id !== id) throw notFound.plan();
    if (body.days.some((day) => day.id && !plan.days.some((old) => old.id === day.id))) {
      throw invalid('days', 'This day is not in the plan.');
    }
    const exercises = body.days.flatMap((day) => day.exercises);
    const types = await typesOf(store, exercises);
    if (exercises.some((e) => types.get(e.exerciseId) !== 'timed' && e.repMax > MAX_REPS)) {
      throw invalid('repMax', `At most ${MAX_REPS} reps.`);
    }
    await store.savePlan(id, body);
    return c.json<PlanResponse>({ plan: await store.activePlan() });
  });

  // ---- Workouts --------------------------------------------------------------------------

  // The whole workout in one request, during it, at its end, or when it is corrected later
  // (FR-2.14 to FR-2.21, P2-D-30).
  app.put('/sessions/:id', async (c) => {
    const { today, ...body } = await readBody(c, workoutRequestSchema);
    const id = idParam(c, 'id');
    if (id === null) throw invalid('id', 'Must be a uuid.');
    if (body.date > addDays(today, 1)) {
      throw new ApiFailure(422, 'DATE_TOO_FAR', "You can't log a day after tomorrow.", {
        field: 'date',
      });
    }
    const { store } = c.var;
    const types = await typesOf(store, body.sets);
    const wrong = body.sets.findIndex((set) => !fits(types.get(set.exerciseId), set));
    if (wrong >= 0) throw invalid(`sets.${wrong}`, "The numbers don't fit the exercise.");

    await store.saveWorkout({ id, ...body });
    const workout = await store.getWorkout(id);
    if (!workout) throw new Error('The saved workout is gone');
    return c.json<WorkoutResponse>({ workout });
  });

  app.get('/sessions', async (c) => {
    const { from, to } = readQuery(c, workoutsQuerySchema);
    return c.json<WorkoutsResponse>({ workouts: await c.var.store.workoutsBetween(from, to) });
  });

  app.get('/sessions/:id', async (c) => {
    const id = idParam(c, 'id');
    const workout = id === null ? null : await c.var.store.getWorkout(id);
    if (!workout) throw notFound.workout();
    const progressBefore = await c.var.store.exerciseProgress(workout.startedAt);
    return c.json<WorkoutDetailResponse>({ workout, progressBefore });
  });

  app.delete('/sessions/:id', async (c) => {
    const id = idParam(c, 'id');
    if (id === null || !(await c.var.store.deleteWorkout(id))) throw notFound.workout();
    return c.json<DoneResponse>({ done: true });
  });
}
