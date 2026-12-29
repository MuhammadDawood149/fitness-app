import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, fontSize, radius, spacing, touchSize, workoutTouchSize } from '@/theme';

type Props = {
  label: string;
  /** What screen readers say, when the label alone isn't clear. */
  spokenLabel?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'link' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  /** For use during a workout (NFR-2.4). */
  large?: boolean;
  testID?: string;
};

export function Button({
  label,
  spokenLabel,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  large = false,
  testID,
}: Props) {
  const inactive = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={spokenLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        large && styles.large,
        pressed && variant === 'primary' && styles.primaryPressed,
        pressed && variant !== 'primary' && styles.pressed,
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' || variant === 'danger' ? colors.onPrimary : colors.primary}
        />
      ) : (
        <Text style={[styles.label, styles[`${variant}Label`]]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  large: { minHeight: workoutTouchSize },
  primary: { backgroundColor: colors.primary },
  primaryPressed: { backgroundColor: colors.primaryPressed },
  secondary: { borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.background },
  link: { paddingHorizontal: spacing.sm },
  danger: { backgroundColor: colors.danger },
  pressed: { opacity: 0.6 },
  inactive: { opacity: 0.45 },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  primaryLabel: { color: colors.onPrimary },
  secondaryLabel: { color: colors.text },
  linkLabel: { color: colors.primary },
  dangerLabel: { color: colors.onPrimary },
});
