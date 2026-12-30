// One set of the workout: its numbers and the button that confirms it (FR-2.14, FR-2.15). A set
// that is done is locked; tapping the button again opens it.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { shownWeight, storedWeight } from '@easyfit/shared';
import type { SetNumbers, UnitSystem } from '@easyfit/shared';
import { numberText, parseDecimal, parseWhole } from '@/lib/numbers';
import { font, fontSize, radius, spacing, workoutTouchSize, themed } from '@/theme';
import { isComplete } from './workout';
import type { SetRow, WorkoutItem } from './workout';

const MAX = { weightKg: 500, reps: 100, seconds: 3600 };

type Props = {
  number: number;
  type: WorkoutItem['type'];
  row: SetRow;
  units: UnitSystem;
  onChange: (change: Partial<SetNumbers>) => void;
  /** Left out when an earlier workout is changed: then there is nothing to confirm. */
  onToggle?: () => void;
};

export function SetLine({ number, type, row, units, onChange, onToggle }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const done = onToggle !== undefined && row.completedAt !== null;
  const ready = done || isComplete(type, row);
  const { weight, amount } = columnTitles(t, type, units);
  const field = (what: string) => t('gym.workout.field', { number, what });

  function changeWeight(text: string) {
    const typed = parseDecimal(text);
    const kg = typed === null ? null : storedWeight(typed, units);
    onChange({ weightKg: kg !== null && kg <= MAX.weightKg ? kg : null });
  }
  function changeAmount(key: 'reps' | 'seconds', text: string) {
    const typed = parseWhole(text);
    onChange({ [key]: typed !== null && typed <= MAX[key] ? typed : null });
  }

  return (
    <View style={styles.row}>
      <Text style={styles.number} accessible={false} importantForAccessibility="no">
        {t('gym.workout.set', { number })}
      </Text>
      {weight ? (
        <NumberField
          label={field(weight)}
          value={row.weightKg === null ? '' : numberText(shownWeight(row.weightKg, units))}
          decimal
          locked={done}
          onChange={changeWeight}
        />
      ) : null}
      <NumberField
        label={field(amount)}
        value={numberText(type === 'timed' ? row.seconds : row.reps)}
        locked={done}
        onChange={(text) => changeAmount(type === 'timed' ? 'seconds' : 'reps', text)}
      />
      {onToggle ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={t('gym.workout.setSpoken', { number })}
          accessibilityState={{ checked: done, disabled: !ready }}
          disabled={!ready}
          onPress={onToggle}
          style={({ pressed }) => [
            styles.check,
            done && styles.checkDone,
            !ready && styles.inactive,
            pressed && styles.pressed,
          ]}
        >
          <View style={[styles.tick, done && styles.tickDone]} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** What is typed, as column titles. Timed exercises have no weight. */
export function columnTitles(t: TFunction, type: WorkoutItem['type'], units: UnitSystem) {
  const unit = t(units === 'metric' ? 'gym.workout.kg' : 'gym.workout.lb');
  let weight: string | null = null;
  if (type === 'weight_reps') weight = t('gym.workout.weight', { unit });
  if (type === 'bodyweight_reps') weight = t('gym.workout.added', { unit });
  return { weight, amount: t(type === 'timed' ? 'gym.workout.seconds' : 'gym.workout.reps') };
}

type FieldProps = {
  label: string;
  value: string;
  decimal?: boolean;
  locked: boolean;
  onChange: (text: string) => void;
};

function NumberField({ label, value, decimal = false, locked, onChange }: FieldProps) {
  const styles = useStyles();
  // While typing, the text stays as it was typed, such as "62." on the way to "62.5".
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <TextInput
      accessibilityLabel={label}
      value={locked ? value : (typed ?? value)}
      editable={!locked}
      onChangeText={(text) => {
        setTyped(text);
        onChange(text);
      }}
      onBlur={() => setTyped(null)}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      selectTextOnFocus
      maxLength={6}
      style={[styles.input, locked && styles.locked]}
    />
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    number: { width: 24, fontSize: fontSize.body, fontWeight: '700', color: colors.textMuted },
    input: {
      flex: 1,
      minWidth: 0,
      minHeight: workoutTouchSize,
      borderRadius: radius.md,
      textAlign: 'center',
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
      backgroundColor: colors.surface,
      fontFamily: font.text,
    },
    locked: { backgroundColor: 'transparent' },
    check: {
      width: workoutTouchSize,
      height: workoutTouchSize,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: colors.primary,
      borderRadius: radius.md,
    },
    checkDone: { backgroundColor: colors.primary },
    inactive: { opacity: 0.35 },
    pressed: { opacity: 0.6 },
    // Two borders of a turned box, so no text character is needed.
    tick: {
      width: 11,
      height: 20,
      marginTop: -5,
      borderRightWidth: 3.5,
      borderBottomWidth: 3.5,
      borderColor: colors.primary,
      transform: [{ rotate: '45deg' }],
    },
    tickDone: { borderColor: colors.onPrimary },
  }),
);
