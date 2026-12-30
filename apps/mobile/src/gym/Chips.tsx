// A row of small choices; exactly one is chosen.
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';

type Props<T> = {
  title: string;
  choices: { value: T; label: string; spokenLabel?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Stay on one line that scrolls sideways, instead of going on to the next line. */
  oneLine?: boolean;
};

export function Chips<T extends string | number | null>({
  title,
  choices,
  value,
  onChange,
  oneLine = false,
}: Props<T>) {
  const styles = useStyles();
  const chips = choices.map((choice) => {
    const selected = choice.value === value;
    return (
      <Pressable
        key={String(choice.value)}
        accessibilityRole="radio"
        accessibilityLabel={choice.spokenLabel ?? choice.label}
        accessibilityState={{ selected, checked: selected }}
        onPress={() => onChange(choice.value)}
        style={({ pressed }) => [
          styles.chip,
          selected && styles.selected,
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.label, selected && styles.labelSelected]}>{choice.label}</Text>
      </Pressable>
    );
  });
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={title}>
      <Text style={styles.title}>{title}</Text>
      {oneLine ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.line}
        >
          {chips}
        </ScrollView>
      ) : (
        <View style={styles.row}>{chips}</View>
      )}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    group: { gap: spacing.sm },
    title: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    line: { gap: spacing.sm },
    chip: {
      minHeight: touchSize,
      minWidth: touchSize,
      paddingHorizontal: spacing.sm + 4,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.pill,
    },
    selected: { borderColor: colors.primary, backgroundColor: colors.surface },
    pressed: { opacity: 0.7 },
    label: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
    labelSelected: { color: colors.text },
  }),
);
