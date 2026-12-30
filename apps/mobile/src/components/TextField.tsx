import { StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/Text';
import type { TextInputProps } from 'react-native';
import { font, fontSize, radius, spacing, themed, useColors } from '@/theme';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Help shown under the box. Long text goes here, not in placeholder, which can't wrap. */
  hint?: string;
  error?: string;
};

export function TextField({ label, hint, error, ...input }: Props) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, error ? styles.inputError : null]}
        {...input}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    wrap: { gap: spacing.xs },
    label: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
    input: {
      minHeight: 60,
      borderWidth: 2,
      borderColor: colors.surface,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      fontSize: fontSize.body,
      color: colors.text,
      backgroundColor: colors.surface,
      fontFamily: font.text,
    },
    inputError: { borderColor: colors.danger },
    hint: { fontSize: fontSize.small, color: colors.textMuted },
    error: { fontSize: fontSize.small, color: colors.danger },
  }),
);
