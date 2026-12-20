// A coloured box for an error or a success message. Screen readers announce it when it appears.
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '@/theme';

type Props = { kind: 'error' | 'success'; message: string };

export function Notice({ kind, message }: Props) {
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole={kind === 'error' ? 'alert' : 'text'}
      style={[styles.box, kind === 'error' ? styles.error : styles.success]}
    >
      <Text style={[styles.text, kind === 'error' ? styles.errorText : styles.successText]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, padding: spacing.md },
  error: { backgroundColor: colors.dangerSurface },
  success: { backgroundColor: colors.successSurface },
  text: { fontSize: fontSize.body },
  errorText: { color: colors.danger },
  successText: { color: colors.success },
});
