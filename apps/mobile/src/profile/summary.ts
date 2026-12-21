// The saved answers as short lines for the Profile screen, in the user's own units (T-5).
import type { TFunction } from 'i18next';
import { cmToFeetInches, kgToPounds } from '@easyfit/shared';
import type { MeResponse, Sex, UnitSystem } from '@easyfit/shared';
import { formatDate, formatNumber } from '@/lib/format';

const SEX_KEYS = {
  male: 'onboarding.aboutYou.male',
  female: 'onboarding.aboutYou.female',
  prefer_not_to_say: 'onboarding.aboutYou.preferNot',
} as const satisfies Record<Sex, string>;

export function heightText(t: TFunction, cm: number, units: UnitSystem): string {
  if (units === 'metric') return t('profile.heightCm', { cm: formatNumber(cm) });
  return t('profile.heightFtIn', cmToFeetInches(cm));
}

export function weightText(t: TFunction, kg: number, units: UnitSystem): string {
  if (units === 'metric') return t('profile.weightKg', { kg: formatNumber(kg) });
  return t('profile.weightLb', { lb: formatNumber(kgToPounds(kg)) });
}

/** One line per Profile row. Lines are empty for answers that don't exist yet. */
export function summaryLines(t: TFunction, me: MeResponse) {
  const p = me.profile;
  const units = p?.unitSystem ?? 'metric';
  const gym = me.gym;
  const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(', ');

  return {
    about: p ? join(p.displayName, t(SEX_KEYS[p.sex]), formatDate(p.dateOfBirth)) : '',
    body: join(
      p?.heightCm != null ? heightText(t, p.heightCm, units) : null,
      me.currentWeight ? weightText(t, me.currentWeight.weightKg, units) : null,
    ),
    activity: p?.activityLevel ? t(`onboarding.activity.${p.activityLevel}`) : '',
    goal: p?.goal
      ? join(
          t(`onboarding.goal.${p.goal}`),
          p.pace ? t(`onboarding.goal.${p.pace}`) : null,
          p.targetWeightKg !== null
            ? t('profile.targetWeight', { weight: weightText(t, p.targetWeightKg, units) })
            : null,
        )
      : '',
    training:
      gym?.trains && gym.daysPerWeek && gym.experience && gym.equipment
        ? t('profile.trainingSummary', {
            days: gym.daysPerWeek,
            experience: t(`onboarding.trainingDetails.${gym.experience}`),
            equipment: t(`onboarding.trainingDetails.${gym.equipment}`),
          })
        : t('onboarding.training.notYet'),
    target: me.target
      ? t(me.target.isCustom ? 'profile.targetOwn' : 'profile.targetCalculated', {
          kcal: formatNumber(me.target.kcal),
        })
      : '',
  };
}
