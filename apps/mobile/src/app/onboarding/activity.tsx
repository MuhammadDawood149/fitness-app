// Step 3: activity level, 5 cards with everyday examples (FR-0.11).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityForm } from '@/forms/ActivityForm';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { stepFrame } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

const Frame = stepFrame(3);

export default function Activity() {
  const { t } = useTranslation();
  const me = useMe().data;
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  return (
    <ActivityForm
      Frame={Frame}
      me={me}
      busy={save.isPending}
      error={errorKey ? t(errorKey) : null}
      onSubmit={(values) => {
        setErrorKey(null);
        save.mutate({ step: 3, ...values });
      }}
    />
  );
}
