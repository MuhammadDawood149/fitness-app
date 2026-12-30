// A number that is changed with minus and plus, such as "Sets  3".
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@/components/IconButton';
import { fontSize, spacing, themed } from '@/theme';

type Props = {
  label: string;
  value: number;
  /** The value as text, if it isn't just the number: "90 s". */
  text?: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
};

export function Stepper({ label, value, text, min, max, step = 1, onChange }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const shown = text ?? String(value);
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <IconButton
        icon="minus"
        label={t('gym.editor.less', { label })}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - step))}
      />
      <Text
        style={styles.value}
        accessibilityLabel={t('gym.editor.value', { label, value: shown })}
        accessibilityLiveRegion="polite"
      >
        {shown}
      </Text>
      <IconButton
        icon="plus"
        label={t('gym.editor.more', { label })}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + step))}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    label: { flex: 1, fontSize: fontSize.body, color: colors.text },
    value: {
      minWidth: 52,
      textAlign: 'center',
      fontSize: fontSize.body,
      fontWeight: '700',
      color: colors.text,
    },
  }),
);
