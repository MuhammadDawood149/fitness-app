// Saves one onboarding step, then opens the next one (FR-0.7: every step is saved as it goes).
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { OnboardingStepRequest } from '@easyfit/shared';
import { api } from '@/lib/api';
import { useUpdateMe } from '@/lib/queries';
import { nextStep, stepPath } from './steps';

type StepBody = OnboardingStepRequest extends infer T
  ? T extends unknown
    ? Omit<T, 'today'>
    : never
  : never;

export function useSaveStep(options: { onError?: (error: unknown, body: StepBody) => void } = {}) {
  const me = useUpdateMe();
  return useMutation({
    mutationFn: (body: StepBody) => api.saveStep(body),
    onSuccess: (result, body) => {
      // Let the next screen open at once, then reload the saved answers in the background.
      me.set((current) => ({
        ...current,
        onboarding: { ...current.onboarding, step: result.onboardingStep },
        gym: body.step === 5 ? { ...(current.gym ?? emptyGym), trains: body.trains } : current.gym,
      }));
      void me.refresh();
      const trains = body.step === 5 ? body.trains : undefined;
      router.push(stepPath(nextStep(body.step, trains)) as never);
    },
    onError: options.onError,
  });
}

const emptyGym = {
  trains: false,
  daysPerWeek: null,
  experience: null,
  equipment: null,
  planChoice: null,
  limitsNote: null,
};
