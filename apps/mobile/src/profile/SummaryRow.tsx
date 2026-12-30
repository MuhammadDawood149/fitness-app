// One row on the Profile screen: what it is, the saved answer, and a tap to edit it.
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { fontSize, spacing, touchSize, themed } from '@/theme';

type Props = { label: string; value: string; onPress: () => void };

export function SummaryRow({ label, value, onPress }: Props) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={value}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
      <View style={styles.chevron} />
    </Pressable>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: {
      minHeight: touchSize + 16,
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      gap: spacing.md,
    },
    pressed: { opacity: 0.6 },
    text: { flex: 1, gap: 2 },
    label: { fontSize: fontSize.small, color: colors.textMuted, fontWeight: '600' },
    value: { fontSize: fontSize.body, color: colors.text },
    // A ">" drawn with two borders, so no text character is needed.
    chevron: {
      width: 9,
      height: 9,
      borderTopWidth: 2,
      borderRightWidth: 2,
      borderColor: colors.textMuted,
      transform: [{ rotate: '45deg' }],
    },
  }),
);
