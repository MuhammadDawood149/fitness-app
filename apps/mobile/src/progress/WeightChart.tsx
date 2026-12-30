// Every weight as a dot and the trend as a line over a dark hill (FR-3.2). All dots together are
// one shape, so a whole year draws at once (NFR-3.2).
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Path } from 'react-native-svg';
import type { DayWeight } from '@easyfit/shared';
import { Text } from '@/components/Text';
import { formatDay } from '@/lib/format';
import { fontSize, radius, spacing, themed, useColors } from '@/theme';

const HEIGHT = 190;
const EDGE = 12;
/** The hill never gets thinner than this. */
const FOOT = 46;

type Props = {
  /** Oldest first, both with the same days. At least one. */
  weights: readonly DayWeight[];
  trend: readonly DayWeight[];
  from: string;
  to: string;
  formatKg: (kg: number) => string;
  summary: string;
};

export function WeightChart({ weights, trend, from, to, formatKg, summary }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);

  const { dots, line, hill, lowest, highest } = useMemo(() => {
    const all = [...weights, ...trend].map(({ weightKg }) => weightKg);
    const [low, high] = [Math.min(...all), Math.max(...all)];
    const [start, end] = [Date.parse(from), Date.parse(to)];
    const x = (date: string) =>
      EDGE +
      (end === start ? 0.5 : (Date.parse(date) - start) / (end - start)) * (width - 2 * EDGE);
    const y = (kg: number) =>
      EDGE + (high === low ? 0.5 : (high - kg) / (high - low)) * (HEIGHT - FOOT - EDGE);
    const place = ({ date, weightKg }: DayWeight) =>
      `${x(date).toFixed(1)} ${y(weightKg).toFixed(1)}`;
    const top = trend.map(place);
    const [first, last] = [trend[0], trend.at(-1)];
    // The trend stays the same up to both ends of the picture.
    const path =
      first && last
        ? `M0 ${y(first.weightKg).toFixed(1)}L${top.join('L')}L${width} ${y(last.weightKg).toFixed(1)}`
        : '';
    return {
      dots: weights.map((point) => `M${place(point)}h0.01`).join(''),
      line: path,
      hill: `${path}V${HEIGHT}H0Z`,
      lowest: low,
      highest: high,
    };
  }, [weights, trend, from, to, width]);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary}>
      <View style={styles.ends}>
        <Text style={styles.label}>{t('progress.highest', { weight: formatKg(highest) })}</Text>
        {lowest < highest ? (
          <Text style={styles.label}>{t('progress.lowest', { weight: formatKg(lowest) })}</Text>
        ) : null}
      </View>
      <View style={styles.area} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            <Path d={hill} fill={colors.bar} />
            <Path d={line} stroke={colors.accent} strokeWidth={3} fill="none" />
            <Path d={dots} stroke={colors.background} strokeWidth={9} strokeLinecap="round" />
            <Path d={dots} stroke={colors.textMuted} strokeWidth={6} strokeLinecap="round" />
          </Svg>
        ) : null}
      </View>
      <View style={styles.ends}>
        <Text style={styles.label}>{formatDay(from)}</Text>
        <Text style={styles.label}>{formatDay(to)}</Text>
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    area: { height: HEIGHT, overflow: 'hidden', borderRadius: radius.md },
    ends: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
    label: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
