// Training answers (FR-0.18 to FR-0.21). Onboarding Step 6 shows only the details (Step 5 asked
// "do you train?"); Profile shows the question too, and the details only for "yes".
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { equipmentSchema, experienceSchema, limitsNoteSchema } from '@easyfit/shared';
import type { Equipment, Experience, GymDetails, PlanChoice } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { TextField } from '@/components/TextField';

import type { FormProps } from './frame';

const DAYS = [2, 3, 4, 5, 6] as const;

export type TrainingValues = { trains: false } | ({ trains: true } & GymDetails);
type Answer = 'yes' | 'not_yet';

export function TrainingForm({
  Frame,
  me,
  onSubmit,
  busy,
  error,
  askTrains = false,
}: FormProps<TrainingValues> & { askTrains?: boolean }) {
  const { t } = useTranslation();
  const gym = me?.gym;
  const [answer, setAnswer] = useState<Answer>(
    askTrains && gym?.trains === false ? 'not_yet' : 'yes',
  );
  const [days, setDays] = useState<number | null>(gym?.daysPerWeek ?? null);
  const [experience, setExperience] = useState<Experience | null>(gym?.experience ?? null);
  const [equipment, setEquipment] = useState<Equipment | null>(gym?.equipment ?? null);
  const [plan, setPlan] = useState<PlanChoice | null>(gym?.planChoice ?? null);
  const [limits, setLimits] = useState(gym?.limitsNote ?? '');
  const [limitsError, setLimitsError] = useState<string | undefined>();

  const detailsReady = days !== null && experience !== null && equipment !== null && plan !== null;
  const ready = answer === 'not_yet' || detailsReady;

  function submit() {
    if (answer === 'not_yet') {
      onSubmit({ trains: false });
      return;
    }
    if (days === null || !experience || !equipment || !plan) return;
    const note = limitsNoteSchema.safeParse(limits);
    if (!note.success) {
      setLimitsError(t('onboarding.trainingDetails.limitsError'));
      return;
    }
    setLimitsError(undefined);
    onSubmit({
      trains: true,
      daysPerWeek: days,
      experience,
      equipment,
      planChoice: plan,
      limitsNote: note.data === '' ? null : note.data,
    });
  }

  return (
    <Frame
      title={t('onboarding.trainingDetails.title')}
      error={error}
      canContinue={ready}
      busy={busy}
      onContinue={submit}
    >
      {askTrains ? (
        <ChoiceGroup<Answer>
          title={t('onboarding.training.title')}
          value={answer}
          onChange={setAnswer}
          choices={[
            { value: 'yes', label: t('onboarding.training.yes') },
            { value: 'not_yet', label: t('onboarding.training.notYet') },
          ]}
        />
      ) : null}
      {answer === 'yes' ? (
        <>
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
        </>
      ) : null}
    </Frame>
  );
}
