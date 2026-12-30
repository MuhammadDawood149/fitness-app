// A short message at the bottom of the screen with one button, e.g. "Removed" with "Undo".
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Button } from '@/components/Button';
import { fontSize, spacing, themed } from '@/theme';

type Props = { message: string; action: string; onAction: () => void; loading?: boolean };

export function BottomBar({ message, action, onAction, loading }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.bar} accessibilityLiveRegion="polite">
      <Text style={styles.message}>{message}</Text>
      <Button label={action} variant="secondary" onPress={onAction} loading={loading} />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    message: { flex: 1, fontSize: fontSize.body, color: colors.text },
  }),
);
