// A name with an on/off switch.
import { StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/components/Text';
import { fontSize, spacing, themed, touchSize, useColors } from '@/theme';

type Props = {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
};

export function SwitchRow({ label, value, disabled = false, onChange }: Props) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: {
      minHeight: touchSize + 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    label: { flex: 1, fontSize: fontSize.body, color: colors.text },
  }),
);
