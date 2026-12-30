// Adding or changing the measurements of one day, in cm or inches (FR-3.5).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { measures } from '@easyfit/shared';
import type { Measure, Measurement, UnitSystem } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { DateBar } from '@/food/DateBar';
import { goBack, TitledScreen } from '@/food/TitledScreen';
import { useToday } from '@/lib/dates';
import { numberText, parseDecimal } from '@/lib/numbers';
import { useMe } from '@/lib/queries';
import { useSaveChange } from '@/progress/changes';
import { lengthIn, lengthText, lengthToCm } from '@/progress/labels';
import { useMeasurements } from '@/progress/queries';

const [MIN_CM, MAX_CM] = [10, 250];
const NOTHING = { waist: null, hips: null, chest: null, neck: null, arm: null, thigh: null };

export default function Measure() {
  const { t } = useTranslation();
  const today = useToday();
  const [date, setDate] = useState(today);
  const saved = useMeasurements().measurements.find((row) => row.date === date);
  return (
    <TitledScreen title={t('progress.measurements.add')}>
      <DateBar date={date} today={today} latest={today} onChange={setDate} />
      <Text>{t('progress.measurements.how')}</Text>
      <Form key={`${date} ${saved ? 'saved' : 'new'}`} date={date} saved={saved} />
    </TitledScreen>
  );
}

function Form({ date, saved }: { date: string; saved: Measurement | undefined }) {
  const { t } = useTranslation();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const save = useSaveChange();
  const before = saved ?? NOTHING;
  // Only what the user typed, so a saved length can't change by converting it (D-47).
  const [typed, setTyped] = useState<Partial<Record<Measure, string>>>({});
  const [wrong, setWrong] = useState<Measure[]>([]);

  function submit() {
    const values = { ...before };
    const errors: Measure[] = [];
    for (const measure of measures) {
      const text = typed[measure]?.trim();
      if (text === undefined) continue;
      const number = text === '' ? null : parseDecimal(text);
      // To 1 decimal, also in cm.
      const cm = number === null ? null : Math.round(lengthToCm(number, units) * 10) / 10;
      values[measure] = cm;
      if (text !== '' && (cm === null || cm < MIN_CM || cm > MAX_CM)) errors.push(measure);
    }
    setWrong(errors);
    if (errors.length > 0 || measures.every((measure) => values[measure] === null)) return;
    save({ kind: 'measurement', date, problem: null, body: { ...values, date } });
    goBack();
  }

  const filled = measures.some((measure) => (typed[measure] ?? before[measure] ?? '') !== '');
  return (
    <>
      {measures.map((measure) => {
        const cm = before[measure];
        return (
          <TextField
            key={measure}
            label={t(units === 'metric' ? 'progress.nameCm' : 'progress.nameIn', {
              name: t(`progress.measures.${measure}`),
            })}
            value={typed[measure] ?? numberText(cm === null ? null : lengthIn(cm, units))}
            onChangeText={(text) => setTyped({ ...typed, [measure]: text })}
            error={
              wrong.includes(measure)
                ? t('progress.measurements.error', {
                    min: lengthText(t, MIN_CM, units),
                    max: lengthText(t, MAX_CM, units),
                  })
                : undefined
            }
            keyboardType="decimal-pad"
            maxLength={5}
          />
        );
      })}
      <Button label={t('progress.measurements.save')} disabled={!filled} onPress={submit} />
    </>
  );
}
