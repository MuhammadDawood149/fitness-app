// A question answered with 1 to 5. The answer is always also a word (NFR-3.9).
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/Text';
import { fontSize, spacing, themed, touchSize } from '@/theme';

const VALUES = [1, 2, 3, 4, 5] as const;
export type RatingName = 'energy' | 'sleepQuality' | 'mood';
type Props = { name: RatingName; value: number | null; onChange: (value: number) => void };

export const ratingWord = (value: number) => `progress.ratings.${value as 1}` as const;

export function Rating({ name, value, onChange }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const title = t(`progress.checkIn.${name}`);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title}>
      <View style={styles.top}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.title}>{value === null ? '' : t(ratingWord(value))}</Text>
      </View>
      <View style={styles.row}>
        {VALUES.map((step) => (
          <Pressable
            key={step}
            accessibilityRole="radio"
            accessibilityLabel={t('progress.checkIn.rate', { title, word: t(ratingWord(step)) })}
            accessibilityState={{ checked: value === step }}
            onPress={() => onChange(step)}
            style={styles.touch}
          >
            <View style={[styles.box, value !== null && step <= value && styles.full]} />
          </Pressable>
        ))}
      </View>
      <View style={styles.top}>
        <Text style={styles.end}>{t(ratingWord(1))}</Text>
        <Text style={styles.end}>{t(ratingWord(5))}</Text>
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    top: { flexDirection: 'row', justifyContent: 'space-between' },
    title: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
    end: { fontSize: fontSize.small, color: colors.textMuted },
    row: { flexDirection: 'row', gap: spacing.xs },
    touch: { flex: 1, height: touchSize, justifyContent: 'center' },
    box: { height: 28, borderWidth: 1.5, borderColor: colors.primary },
    full: { backgroundColor: colors.primary },
  }),
);
