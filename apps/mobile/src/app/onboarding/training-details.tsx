// Step 6: days per week, experience, equipment, plan choice and optional limits (FR-0.19 to
// FR-0.21). Only for people who said they train at Step 5.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TrainingForm } from '@/forms/TrainingForm';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { stepFrame } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

const Frame = stepFrame(6);

export default function TrainingDetails() {
  const { t } = useTranslation();
  const me = useMe().data;
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  return (
    <TrainingForm
      Frame={Frame}
      me={me}
      busy={save.isPending}
      error={errorKey ? t(errorKey) : null}
      onSubmit={(values) => {
        if (!values.trains) return; // Step 6 shows only the details, so this is always "yes"
        setErrorKey(null);
        save.mutate({
          step: 6,
          daysPerWeek: values.daysPerWeek,
          experience: values.experience,
          equipment: values.equipment,
          planChoice: values.planChoice,
          limitsNote: values.limitsNote,
        });
      }}
    />
  );
}
