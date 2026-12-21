// Step 2: units, height and current weight (FR-0.8, FR-0.10). Always saved in metric.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { cmToFeetInches, kgToPounds } from '@easyfit/shared';
import type { UnitSystem } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { TextField } from '@/components/TextField';
import { apiErrorKey } from '@/lib/api-errors';
import { numberText } from '@/lib/numbers';
import { readHeightCm, readWeightKg } from '@/onboarding/measurements';
import { useMe } from '@/lib/queries';
import { StepScreen } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';
import { spacing } from '@/theme';

export default function Body() {
  const { t } = useTranslation();
  const me = useMe().data;
  const savedUnits = me?.profile?.unitSystem ?? 'metric';
  const savedCm = me?.profile?.heightCm ?? null;
  const savedKg = me?.currentWeight?.weightKg ?? null;
  const savedFeetInches = savedCm === null ? null : cmToFeetInches(savedCm);

  const [units, setUnits] = useState<UnitSystem>(savedUnits);
  const [cm, setCm] = useState(numberText(savedCm));
  const [feet, setFeet] = useState(numberText(savedFeetInches?.feet));
  const [inches, setInches] = useState(numberText(savedFeetInches?.inches));
  const [weight, setWeight] = useState(
    numberText(savedKg === null ? null : savedUnits === 'metric' ? savedKg : kgToPounds(savedKg)),
  );
  const [heightError, setHeightError] = useState<string | undefined>();
  const [weightError, setWeightError] = useState<string | undefined>();
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const save = useSaveStep({ onError: (error) => setErrorKey(apiErrorKey(error)) });

  /** Switching units keeps what was typed, converted. */
  function switchUnits(next: UnitSystem) {
    if (next === units) return;
    const heightCm = readHeightCm(units, cm, feet, inches);
    const weightKg = readWeightKg(units, weight);
    if (heightCm !== null) {
      const fi = cmToFeetInches(heightCm);
      setCm(String(heightCm));
      setFeet(String(fi.feet));
      setInches(String(fi.inches));
    }
    if (weightKg !== null) setWeight(String(next === 'metric' ? weightKg : kgToPounds(weightKg)));
    setHeightError(undefined);
    setWeightError(undefined);
    setUnits(next);
  }

  function submit() {
    setErrorKey(null);
    const heightCm = readHeightCm(units, cm, feet, inches);
    const weightKg = readWeightKg(units, weight);
    const metric = units === 'metric';
    setHeightError(
      heightCm === null
        ? t(metric ? 'onboarding.body.heightErrorMetric' : 'onboarding.body.heightErrorImperial')
        : undefined,
    );
    setWeightError(
      weightKg === null
        ? t(metric ? 'onboarding.body.weightErrorMetric' : 'onboarding.body.weightErrorImperial')
        : undefined,
    );
    if (heightCm === null || weightKg === null) return;
    save.mutate({ step: 2, unitSystem: units, heightCm, weightKg });
  }

  return (
    <StepScreen
      step={2}
      title={t('onboarding.body.title')}
      error={errorKey ? t(errorKey) : null}
      onContinue={submit}
      busy={save.isPending}
    >
      <ChoiceGroup<UnitSystem>
        title={t('onboarding.body.units')}
        value={units}
        onChange={switchUnits}
        row
        choices={[
          {
            value: 'metric',
            label: t('onboarding.body.metric'),
            description: t('onboarding.body.metricHint'),
          },
          {
            value: 'imperial',
            label: t('onboarding.body.imperial'),
            description: t('onboarding.body.imperialHint'),
          },
        ]}
      />
      {units === 'metric' ? (
        <TextField
          label={t('onboarding.body.heightCm')}
          value={cm}
          onChangeText={setCm}
          error={heightError}
          keyboardType="decimal-pad"
          maxLength={5}
        />
      ) : (
        <View style={styles.row}>
          <View style={styles.half}>
            <TextField
              label={t('onboarding.body.feet')}
              value={feet}
              onChangeText={setFeet}
              error={heightError}
              keyboardType="number-pad"
              maxLength={1}
            />
          </View>
          <View style={styles.half}>
            <TextField
              label={t('onboarding.body.inches')}
              value={inches}
              onChangeText={setInches}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
        </View>
      )}
      <TextField
        label={t(units === 'metric' ? 'onboarding.body.weightKg' : 'onboarding.body.weightLb')}
        value={weight}
        onChangeText={setWeight}
        error={weightError}
        keyboardType={units === 'metric' ? 'decimal-pad' : 'number-pad'}
        maxLength={5}
      />
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
});
