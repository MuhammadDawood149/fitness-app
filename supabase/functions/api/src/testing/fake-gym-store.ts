// The gym part of the in-memory stand-in for Supabase. The real queries and functions are tested
// in the database (07_gym and 09_workouts) and over HTTP (integration/api.itest.ts).
import { bestsOf, templateSchema } from '@easyfit/shared';
import type {
  Exercise,
  LoggedSet,
  Plan,
  SetNumbers,
  TemplateResponse,
  Workout,
} from '@easyfit/shared';
import type { AuthUser } from '../deps.ts';
import type { GymStore } from '../gym/gym-store.ts';

export interface GymData {
  plan: Plan | null;
  workouts: Workout[];
}

/** What all users share: exercises (with their owner) and templates. */
export class FakeGym {
  readonly exercises: { ownerId: string | null; exercise: Exercise }[] = [];
  readonly templates: TemplateResponse['template'][] = [];
}

const copy = <T>(value: T): T => structuredClone(value);
const numbers = ({ weightKg, reps, seconds }: LoggedSet): SetNumbers => ({
  weightKg,
  reps,
  seconds,
});

export function fakeGymStore(data: GymData, user: AuthUser, gym: FakeGym): GymStore {
  const visible = () =>
    gym.exercises
      .filter(({ ownerId }) => ownerId === null || ownerId === user.id)
      .map(({ exercise }) => copy(exercise));
  /** Finished workouts with this exercise, newest first. */
  const finished = (exerciseId: string, before: string | null) =>
    data.workouts
      .filter((w) => w.finishedAt && (before === null || w.startedAt < before))
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .map((w) => ({
        sessionId: w.id,
        date: w.date,
        sets: w.sets.filter((set) => set.exerciseId === exerciseId).map(numbers),
      }))
      .filter((w) => w.sets.length > 0);

  return {
    exercises: async () => visible(),
    exerciseTypes: async (ids) =>
      new Map(
        visible()
          .filter((e) => ids.includes(e.id))
          .map((e) => [e.id, e.type]),
      ),
    insertExercise: async (request) => {
      const exercise: Exercise = {
        ...copy(request),
        id: crypto.randomUUID(),
        isCustom: true,
        isHidden: false,
        secondaryMuscles: [],
        howTo: [],
        jointTags: [],
      };
      gym.exercises.push({ ownerId: user.id, exercise });
      return copy(exercise);
    },
    exerciseProgress: async (before) =>
      visible().flatMap(({ id }) => {
        const [last, secondLast, ...older] = finished(id, before);
        if (!last) return [];
        const all = [last, ...(secondLast ? [secondLast] : []), ...older];
        return [
          {
            exerciseId: id,
            lastDate: last.date,
            last: last.sets,
            secondLast: secondLast?.sets ?? [],
            bests: bestsOf(all.flatMap((w) => w.sets)),
          },
        ];
      }),
    exerciseHistory: async (id, limit) => finished(id, null).slice(0, limit),

    templates: async ({ days, equipment }) =>
      gym.templates
        .filter(
          (t) => (!days || t.daysPerWeek === days) && (!equipment || t.equipment === equipment),
        )
        .map((t) => templateSchema.parse(t)), // without the days
    getTemplate: async (id) => copy(gym.templates.find((t) => t.id === id) ?? null),

    activePlan: async () => copy(data.plan),
    createPlan: async (templateId, weekdays) => {
      const template = gym.templates.find((t) => t.id === templateId);
      if (!template) return;
      data.plan = {
        id: crypto.randomUUID(),
        name: template.name,
        createdAt: new Date().toISOString(),
        lightUntil: null,
        days: copy(template.days).map((day, i) => ({
          ...day,
          id: crypto.randomUUID(),
          weekday: weekdays[i] ?? null,
        })),
      };
    },
    savePlan: async (id, plan) => {
      if (data.plan?.id !== id) throw new Error('The plan was not saved');
      data.plan = {
        id,
        name: plan.name,
        createdAt: data.plan.createdAt,
        lightUntil: data.plan.lightUntil,
        days: copy(plan.days).map((day) => ({ ...day, id: day.id ?? crypto.randomUUID() })),
      };
    },

    saveWorkout: async (workout) => {
      const planDayId = data.plan?.days.some((day) => day.id === workout.planDayId)
        ? workout.planDayId
        : null;
      data.workouts = [
        ...data.workouts.filter((w) => w.id !== workout.id),
        copy({ ...workout, planDayId }),
      ];
    },
    getWorkout: async (id) => copy(data.workouts.find((w) => w.id === id) ?? null),
    workoutsBetween: async (from, to) =>
      copy(
        data.workouts
          .filter((w) => w.date >= from && w.date <= to)
          .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
      ),
    deleteWorkout: async (id) => {
      const before = data.workouts.length;
      data.workouts = data.workouts.filter((w) => w.id !== id);
      return data.workouts.length < before;
    },
  };
}
