// Step 2: units, height and current weight (FR-0.8, FR-0.10). Always saved in metric.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BodyForm } from '@/forms/BodyForm';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { stepFrame } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

const Frame = stepFrame(2);

export default function Body() {
  const { t } = useTranslation();
  const me = useMe().data;
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  return (
    <BodyForm
      Frame={Frame}
      me={me}
      busy={save.isPending}
      error={errorKey ? t(errorKey) : null}
      onSubmit={(values) => {
        setErrorKey(null);
        save.mutate({ step: 2, ...values });
      }}
    />
  );
}
