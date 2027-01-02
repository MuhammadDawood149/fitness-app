// A dark ruler: slide it sideways to change a number by tenths. The buttons next to it do the same.
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { IconButton } from '@/components/IconButton';
import { useTranslation } from 'react-i18next';
import { radius, spacing, themed, useColors } from '@/theme';

/** Points between two marks; one mark is 0.1. */
const GAP = 7;
const HEIGHT = 72;

type Props = {
  label: string;
  value: number;
  /** The value with its unit, for screen readers. */
  text: string;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

export function Ruler({ label, value, text, min, max, onChange }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const start = useRef({ x: 0, value: 0 });

  // Whole tenths, so nothing like 68.70000001 can come out.
  const change = (tenths: number) =>
    onChange(Math.min(max, Math.max(min, Math.round(tenths) / 10)));
  const now = Math.round(value * 10);

  let small = '';
  let large = '';
  const reach = Math.ceil(width / 2 / GAP);
  for (let tenth = now - reach; tenth <= now + reach; tenth++) {
    if (tenth < min * 10 || tenth > max * 10) continue;
    const x = width / 2 + (tenth - now) * GAP;
    if (tenth % 10 === 0) large += `M${x} 0V30`;
    else small += `M${x} 0V${tenth % 5 === 0 ? 20 : 13}`;
  }

  return (
    <View style={styles.row}>
      <IconButton
        icon="minus"
        label={t('gym.editor.less', { label })}
        disabled={value <= min}
        onPress={() => change(now - 1)}
      />
      <View
        testID="ruler"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          change(now + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
        }
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          start.current = { x: e.nativeEvent.pageX, value: now };
        }}
        onResponderMove={(e) =>
          change(start.current.value - (e.nativeEvent.pageX - start.current.x) / GAP)
        }
        style={styles.ruler}
      >
        <Svg width={width} height={HEIGHT} pointerEvents="none">
          <Path d={small} stroke={colors.onBar} strokeWidth={1} opacity={0.5} />
          <Path d={large} stroke={colors.onBar} strokeWidth={1.5} />
          <Path d={`M${width / 2} 0V46`} stroke={colors.accent} strokeWidth={4} />
        </Svg>
      </View>
      <IconButton
        icon="plus"
        label={t('gym.editor.more', { label })}
        disabled={value >= max}
        onPress={() => change(now + 1)}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    // Numbers grow to the right, also in Urdu.
    row: { direction: 'ltr', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    ruler: {
      flex: 1,
      height: HEIGHT,
      overflow: 'hidden',
      borderRadius: radius.md,
      backgroundColor: colors.bar,
    },
  }),
);
