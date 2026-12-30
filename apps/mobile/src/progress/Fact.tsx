// A row with a name, a number, and maybe a few words below the name.
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { fontSize, spacing, themed, touchSize } from '@/theme';

export function Fact({ name, note, value }: { name: string; note?: string; value: string }) {
  const styles = useStyles();
  return (
    <View accessible style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.name}>{name}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
      <Text style={styles.value}>{value}</Text>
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
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    text: { flex: 1 },
    name: { fontSize: fontSize.body, color: colors.text },
    note: { fontSize: fontSize.small, color: colors.textMuted },
    value: { flexShrink: 1, fontSize: fontSize.body, fontWeight: '700', color: colors.text },
  }),
);
