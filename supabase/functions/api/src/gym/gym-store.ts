// What the gym routes need from the database (Phase 2). Part of `Store` in deps.ts.
import type {
  CustomExerciseRequest,
  Exercise,
  ExerciseHistoryResponse,
  ExerciseProgress,
  Plan,
  PlanRequest,
  Template,
  TemplateResponse,
  TemplatesQuery,
  Workout,
} from '@easyfit/shared';

export interface GymStore {
  /** System exercises and the user's own, by name, also hidden ones. */
  exercises(): Promise<Exercise[]>;
  /** The type of these exercises. Ones the user can't see are left out. */
  exerciseTypes(ids: string[]): Promise<Map<string, Exercise['type']>>;
  insertExercise(exercise: CustomExerciseRequest): Promise<Exercise>;
  /** What the user did so far, only counting workouts that started before `before`, if given. */
  exerciseProgress(before: string | null): Promise<ExerciseProgress[]>;
  /** The newest finished workouts with this exercise. */
  exerciseHistory(id: string, limit: number): Promise<ExerciseHistoryResponse['workouts']>;

  templates(filter: TemplatesQuery): Promise<Template[]>;
  getTemplate(id: string): Promise<TemplateResponse['template'] | null>;

  activePlan(): Promise<Plan | null>;
  /** Copies the template into a new active plan and archives the old one (FR-2.7, FR-2.9). */
  createPlan(templateId: string, weekdays: number[]): Promise<void>;
  /** Replaces the active plan's days and exercises, all or nothing (FR-2.8). */
  savePlan(id: string, plan: PlanRequest): Promise<void>;

  /** Saves a workout with all its sets, all or nothing. */
  saveWorkout(workout: Workout): Promise<void>;
  getWorkout(id: string): Promise<Workout | null>;
  /** Workouts from one date to another, both included, newest first. */
  workoutsBetween(from: string, to: string): Promise<Workout[]>;
  /** False if there is no such workout. */
  deleteWorkout(id: string): Promise<boolean>;
}
