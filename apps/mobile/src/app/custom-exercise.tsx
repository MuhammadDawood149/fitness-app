// Creating your own exercise (FR-2.3). If it was made while editing the plan, it goes right in.
import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { exerciseTypeSchema } from '@easyfit/shared';
import type { Equipment, ExerciseType, LoadType, Muscle } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { TitledScreen } from '@/food/TitledScreen';
import { Chips } from '@/gym/Chips';
import { muscleChoices } from '@/gym/labels';
import { usePick } from '@/gym/pick';
import { useCreateExercise } from '@/gym/queries';
import { apiErrorKey } from '@/lib/api-errors';

/** Something that needs nothing can be done anywhere; dumbbells are also in every gym. */
const FITS: Record<Equipment, Equipment[]> = {
  full_gym: ['full_gym'],
  home_dumbbells: ['full_gym', 'home_dumbbells'],
  bodyweight: ['full_gym', 'home_dumbbells', 'bodyweight'],
};
const LOADS = ['dumbbell', 'barbell', 'machine'] as const;

export default function CustomExercise() {
  const { t } = useTranslation();
  const { pick } = usePick();
  const create = useCreateExercise();
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [needs, setNeeds] = useState<Equipment | null>(null);
  const [type, setType] = useState<ExerciseType | null>(null);
  const [load, setLoad] = useState<LoadType | null>(null);
  const loadType = type === 'weight_reps' ? load : 'bodyweight';
  const ready = name.trim() !== '' && muscle && needs && type && loadType;

  function submit() {
    if (!muscle || !needs || !type || !loadType) return;
    create.mutate(
      { name: name.trim(), primaryMuscle: muscle, equipmentLevels: FITS[needs], type, loadType },
      {
        onSuccess: ({ exercise }) => {
          if (pick) {
            pick(exercise);
            router.dismiss(2); // past the library, back to the day
          } else {
            router.replace({ pathname: '/exercise', params: { exerciseId: exercise.id } });
          }
        },
      },
    );
  }

  return (
    <TitledScreen title={t('gym.custom.title')}>
      <TextField label={t('gym.custom.name')} value={name} onChangeText={setName} maxLength={100} />
      <Chips<Muscle | null>
        title={t('gym.custom.muscle')}
        value={muscle}
        onChange={setMuscle}
        choices={muscleChoices(t)}
      />
      <ChoiceGroup<Equipment>
        title={t('gym.custom.needs')}
        value={needs}
        onChange={setNeeds}
        choices={(['bodyweight', 'home_dumbbells', 'full_gym'] as const).map((value) => ({
          value,
          label: t(`gym.custom.need.${value}`),
        }))}
      />
      <ChoiceGroup<ExerciseType>
        title={t('gym.custom.type')}
        value={type}
        onChange={setType}
        choices={exerciseTypeSchema.options.map((value) => ({
          value,
          label: t(`gym.custom.types.${value}`),
        }))}
      />
      {type === 'weight_reps' ? (
        <ChoiceGroup<LoadType>
          title={t('gym.custom.load')}
          value={load}
          onChange={setLoad}
          choices={LOADS.map((value) => ({ value, label: t(`gym.custom.loads.${value}`) }))}
        />
      ) : null}
      {create.error ? <Notice kind="error" message={t(apiErrorKey(create.error))} /> : null}
      <Button
        label={t('gym.custom.save')}
        onPress={submit}
        disabled={!ready}
        loading={create.isPending}
      />
    </TitledScreen>
  );
}
