// A group of small choices; any number of them can be on.
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { fontSize, radius, spacing, themed, touchSize } from '@/theme';

type Props<T extends string> = {
  title: string;
  choices: readonly { value: T; label: string }[];
  chosen: readonly T[];
  onToggle: (value: T) => void;
};

export function ToggleChips<T extends string>({ title, choices, chosen, onToggle }: Props<T>) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.row}>
        {choices.map(({ value, label }) => {
          const on = chosen.includes(value);
          return (
            <Pressable
              key={value}
              accessibilityRole="checkbox"
              accessibilityLabel={label}
              accessibilityState={{ checked: on }}
              onPress={() => onToggle(value)}
              style={({ pressed }) => [styles.chip, on && styles.on, pressed && styles.pressed]}
            >
              <Text style={[styles.label, on && styles.labelOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    group: { gap: spacing.sm },
    title: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: {
      minHeight: touchSize,
      paddingHorizontal: spacing.md,
      justifyContent: 'center',
      borderRadius: radius.pill,
      backgroundColor: colors.tile,
    },
    on: { backgroundColor: colors.primary },
    pressed: { opacity: 0.7 },
    label: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
    labelOn: { color: colors.onPrimary },
  }),
);
