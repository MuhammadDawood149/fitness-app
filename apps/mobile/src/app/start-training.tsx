// The gym questions for someone who answered "Not yet" during onboarding (FR-2.25). Then on to
// choosing a plan.
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TrainingForm } from '@/forms/TrainingForm';
import type { TrainingValues } from '@/forms/TrainingForm';
import { api } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe, useUpdateMe } from '@/lib/queries';
import { EditScreen } from '@/profile/EditScreen';

export default function StartTraining() {
  const { t } = useTranslation();
  const me = useMe().data;
  const updateMe = useUpdateMe();
  const save = useMutation({
    mutationFn: (values: TrainingValues) => api.saveGym(values),
    onSuccess: async () => {
      await updateMe.refresh();
      router.replace('/choose-plan');
    },
  });
  return (
    <TrainingForm
      Frame={EditScreen}
      me={me}
      busy={save.isPending}
      error={save.error ? t(apiErrorKey(save.error)) : null}
      onSubmit={(values) => save.mutate(values)}
    />
  );
}
