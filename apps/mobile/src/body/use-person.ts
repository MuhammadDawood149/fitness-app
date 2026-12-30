import { useEffect } from 'react';
import type { Sex } from '@easyfit/shared';
import { useMe } from '@/lib/queries';
import { setPerson } from './stage';

export const womanFor = (sex: Sex) => ({ female: 1, male: 0, prefer_not_to_say: 0.5 })[sex];

/** Gives the 3D body the user's height, weight and sex, as far as they are known. */
export function usePersonOnStage() {
  const me = useMe().data;
  const sex = me?.profile?.sex;
  const heightCm = me?.profile?.heightCm;
  const weightKg = me?.currentWeight?.weightKg;
  useEffect(() => {
    setPerson({
      ...(sex && { woman: womanFor(sex) }),
      ...(heightCm && { heightCm }),
      ...(weightKg && { weightKg }),
    });
  }, [sex, heightCm, weightKg]);
}
