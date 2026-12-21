// Step 5: "Do you train or plan to?" (FR-0.18). "Not yet" skips Step 6.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { StepScreen } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

type Answer = 'yes' | 'not_yet';

export default function Training() {
  const { t } = useTranslation();
  const me = useMe().data;
  // Only show a saved answer once Step 5 has actually been answered.
  const saved: Answer | null =
    me && me.onboarding.step > 5 && me.gym ? (me.gym.trains ? 'yes' : 'not_yet') : null;
  const [answer, setAnswer] = useState<Answer | null>(saved);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  return (
    <StepScreen
      step={5}
      title={t('onboarding.training.title')}
      error={errorKey ? t(errorKey) : null}
      canContinue={answer !== null}
      busy={save.isPending}
      onContinue={() => {
        if (!answer) return;
        setErrorKey(null);
        save.mutate({ step: 5, trains: answer === 'yes' });
      }}
    >
      <ChoiceGroup<Answer>
        title={t('onboarding.training.hint')}
        value={answer}
        onChange={setAnswer}
        choices={[
          {
            value: 'yes',
            label: t('onboarding.training.yes'),
            description: t('onboarding.training.yesHint'),
          },
          {
            value: 'not_yet',
            label: t('onboarding.training.notYet'),
            description: t('onboarding.training.notYetHint'),
          },
        ]}
      />
    </StepScreen>
  );
}
