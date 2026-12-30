import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { fontSize, radius, spacing, themed, touchSize, useColors, workoutTouchSize } from '@/theme';

type Props = {
  label: string;
  /** What screen readers say, when the label alone isn't clear. */
  spokenLabel?: string;
  onPress: () => void;
  /** primary: the one main thing to do. It has an arrow in an orange circle. */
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
  const styles = useStyles();
  const colors = useColors();
  const inactive = disabled || loading;
  const primary = variant === 'primary';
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
        large && styles.large,
        styles[variant],
        pressed && primary && styles.primaryPressed,
        pressed && !primary && styles.pressed,
        inactive && styles.inactive,
      ]}
    >
      {loading && !primary ? (
        <ActivityIndicator color={variant === 'danger' ? colors.background : colors.primary} />
      ) : (
        <Text style={[styles.label, styles[`${variant}Label`]]}>{label}</Text>
      )}
      {primary ? (
        <View style={styles.circle}>
          {loading ? <ActivityIndicator color={colors.onAccent} /> : <View style={styles.arrow} />}
        </View>
      ) : null}
    </Pressable>
  );
}

const CIRCLE = 44;

const useStyles = themed((colors) =>
  StyleSheet.create({
    base: {
      minHeight: touchSize,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.xs,
    },
    large: { minHeight: workoutTouchSize },
    primary: {
      minHeight: CIRCLE + 16,
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingRight: spacing.sm,
      backgroundColor: colors.bar,
    },
    primaryPressed: { backgroundColor: colors.barPressed },
    secondary: { backgroundColor: colors.tile },
    link: { paddingHorizontal: spacing.sm },
    danger: { backgroundColor: colors.danger },
    pressed: { opacity: 0.6 },
    inactive: { opacity: 0.45 },
    label: { flexShrink: 1, fontSize: fontSize.body, fontWeight: '600' },
    primaryLabel: { color: colors.onBar },
    secondaryLabel: { color: colors.text, textAlign: 'center' },
    linkLabel: {
      color: colors.text,
      textDecorationLine: 'underline',
      textDecorationColor: colors.accent,
    },
    dangerLabel: { color: colors.background, textAlign: 'center' },
    circle: {
      width: CIRCLE,
      height: CIRCLE,
      borderRadius: CIRCLE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.accent,
    },
    // An arrow drawn with two borders, so no text character is needed.
    arrow: {
      width: 11,
      height: 11,
      marginRight: 4,
      borderTopWidth: 2.5,
      borderRightWidth: 2.5,
      borderColor: colors.onAccent,
      transform: [{ rotate: '45deg' }],
    },
  }),
);
