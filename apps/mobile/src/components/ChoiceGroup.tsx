// A titled set of ChoiceCards where exactly one can be picked.
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { ChoiceCard } from './ChoiceCard';
import { fontSize, spacing, themed } from '@/theme';

export type Choice<T extends string | number> = { value: T; label: string; description?: string };

type Props<T extends string | number> = {
  title: string;
  hint?: string;
  choices: Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Lay the options out in one row (for short labels). */
  row?: boolean;
};

export function ChoiceGroup<T extends string | number>({
  title,
  hint,
  choices,
  value,
  onChange,
  row = false,
}: Props<T>) {
  const styles = useStyles();
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={title}>
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <View style={[styles.options, row && styles.row]}>
        {choices.map((choice) => (
          <ChoiceCard
            key={String(choice.value)}
            label={choice.label}
            description={choice.description}
            selected={value === choice.value}
            onPress={() => onChange(choice.value)}
            compact={row}
          />
        ))}
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    group: { gap: spacing.sm },
    title: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
    hint: { fontSize: fontSize.small, color: colors.textMuted, marginTop: -spacing.xs },
    options: { gap: spacing.sm },
    row: { flexDirection: 'row' },
  }),
);
