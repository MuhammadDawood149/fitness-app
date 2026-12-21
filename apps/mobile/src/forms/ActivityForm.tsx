// Activity level: 5 cards with everyday examples (FR-0.11). Used by onboarding Step 3 and Profile.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { activityLevelSchema } from '@easyfit/shared';
import type { ActivityLevel } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import type { FormProps } from './frame';

export type ActivityValues = { activityLevel: ActivityLevel };

export function ActivityForm({ Frame, me, onSubmit, busy, error }: FormProps<ActivityValues>) {
  const { t } = useTranslation();
  const [level, setLevel] = useState<ActivityLevel | null>(me?.profile?.activityLevel ?? null);

  return (
    <Frame
      title={t('onboarding.activity.title')}
      error={error}
      canContinue={level !== null}
      busy={busy}
      onContinue={() => {
        if (level) onSubmit({ activityLevel: level });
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
    </Frame>
  );
}
