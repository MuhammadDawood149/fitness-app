// The choices for muscles, with their names, used by the library and the custom exercise form.
import type { TFunction } from 'i18next';
import { muscleSchema } from '@easyfit/shared';

export const muscleChoices = (t: TFunction) =>
  muscleSchema.options.map((value) => ({ value, label: t(`gym.muscles.${value}`) }));
