// Saving an edit from Profile (FR-0.22). If the user set their own calorie target and the change
// gives a new calculated one, the backend saves nothing and asks first (FR-0.17, T-9, D-33): the
// edit screen then shows the question, and the answer resends the same change.
import { createContext, useContext, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ChangeResponse } from '@easyfit/shared';
import { apiErrorKey } from '@/lib/api-errors';
import { useUpdateMe } from '@/lib/queries';

/** The open "replace or keep your own target?" question, for the edit screen to show. */
export type ChangeFlow = {
  ask: { canKeep: boolean } | null;
  replace: () => void;
  keep: () => void;
  cancel: () => void;
};

export const ChangeFlowContext = createContext<ChangeFlow | null>(null);

export function useChangeFlow() {
  return useContext(ChangeFlowContext);
}

/** Back to Profile, or open it if the edit screen was opened directly. */
export function backToProfile() {
  if (router.canGoBack()) router.back();
  else router.replace('/profile');
}

/**
 * `send` saves the values; `confirmReplaceCustom` is left out the first time and is the user's
 * answer after they were asked. A `null` result means the route never asks (gym answers).
 */
export function useChange<Values>(
  send: (values: Values, confirmReplaceCustom?: boolean) => Promise<ChangeResponse | null>,
) {
  const { t } = useTranslation();
  const updateMe = useUpdateMe();
  const [ask, setAsk] = useState<{ values: Values; canKeep: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ values, confirm }: { values: Values; confirm?: boolean }) =>
      send(values, confirm),
    onSuccess: async (result, { values }) => {
      if (result?.needsConfirm) {
        setAsk({ values, canKeep: result.canKeepCustom });
        return;
      }
      setAsk(null);
      await updateMe.refresh(); // Profile and Home show the new answers and target
      backToProfile();
    },
    onError: (e) => setError(t(apiErrorKey(e))),
  });

  function answer(confirm: boolean) {
    if (!ask) return;
    setError(null);
    mutation.mutate({ values: ask.values, confirm });
  }

  const flow: ChangeFlow = {
    ask: ask ? { canKeep: ask.canKeep } : null,
    replace: () => answer(true),
    keep: () => answer(false),
    cancel: () => setAsk(null),
  };

  return {
    flow,
    error,
    busy: mutation.isPending,
    submit: (values: Values) => {
      setError(null);
      setAsk(null);
      mutation.mutate({ values });
    },
  };
}
