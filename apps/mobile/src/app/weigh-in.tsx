// Logging today's weight: slide the ruler and save (FR-3.1). It starts at the last weight, so it
// takes 2 taps from Home. The 3D body changes along.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UnitSystem } from '@easyfit/shared';
import { setPerson, type BodyWish } from '@/body/stage';
import { Button } from '@/components/Button';
import { useHeroText } from '@/components/Screen';
import { Text } from '@/components/Text';
import { goBack, TitledScreen } from '@/food/TitledScreen';
import { unitText } from '@/gym/set-text';
import { useToday } from '@/lib/dates';
import { formatMacro } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { useSaveChange } from '@/progress/changes';
import { bodyWeightText, inUnits, toKg } from '@/progress/labels';
import { useWeights } from '@/progress/queries';
import { Ruler } from '@/progress/Ruler';

const [MIN_KG, MAX_KG] = [30, 300];
const START_KG = 70;
const STANDING: BodyWish = { x: 292, feetY: 486, size: 238, turn: -0.42 };

export default function WeighIn() {
  const heroText = useHeroText();
  const { t } = useTranslation();
  const me = useMe().data;
  const today = useToday();
  const save = useSaveChange();
  const units: UnitSystem = me?.profile?.unitSystem ?? 'metric';
  const savedKg = me?.currentWeight?.weightKg;
  const last = useWeights().weights.at(-1);
  const lastKg = last?.weightKg ?? savedKg ?? START_KG;
  // Empty until the user changes it, so the last weight can still arrive.
  const [chosen, setChosen] = useState<number | null>(null);
  const shown = chosen ?? inUnits(lastKg, units);
  const kg = chosen === null ? lastKg : toKg(chosen, units);

  useEffect(() => setPerson({ weightKg: kg }), [kg]);
  useEffect(
    () => () => {
      if (savedKg !== undefined) setPerson({ weightKg: savedKg });
    },
    [savedKg],
  );

  const number = formatMacro(shown);
  const unit = unitText(t, units);
  return (
    <TitledScreen
      title={number}
      body={STANDING}
      height={500}
      notes={
        <>
          <Text style={heroText.line}>{t('progress.weighIn.today', { unit })}</Text>
          {last ? (
            <Text style={heroText.small}>
              {t('progress.weighIn.last', { weight: bodyWeightText(t, last.weightKg, units) })}
            </Text>
          ) : null}
        </>
      }
    >
      <Ruler
        label={t('progress.weight')}
        value={shown}
        text={t('gym.summary.weight', { weight: number, unit })}
        min={Math.ceil(inUnits(MIN_KG, units))}
        max={Math.floor(inUnits(MAX_KG, units))}
        onChange={setChosen}
      />
      <Button
        label={t('progress.weighIn.save')}
        onPress={() => {
          const weightKg = Math.round(kg * 10) / 10;
          save({
            kind: 'weight',
            date: today,
            problem: null,
            body: { weightKg, replaceTarget: false },
          });
          goBack();
        }}
      />
    </TitledScreen>
  );
}
