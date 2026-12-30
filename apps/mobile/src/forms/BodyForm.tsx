// Units, height and current weight (FR-0.8, FR-0.10). Used by onboarding Step 2 and Profile.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { cmToFeetInches, kgToPounds } from '@easyfit/shared';
import type { UnitSystem } from '@easyfit/shared';
import { setPerson } from '@/body/stage';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { TextField } from '@/components/TextField';
import { numberText } from '@/lib/numbers';
import { readHeightCm, readWeightKg } from '@/onboarding/measurements';
import { spacing } from '@/theme';
import type { FormProps } from './frame';

export type BodyValues = { unitSystem: UnitSystem; heightCm: number; weightKg: number };

export function BodyForm({ Frame, me, onSubmit, busy, error }: FormProps<BodyValues>) {
  const { t } = useTranslation();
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
  // Until the user types in a field, the saved value is used as it is, so showing it in the
  // other unit system and converting back can't change it slightly (D-47).
  const [heightTyped, setHeightTyped] = useState(false);
  const [weightTyped, setWeightTyped] = useState(false);
  const [heightError, setHeightError] = useState<string | undefined>();
  const [weightError, setWeightError] = useState<string | undefined>();

  // The 3D body changes while the user types.
  const shownCm = readHeightCm(units, cm, feet, inches);
  const shownKg = readWeightKg(units, weight);
  useEffect(() => {
    if (shownCm !== null && shownKg !== null) setPerson({ heightCm: shownCm, weightKg: shownKg });
  }, [shownCm, shownKg]);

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
    const heightCm =
      !heightTyped && savedCm !== null ? savedCm : readHeightCm(units, cm, feet, inches);
    const weightKg = !weightTyped && savedKg !== null ? savedKg : readWeightKg(units, weight);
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
    onSubmit({ unitSystem: units, heightCm, weightKg });
  }

  return (
    <Frame title={t('onboarding.body.title')} error={error} onContinue={submit} busy={busy}>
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
          onChangeText={(text) => {
            setCm(text);
            setHeightTyped(true);
          }}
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
              onChangeText={(text) => {
                setFeet(text);
                setHeightTyped(true);
              }}
              error={heightError}
              keyboardType="number-pad"
              maxLength={1}
            />
          </View>
          <View style={styles.half}>
            <TextField
              label={t('onboarding.body.inches')}
              value={inches}
              onChangeText={(text) => {
                setInches(text);
                setHeightTyped(true);
              }}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
        </View>
      )}
      <TextField
        label={t(units === 'metric' ? 'onboarding.body.weightKg' : 'onboarding.body.weightLb')}
        value={weight}
        onChangeText={(text) => {
          setWeight(text);
          setWeightTyped(true);
        }}
        error={weightError}
        keyboardType={units === 'metric' ? 'decimal-pad' : 'number-pad'}
        maxLength={5}
      />
    </Frame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
});
