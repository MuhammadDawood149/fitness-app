// Gym data from the backend, and the changes to it. The plan and the exercises are also kept in
// the phone's database, so they show without internet and cost few calls (P2-D-31, P2-D-36).
import { useMemo } from 'react';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CustomExerciseRequest,
  Exercise,
  Gym,
  NewPlanRequest,
  Plan,
  PlanRequest,
} from '@easyfit/shared';
import type { ExerciseList, SavedPlan } from '@/food/phone-copy';
import { api } from '@/lib/api';
import { useMe } from '@/lib/queries';
import { EXERCISES, PLAN, templateKey, TEMPLATES } from './keys';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const loadPlan = async (): Promise<SavedPlan> => ({
  plan: (await api.activePlan()).plan,
  checkedAt: Date.now(),
});
const loadExercises = async (): Promise<ExerciseList> => ({
  exercises: (await api.exercises()).exercises,
  checkedAt: Date.now(),
});

export const useGymAnswers = (): Gym | null => useMe().data?.gym ?? null;

/**
 * Keeps the plan on the phone for Home, asking the backend once a day. Used in the root layout.
 * `ready`: the saved copies were read, so it isn't loaded again each time the app starts.
 */
export function useKeepPlan(ready: boolean) {
  const trains = useGymAnswers()?.trains === true;
  useQuery({ queryKey: PLAN, queryFn: loadPlan, staleTime: DAY, enabled: ready && trains });
}

/** The plan that is on the phone, without asking for it. Undefined: not known (yet). */
export function useKnownPlan(): Plan | null | undefined {
  return useQuery<SavedPlan>({ queryKey: PLAN, queryFn: skipToken }).data?.plan;
}

/** The active plan. The Gym screen looks more often, for changes made on another phone. */
export function useActivePlan(enabled = true) {
  return useQuery({ queryKey: PLAN, queryFn: loadPlan, staleTime: 5 * MINUTE, enabled });
}

/** The exercise library, by id and as a list by name. */
export function useExercises() {
  const query = useQuery({ queryKey: EXERCISES, queryFn: loadExercises, staleTime: DAY });
  const list = query.data?.exercises;
  const byId = useMemo(() => new Map((list ?? []).map((e) => [e.id, e])), [list]);
  return { ...query, list, byId };
}

export function useCreateExercise() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CustomExerciseRequest) => api.createExercise(body),
    onSuccess: ({ exercise }) =>
      client.setQueryData<ExerciseList>(
        EXERCISES,
        (old) => old && { ...old, exercises: insertByName(old.exercises, exercise) },
      ),
  });
}

const insertByName = (list: Exercise[], exercise: Exercise) =>
  [...list, exercise].sort((a, b) => a.name.localeCompare(b.name));

/** All templates: there are few, so the screen filters them itself. */
export function useTemplates() {
  return useQuery({ queryKey: TEMPLATES, queryFn: api.templates, staleTime: DAY });
}

export function useTemplate(id: string) {
  return useQuery({
    queryKey: templateKey(id),
    queryFn: () => api.template(id),
    staleTime: DAY,
  });
}

/** FR-2.6. The gym answers are part of the key, so new answers get a new suggestion. */
export function useSuggestion(gym: Gym | null) {
  const wanted = gym?.planChoice === 'suggest';
  return useQuery({
    queryKey: ['gym', 'suggestion', gym?.daysPerWeek, gym?.experience, gym?.equipment],
    queryFn: api.planSuggestion,
    staleTime: DAY,
    enabled: wanted,
  });
}

function useSetPlan() {
  const client = useQueryClient();
  return ({ plan }: { plan: Plan | null }) =>
    client.setQueryData<SavedPlan>(PLAN, { plan, checkedAt: Date.now() });
}

export function useCreatePlan() {
  const setPlan = useSetPlan();
  return useMutation({
    mutationFn: (body: NewPlanRequest) => api.createPlan(body),
    onSuccess: setPlan,
  });
}

export function useSavePlan() {
  const setPlan = useSetPlan();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PlanRequest }) => api.savePlan(id, body),
    onSuccess: setPlan,
  });
}
