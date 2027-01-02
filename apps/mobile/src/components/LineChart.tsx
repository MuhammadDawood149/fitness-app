// A small line chart, drawn with plain Views so that it needs no extra native package. Screen
// readers hear the summary instead of the picture.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { fontSize, radius, spacing, themed } from '@/theme';

const HEIGHT = 140;
const DOT = 8;
const LINE = 2;

type Props = {
  /** From left to right. At least one. */
  points: readonly { x: number; y: number }[];
  formatY: (y: number) => string;
  /** Below the left and right end. */
  from: string;
  to: string;
  summary: string;
};

export function LineChart({ points, formatY, from, to, summary }: Props) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  // Where a value is between the lowest and highest; in the middle if they are the same.
  const part = (value: number, min: number, max: number) =>
    max === min ? 0.5 : (value - min) / (max - min);
  const dots = points.map(({ x, y }) => ({
    left: DOT / 2 + part(x, minX, maxX) * (width - DOT),
    top: DOT / 2 + (1 - part(y, minY, maxY)) * (HEIGHT - DOT),
  }));

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary} style={styles.box}>
      <Text style={styles.label}>{formatY(maxY)}</Text>
      <View style={styles.area} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0
          ? dots.map((dot, i) => {
              const next = dots[i + 1];
              return (
                <View key={i}>
                  {next ? <Line from={dot} to={next} /> : null}
                  <View
                    style={[styles.dot, { left: dot.left - DOT / 2, top: dot.top - DOT / 2 }]}
                  />
                </View>
              );
            })
          : null}
      </View>
      {minY < maxY ? <Text style={styles.label}>{formatY(minY)}</Text> : null}
      <View style={styles.ends}>
        <Text style={styles.label}>{from}</Text>
        <Text style={styles.label}>{to}</Text>
      </View>
    </View>
  );
}

type Place = { left: number; top: number };

/** A thin box around the middle between both points, turned to run from one to the other. */
function Line({ from, to }: { from: Place; to: Place }) {
  const styles = useStyles();
  const across = to.left - from.left;
  const down = to.top - from.top;
  const length = Math.hypot(across, down);
  return (
    <View
      style={[
        styles.line,
        {
          width: length,
          left: (from.left + to.left - length) / 2,
          top: (from.top + to.top - LINE) / 2,
          transform: [{ rotate: `${Math.atan2(down, across)}rad` }],
        },
      ]}
    />
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    // Time runs from left to right, also in Urdu (FR-7.4).
    box: {
      direction: 'ltr',
      gap: spacing.xs,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    area: { height: HEIGHT },
    dot: {
      position: 'absolute',
      width: DOT,
      height: DOT,
      borderRadius: DOT / 2,
      backgroundColor: colors.primary,
    },
    line: { position: 'absolute', height: LINE, backgroundColor: colors.primary },
    ends: { flexDirection: 'row', justifyContent: 'space-between' },
    label: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
