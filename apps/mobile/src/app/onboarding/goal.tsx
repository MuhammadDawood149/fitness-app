// Step 4: goal, pace for lose or gain, and an optional target weight (FR-0.12, FR-0.13).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { kgToPounds } from '@easyfit/shared';
import type { Goal, Pace } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { TextField } from '@/components/TextField';
import { apiErrorKey } from '@/lib/api-errors';
import { numberText } from '@/lib/numbers';
import { useMe } from '@/lib/queries';
import { readWeightKg } from '@/onboarding/measurements';
import { StepScreen } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

export default function GoalStep() {
  const { t } = useTranslation();
  const profile = useMe().data?.profile;
  const units = profile?.unitSystem ?? 'metric';
  const metric = units === 'metric';
  const savedTarget = profile?.targetWeightKg ?? null;

  const [goal, setGoal] = useState<Goal | null>(profile?.goal ?? null);
  const [pace, setPace] = useState<Pace | null>(profile?.pace ?? null);
  const [target, setTarget] = useState(
    numberText(savedTarget === null ? null : metric ? savedTarget : kgToPounds(savedTarget)),
  );
  const [targetError, setTargetError] = useState<string | undefined>();
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  const needsPace = goal === 'lose' || goal === 'gain';
  const ready = goal !== null && (!needsPace || pace !== null);

  function submit() {
    if (!goal) return;
    setErrorKey(null);
    // The target weight is optional: empty is fine, anything typed must be a real weight.
    const targetWeightKg = target.trim() === '' ? null : readWeightKg(units, target);
    if (target.trim() !== '' && targetWeightKg === null) {
      setTargetError(
        t(metric ? 'onboarding.body.weightErrorMetric' : 'onboarding.body.weightErrorImperial'),
      );
      return;
    }
    setTargetError(undefined);
    save.mutate({ step: 4, goal, pace: needsPace ? pace : null, targetWeightKg });
  }

  return (
    <StepScreen
      step={4}
      title={t('onboarding.goal.title')}
      error={errorKey ? t(errorKey) : null}
      canContinue={ready}
      busy={save.isPending}
      onContinue={submit}
    >
      <ChoiceGroup<Goal>
        title={t('onboarding.goal.title')}
        value={goal}
        onChange={setGoal}
        choices={[
          { value: 'lose', label: t('onboarding.goal.lose') },
          { value: 'maintain', label: t('onboarding.goal.maintain') },
          { value: 'gain', label: t('onboarding.goal.gain') },
        ]}
      />
      {needsPace ? (
        <ChoiceGroup<Pace>
          title={t('onboarding.goal.pace')}
          value={pace}
          onChange={setPace}
          row
          choices={[
            {
              value: 'slow',
              label: t('onboarding.goal.slow'),
              description: t(
                metric ? 'onboarding.goal.slowMetric' : 'onboarding.goal.slowImperial',
              ),
            },
            {
              value: 'steady',
              label: t('onboarding.goal.steady'),
              description: t(
                metric ? 'onboarding.goal.steadyMetric' : 'onboarding.goal.steadyImperial',
              ),
            },
          ]}
        />
      ) : null}
      <TextField
        label={`${t(metric ? 'onboarding.goal.targetWeightKg' : 'onboarding.goal.targetWeightLb')} · ${t('common.optional')}`}
        placeholder={t('onboarding.goal.targetWeightHint')}
        value={target}
        onChangeText={setTarget}
        error={targetError}
        keyboardType={metric ? 'decimal-pad' : 'number-pad'}
        maxLength={5}
      />
    </StepScreen>
  );
}
