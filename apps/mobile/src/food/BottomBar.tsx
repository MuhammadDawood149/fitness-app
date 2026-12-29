// A short message at the bottom of the screen with one button, e.g. "Removed" with "Undo".
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { colors, fontSize, spacing } from '@/theme';

type Props = { message: string; action: string; onAction: () => void; loading?: boolean };

export function BottomBar({ message, action, onAction, loading }: Props) {
  return (
    <View style={styles.bar} accessibilityLiveRegion="polite">
      <Text style={styles.message}>{message}</Text>
      <Button label={action} variant="secondary" onPress={onAction} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.successSurface,
  },
  message: { flex: 1, fontSize: fontSize.body, color: colors.text },
});
