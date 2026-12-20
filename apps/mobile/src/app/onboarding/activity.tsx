// Step 3: activity level, 5 cards with everyday examples (FR-0.11).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { activityLevelSchema } from '@easyfit/shared';
import type { ActivityLevel } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { StepScreen } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

export default function Activity() {
  const { t } = useTranslation();
  const saved = useMe().data?.profile?.activityLevel ?? null;
  const [level, setLevel] = useState<ActivityLevel | null>(saved);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  return (
    <StepScreen
      step={3}
      title={t('onboarding.activity.title')}
      error={errorKey ? t(errorKey) : null}
      canContinue={level !== null}
      busy={save.isPending}
      onContinue={() => {
        if (!level) return;
        setErrorKey(null);
        save.mutate({ step: 3, activityLevel: level });
      }}
    >
      <ChoiceGroup<ActivityLevel>
        title={t('onboarding.activity.hint')}
        value={level}
        onChange={setLevel}
        choices={activityLevelSchema.options.map((value) => ({
          value,
          label: t(`onboarding.activity.${value}`),
          description: t(`onboarding.activity.${value}Example`),
        }))}
      />
    </StepScreen>
  );
}
