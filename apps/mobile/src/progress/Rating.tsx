// A question answered with 1 to 5: tap a step, or slide over the bar. The answer is always also a
// word (NFR-3.9).
import { useEffect, useState } from 'react';
import {
  Dimensions,
  I18nManager,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/Text';
import { fontSize, radius, spacing, themed, touchSize } from '@/theme';

const VALUES = [1, 2, 3, 4, 5] as const;
/** The orange circle at the end of the bar, like the one in the main buttons. */
const KNOB = 36;
const KNOB_SPACE = (touchSize - KNOB) / 2;
export type RatingName = 'energy' | 'sleepQuality' | 'mood';
type Props = { name: RatingName; value: number | null; onChange: (value: number) => void };

export const ratingWord = (value: number) => `progress.ratings.${value as 1}` as const;

export function Rating({ name, value, onChange }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const title = t(`progress.checkIn.${name}`);
  const [slide] = useState(() => createSlide(onChange));
  useEffect(() => slide.update(onChange));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title}>
      <View style={styles.top}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.title}>{value === null ? '' : t(ratingWord(value))}</Text>
      </View>
      <View style={styles.row} {...slide.handlers}>
        {value === null ? null : (
          <View style={[styles.full, { width: `${(value / VALUES.length) * 100}%` }]}>
            <View style={styles.end} />
          </View>
        )}
        {VALUES.map((step) => (
          <Pressable
            key={step}
            accessibilityRole="radio"
            accessibilityLabel={t('progress.checkIn.rate', { title, word: t(ratingWord(step)) })}
            accessibilityState={{ checked: value === step }}
            onPress={() => onChange(step)}
            style={styles.touch}
          >
            {value === null || step > value ? <View style={styles.dot} /> : null}
          </Pressable>
        ))}
      </View>
      <View style={styles.top}>
        <Text style={styles.word}>{t(ratingWord(1))}</Text>
        <Text style={styles.word}>{t(ratingWord(5))}</Text>
      </View>
    </View>
  );
}

/** Sliding to the side over the bar chooses the step under the finger. */
function createSlide(choose: (value: number) => void) {
  let onChoose = choose;
  let width = 0;
  let last = 0;
  const { panHandlers } = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5,
    onPanResponderGrant: () => {
      last = 0;
    },
    onPanResponderMove: (_, { moveX }) => {
      if (width === 0) return;
      // The bar is in the middle of the screen, with the same space on both sides.
      const left = (Dimensions.get('window').width - width) / 2;
      const along = (moveX - left) / width;
      const step = Math.ceil((I18nManager.isRTL ? 1 - along : along) * VALUES.length);
      const next = Math.min(Math.max(step, 1), VALUES.length);
      if (next === last) return;
      last = next;
      onChoose(next);
    },
    onPanResponderTerminationRequest: () => false,
  });
  return {
    handlers: {
      ...panHandlers,
      onLayout: (event: LayoutChangeEvent) => {
        width = event.nativeEvent.layout.width;
      },
    },
    update: (next: (value: number) => void) => {
      onChoose = next;
    },
  };
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    top: { flexDirection: 'row', justifyContent: 'space-between' },
    title: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
    word: { fontSize: fontSize.small, color: colors.textMuted },
    row: {
      flexDirection: 'row',
      marginVertical: spacing.sm,
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
    },
    touch: { flex: 1, height: touchSize, alignItems: 'center', justifyContent: 'center' },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.textMuted },
    full: {
      position: 'absolute',
      height: '100%',
      alignItems: 'flex-end',
      justifyContent: 'center',
      paddingRight: KNOB_SPACE,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
    },
    end: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: colors.accent },
  }),
);
