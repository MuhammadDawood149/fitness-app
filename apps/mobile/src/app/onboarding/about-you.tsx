// Step 1: name, body type and date of birth (FR-0.8). Under 16 stops here (FR-0.9, D-3).
import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AboutYouForm } from '@/forms/AboutYouForm';
import { ApiError } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { stepFrame } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

const Frame = stepFrame(1);

export default function AboutYou() {
  const { t } = useTranslation();
  const me = useMe().data;
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({
    onError: (error, body) => {
      if (error instanceof ApiError && error.code === 'UNDER_16' && body.step === 1) {
        router.replace({ pathname: '/onboarding/under-16', params: { dob: body.dateOfBirth } });
        return;
      }
      setErrorKey(apiErrorKey(error));
    },
  });

  return (
    <AboutYouForm
      Frame={Frame}
      me={me}
      busy={save.isPending}
      error={errorKey ? t(errorKey) : null}
      onSubmit={(values) => {
        setErrorKey(null);
        save.mutate({ step: 1, ...values });
      }}
    />
  );
}
