// One option in a list where the user picks one (a radio button that looks like a card).
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing, touchSize } from '@/theme';

type Props = {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** Compact cards sit side by side, e.g. days per week. */
  compact?: boolean;
  testID?: string;
};

export function ChoiceCard({
  label,
  description,
  selected,
  onPress,
  compact = false,
  testID,
}: Props) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        compact && styles.compact,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.text}>
        <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: touchSize,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  compact: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.sm },
  selected: { borderColor: colors.primary, backgroundColor: colors.successSurface },
  pressed: { opacity: 0.7 },
  text: { gap: 2 },
  label: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  labelSelected: { color: colors.success },
  description: { fontSize: fontSize.small, color: colors.textMuted },
});
