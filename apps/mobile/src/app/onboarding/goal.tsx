// Step 4: goal, pace for lose or gain, and an optional target weight (FR-0.12, FR-0.13).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GoalForm } from '@/forms/GoalForm';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { stepFrame } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

const Frame = stepFrame(4);

export default function GoalStep() {
  const { t } = useTranslation();
  const me = useMe().data;
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  return (
    <GoalForm
      Frame={Frame}
      me={me}
      busy={save.isPending}
      error={errorKey ? t(errorKey) : null}
      onSubmit={(values) => {
        setErrorKey(null);
        save.mutate({ step: 4, ...values });
      }}
    />
  );
}
