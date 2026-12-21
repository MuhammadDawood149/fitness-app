// Step 6: days per week, experience, equipment, plan choice and optional limits (FR-0.19 to
// FR-0.21). Only for people who said they train at Step 5.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { equipmentSchema, experienceSchema, limitsNoteSchema } from '@easyfit/shared';
import type { Equipment, Experience, PlanChoice } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { TextField } from '@/components/TextField';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { StepScreen } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';

const DAYS = [2, 3, 4, 5, 6] as const;

export default function TrainingDetails() {
  const { t } = useTranslation();
  const gym = useMe().data?.gym;
  const [days, setDays] = useState<number | null>(gym?.daysPerWeek ?? null);
  const [experience, setExperience] = useState<Experience | null>(gym?.experience ?? null);
  const [equipment, setEquipment] = useState<Equipment | null>(gym?.equipment ?? null);
  const [plan, setPlan] = useState<PlanChoice | null>(gym?.planChoice ?? null);
  const [limits, setLimits] = useState(gym?.limitsNote ?? '');
  const [limitsError, setLimitsError] = useState<string | undefined>();
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  const ready = days !== null && experience !== null && equipment !== null && plan !== null;

  function submit() {
    if (days === null || !experience || !equipment || !plan) return;
    setErrorKey(null);
    const note = limitsNoteSchema.safeParse(limits);
    if (!note.success) {
      setLimitsError(t('onboarding.trainingDetails.limitsError'));
      return;
    }
    setLimitsError(undefined);
    save.mutate({
      step: 6,
      daysPerWeek: days,
      experience,
      equipment,
      planChoice: plan,
      limitsNote: note.data === '' ? null : note.data,
    });
  }

  return (
    <StepScreen
      step={6}
      title={t('onboarding.trainingDetails.title')}
      error={errorKey ? t(errorKey) : null}
      canContinue={ready}
      busy={save.isPending}
      onContinue={submit}
    >
      <ChoiceGroup<number>
        title={t('onboarding.trainingDetails.days')}
        value={days}
        onChange={setDays}
        row
        choices={DAYS.map((d) => ({ value: d, label: String(d) }))}
      />
      <ChoiceGroup<Experience>
        title={t('onboarding.trainingDetails.experience')}
        value={experience}
        onChange={setExperience}
        choices={experienceSchema.options.map((value) => ({
          value,
          label: t(`onboarding.trainingDetails.${value}`),
          description: t(`onboarding.trainingDetails.${value}Hint`),
        }))}
      />
      <ChoiceGroup<Equipment>
        title={t('onboarding.trainingDetails.equipment')}
        value={equipment}
        onChange={setEquipment}
        choices={equipmentSchema.options.map((value) => ({
          value,
          label: t(`onboarding.trainingDetails.${value}`),
        }))}
      />
      <ChoiceGroup<PlanChoice>
        title={t('onboarding.trainingDetails.plan')}
        value={plan}
        onChange={setPlan}
        choices={[
          { value: 'template', label: t('onboarding.trainingDetails.template') },
          { value: 'suggest', label: t('onboarding.trainingDetails.suggest') },
        ]}
      />
      <TextField
        label={t('onboarding.trainingDetails.limits')}
        placeholder={t('onboarding.trainingDetails.limitsPlaceholder')}
        value={limits}
        onChangeText={setLimits}
        error={limitsError}
        multiline
        maxLength={500}
      />
    </StepScreen>
  );
}
