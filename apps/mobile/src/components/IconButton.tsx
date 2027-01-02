// A round button with a small drawn icon. The label is only heard, by screen readers (NFR-1.10).
import { ActivityIndicator, I18nManager, Pressable, StyleSheet, View } from 'react-native';
import { radius, touchSize, themed, useColors } from '@/theme';

type Props = {
  icon: 'left' | 'right' | 'up' | 'down' | 'plus' | 'minus';
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

export function IconButton({ icon, label, onPress, disabled = false, loading = false }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      {!loading && icon !== 'plus' && icon !== 'minus' ? (
        <View style={[styles.chevron, styles[icon]]} />
      ) : null}
      {!loading && (icon === 'plus' || icon === 'minus') ? (
        <View style={styles.cross}>
          <View style={styles.bar} />
          {icon === 'plus' ? <View style={[styles.bar, styles.upright]} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    button: {
      width: touchSize,
      height: touchSize,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.tile,
    },
    pressed: { opacity: 0.6 },
    disabled: { opacity: 0.3 },
    // Arrows are two borders of a turned box, so no text character is needed. From
    // right to left, Android swaps their left and right, and they turn the other way.
    chevron: { width: 11, height: 11, borderColor: colors.text },
    left: {
      borderLeftWidth: 2.5,
      borderBottomWidth: 2.5,
      marginLeft: 4,
      transform: [{ rotate: I18nManager.isRTL ? '-45deg' : '45deg' }],
    },
    right: {
      borderRightWidth: 2.5,
      borderTopWidth: 2.5,
      marginRight: 4,
      transform: [{ rotate: I18nManager.isRTL ? '-45deg' : '45deg' }],
    },
    up: {
      borderLeftWidth: 2.5,
      borderTopWidth: 2.5,
      marginTop: 4,
      transform: [{ rotate: I18nManager.isRTL ? '-45deg' : '45deg' }],
    },
    down: {
      borderRightWidth: 2.5,
      borderBottomWidth: 2.5,
      marginBottom: 4,
      transform: [{ rotate: I18nManager.isRTL ? '-45deg' : '45deg' }],
    },
    cross: { width: 16, height: 16, justifyContent: 'center' },
    bar: { position: 'absolute', width: 16, height: 2.5, backgroundColor: colors.primary },
    upright: { transform: [{ rotate: '90deg' }] },
  }),
);
