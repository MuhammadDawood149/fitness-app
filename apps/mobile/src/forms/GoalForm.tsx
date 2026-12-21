// Goal, pace and an optional target weight (FR-0.12, FR-0.13). Used by onboarding Step 4 and
// Profile.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { kgToPounds } from '@easyfit/shared';
import type { Goal, Pace } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { TextField } from '@/components/TextField';
import { numberText } from '@/lib/numbers';
import { readWeightKg } from '@/onboarding/measurements';
import type { FormProps } from './frame';

export type GoalValues = { goal: Goal; pace: Pace | null; targetWeightKg: number | null };

export function GoalForm({ Frame, me, onSubmit, busy, error }: FormProps<GoalValues>) {
  const { t } = useTranslation();
  const profile = me?.profile;
  const units = profile?.unitSystem ?? 'metric';
  const metric = units === 'metric';
  const savedTarget = profile?.targetWeightKg ?? null;

  const [goal, setGoal] = useState<Goal | null>(profile?.goal ?? null);
  const [pace, setPace] = useState<Pace | null>(profile?.pace ?? null);
  const [target, setTarget] = useState(
    numberText(savedTarget === null ? null : metric ? savedTarget : kgToPounds(savedTarget)),
  );
  const [targetError, setTargetError] = useState<string | undefined>();

  const needsPace = goal === 'lose' || goal === 'gain';
  const ready = goal !== null && (!needsPace || pace !== null);

  function submit() {
    if (!goal) return;
    // The target weight is optional: empty is fine, anything typed must be a real weight.
    const targetWeightKg = target.trim() === '' ? null : readWeightKg(units, target);
    if (target.trim() !== '' && targetWeightKg === null) {
      setTargetError(
        t(metric ? 'onboarding.body.weightErrorMetric' : 'onboarding.body.weightErrorImperial'),
      );
      return;
    }
    setTargetError(undefined);
    onSubmit({ goal, pace: needsPace ? pace : null, targetWeightKg });
  }

  return (
    <Frame
      title={t('onboarding.goal.title')}
      error={error}
      canContinue={ready}
      busy={busy}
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
    </Frame>
  );
}
