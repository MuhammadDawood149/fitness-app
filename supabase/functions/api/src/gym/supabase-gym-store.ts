// The real GymStore. Like supabase-store.ts, it always acts as the signed-in user, so RLS
// decides which rows are reachable (NFR-2.6).
import type { SupabaseClient } from '@supabase/supabase-js';
import { bestsOf } from '@easyfit/shared';
import type { Exercise, Plan, PlanExercise, SetNumbers, Template, Workout } from '@easyfit/shared';
import { check } from '../check.ts';
import type { GymStore } from './gym-store.ts';

const EXERCISE_COLUMNS =
  'id, owner_id, name, is_hidden, primary_muscle, secondary_muscles, equipment_levels, type, ' +
  'load_type, how_to, how_to_ur, joint_tags';

interface ExerciseDb {
  id: string;
  owner_id: string | null;
  name: string;
  is_hidden: boolean;
  primary_muscle: Exercise['primaryMuscle'];
  secondary_muscles: Exercise['secondaryMuscles'];
  equipment_levels: Exercise['equipmentLevels'];
  type: Exercise['type'];
  load_type: Exercise['loadType'];
  how_to: string[];
  how_to_ur: string[];
  joint_tags: Exercise['jointTags'];
}

const exerciseFromDb = (row: ExerciseDb): Exercise => ({
  id: row.id,
  name: row.name,
  isCustom: row.owner_id !== null,
  isHidden: row.is_hidden,
  primaryMuscle: row.primary_muscle,
  secondaryMuscles: row.secondary_muscles,
  equipmentLevels: row.equipment_levels,
  type: row.type,
  loadType: row.load_type,
  howTo: row.how_to,
  howToUr: row.how_to_ur,
  jointTags: row.joint_tags,
});

const PLAN_EXERCISE_COLUMNS = 'position, exercise_id, sets, rep_min, rep_max, rest_seconds';

interface PlanExerciseDb {
  position: number;
  exercise_id: string;
  sets: number;
  rep_min: number;
  rep_max: number;
  rest_seconds: number;
}

const inOrder = <T extends { position: number }>(rows: T[]) =>
  [...rows].sort((a, b) => a.position - b.position);

const planExercisesFromDb = (rows: PlanExerciseDb[]): PlanExercise[] =>
  inOrder(rows).map((row) => ({
    exerciseId: row.exercise_id,
    sets: row.sets,
    repMin: row.rep_min,
    repMax: row.rep_max,
    restSeconds: row.rest_seconds,
  }));

const TEMPLATE_COLUMNS = 'id, name, description, split, days_per_week, equipment, level';

interface TemplateDb extends Omit<Template, 'daysPerWeek'> {
  days_per_week: number;
}

const templateFromDb = ({ days_per_week, ...row }: TemplateDb): Template => ({
  ...row,
  daysPerWeek: days_per_week,
});

const SET_COLUMNS = 'id, exercise_id, set_number, weight_kg, reps, seconds, completed_at';
const WORKOUT_COLUMNS =
  'id, plan_day_id, name, session_date, started_at, finished_at, note, feel, ' +
  `session_sets(${SET_COLUMNS})`;

interface SetDb {
  id: string;
  exercise_id: string;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  seconds: number | null;
  completed_at: string;
}

interface WorkoutDb {
  id: string;
  plan_day_id: string | null;
  name: string;
  session_date: string;
  started_at: string;
  finished_at: string | null;
  note: string | null;
  feel: number | null;
  session_sets: SetDb[];
}

const workoutFromDb = (row: WorkoutDb): Workout => ({
  id: row.id,
  planDayId: row.plan_day_id,
  name: row.name,
  date: row.session_date,
  startedAt: row.started_at,
  finishedAt: row.finished_at,
  note: row.note,
  feel: row.feel,
  sets: row.session_sets
    .map((set) => ({
      id: set.id,
      exerciseId: set.exercise_id,
      setNumber: set.set_number,
      weightKg: set.weight_kg,
      reps: set.reps,
      seconds: set.seconds,
      completedAt: set.completed_at,
    }))
    // In the order they were done.
    .sort(
      (a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt) || a.setNumber - b.setNumber,
    ),
});

export function supabaseGymStore(db: SupabaseClient, userId: string): GymStore {
  return {
    async exercises() {
      const rows = check(
        await db.from('exercises').select(EXERCISE_COLUMNS).order('name'),
      ) as unknown as ExerciseDb[];
      return rows.map(exerciseFromDb);
    },

    async exerciseTypes(ids) {
      if (ids.length === 0) return new Map();
      const rows = check(await db.from('exercises').select('id, type').in('id', ids)) as {
        id: string;
        type: Exercise['type'];
      }[];
      return new Map(rows.map((row) => [row.id, row.type]));
    },

    async insertExercise(exercise) {
      const row = check(
        await db
          .from('exercises')
          .insert({
            owner_id: userId,
            name: exercise.name,
            primary_muscle: exercise.primaryMuscle,
            equipment_levels: exercise.equipmentLevels,
            type: exercise.type,
            load_type: exercise.loadType,
          })
          .select(EXERCISE_COLUMNS)
          .single(),
      ) as unknown as ExerciseDb;
      return exerciseFromDb(row);
    },

    async exerciseProgress(before) {
      const rows = check(await db.rpc('exercise_progress', { p_before: before })) as {
        exercise_id: string;
        last_date: string;
        last_sets: SetNumbers[];
        second_last_sets: SetNumbers[];
        best_sets: SetNumbers[];
      }[];
      return rows.map((row) => ({
        exerciseId: row.exercise_id,
        lastDate: row.last_date,
        last: row.last_sets,
        secondLast: row.second_last_sets,
        bests: bestsOf(row.best_sets),
      }));
    },

    async exerciseHistory(id, limit) {
      const rows = check(
        await db
          .from('workout_sessions')
          .select('id, session_date, session_sets!inner(set_number, weight_kg, reps, seconds)')
          .eq('user_id', userId)
          .eq('session_sets.exercise_id', id)
          .not('finished_at', 'is', null)
          .order('started_at', { ascending: false })
          .limit(limit),
      ) as unknown as {
        id: string;
        session_date: string;
        session_sets: Pick<SetDb, 'set_number' | 'weight_kg' | 'reps' | 'seconds'>[];
      }[];
      return rows.map((row) => ({
        sessionId: row.id,
        date: row.session_date,
        sets: row.session_sets
          .sort((a, b) => a.set_number - b.set_number)
          .map((set) => ({ weightKg: set.weight_kg, reps: set.reps, seconds: set.seconds })),
      }));
    },

    async templates({ days, equipment }) {
      let query = db.from('workout_templates').select(TEMPLATE_COLUMNS);
      if (days !== undefined) query = query.eq('days_per_week', days);
      if (equipment !== undefined) query = query.eq('equipment', equipment);
      const rows = check(
        await query.order('days_per_week').order('name').order('level'),
      ) as unknown as TemplateDb[];
      return rows.map(templateFromDb);
    },

    async getTemplate(id) {
      const row = check(
        await db
          .from('workout_templates')
          .select(
            `${TEMPLATE_COLUMNS}, ` +
              `template_days(position, name, template_exercises(${PLAN_EXERCISE_COLUMNS}))`,
          )
          .eq('id', id)
          .maybeSingle(),
      ) as unknown as
        | (TemplateDb & {
            template_days: {
              position: number;
              name: string;
              template_exercises: PlanExerciseDb[];
            }[];
          })
        | null;
      if (!row) return null;
      const { template_days, ...template } = row;
      return {
        ...templateFromDb(template),
        days: inOrder(template_days).map((day) => ({
          name: day.name,
          exercises: planExercisesFromDb(day.template_exercises),
        })),
      };
    },

    async activePlan(): Promise<Plan | null> {
      const row = check(
        await db
          .from('plans')
          .select(
            `id, name, created_at, light_until, plan_days(id, position, name, weekday, plan_exercises(${PLAN_EXERCISE_COLUMNS}))`,
          )
          .eq('user_id', userId)
          .eq('is_active', true)
          .maybeSingle(),
      ) as unknown as {
        id: string;
        name: string;
        created_at: string;
        light_until: string | null;
        plan_days: {
          id: string;
          position: number;
          name: string;
          weekday: number | null;
          plan_exercises: PlanExerciseDb[];
        }[];
      } | null;
      return row
        ? {
            id: row.id,
            name: row.name,
            createdAt: row.created_at,
            lightUntil: row.light_until,
            days: inOrder(row.plan_days).map((day) => ({
              id: day.id,
              name: day.name,
              weekday: day.weekday,
              exercises: planExercisesFromDb(day.plan_exercises),
            })),
          }
        : null;
    },

    async createPlan(templateId, weekdays) {
      check(await db.rpc('create_plan', { p_template_id: templateId, p_weekdays: weekdays }));
    },

    async savePlan(id, plan) {
      const saved: unknown = check(
        await db.rpc('save_plan', {
          p_id: id,
          p_name: plan.name,
          p_days: plan.days.map((day) => ({
            id: day.id ?? null,
            name: day.name,
            weekday: day.weekday,
            exercises: day.exercises.map((exercise) => ({
              exercise_id: exercise.exerciseId,
              sets: exercise.sets,
              rep_min: exercise.repMin,
              rep_max: exercise.repMax,
              rest_seconds: exercise.restSeconds,
            })),
          })),
        }),
      );
      if (saved !== true) throw new Error('The plan was not saved');
    },

    async saveWorkout(workout) {
      check(
        await db.rpc('save_session', {
          p_session: {
            id: workout.id,
            plan_day_id: workout.planDayId,
            name: workout.name,
            session_date: workout.date,
            started_at: workout.startedAt,
            finished_at: workout.finishedAt,
            note: workout.note,
            feel: workout.feel,
          },
          p_sets: workout.sets.map((set) => ({
            id: set.id,
            exercise_id: set.exerciseId,
            set_number: set.setNumber,
            weight_kg: set.weightKg,
            reps: set.reps,
            seconds: set.seconds,
            completed_at: set.completedAt,
          })),
        }),
      );
    },

    async getWorkout(id) {
      const row = check(
        await db
          .from('workout_sessions')
          .select(WORKOUT_COLUMNS)
          .eq('user_id', userId)
          .eq('id', id)
          .maybeSingle(),
      ) as unknown as WorkoutDb | null;
      return row ? workoutFromDb(row) : null;
    },

    async workoutsBetween(from, to) {
      const rows = check(
        await db
          .from('workout_sessions')
          .select(WORKOUT_COLUMNS)
          .eq('user_id', userId)
          .gte('session_date', from)
          .lte('session_date', to)
          .order('session_date', { ascending: false })
          .order('started_at', { ascending: false }),
      ) as unknown as WorkoutDb[];
      return rows.map(workoutFromDb);
    },

    async deleteWorkout(id) {
      const rows = check(
        await db.from('workout_sessions').delete().eq('id', id).eq('user_id', userId).select('id'),
      ) as unknown[];
      return rows.length > 0;
    },
  };
}
