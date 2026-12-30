import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { spacing, touchSize, themed } from '@/theme';

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Spoken by screen readers. */
  accessibilityLabel: string;
  children: ReactNode;
  testID?: string;
};

export function Checkbox({ checked, onChange, accessibilityLabel, children, testID }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Pressable
        testID={testID}
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        hitSlop={8}
        style={styles.touch}
      >
        <View style={[styles.box, checked && styles.boxChecked]}>
          {/* The tick is drawn as two borders of a turned box, so it needs no text. */}
          {checked ? <View style={styles.tick} /> : null}
        </View>
      </Pressable>
      <View style={styles.text}>{children}</View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    touch: { width: touchSize, height: touchSize, alignItems: 'center', justifyContent: 'center' },
    box: {
      width: 24,
      height: 24,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
    tick: {
      width: 7,
      height: 13,
      marginTop: -2,
      borderRightWidth: 2.5,
      borderBottomWidth: 2.5,
      borderColor: colors.onPrimary,
      transform: [{ rotate: '45deg' }],
    },
    text: { flex: 1 },
  }),
);
