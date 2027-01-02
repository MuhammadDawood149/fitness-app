// The main screens, always at the bottom: Food, Gym, Body and You. The bar is one dark shape with a
// liquid neck before the last button.
import { I18nManager, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/Text';
import { fontSize, radius, spacing, themed, touchSize, useColors } from '@/theme';

type Tab = 'home' | 'gym' | 'progress' | 'profile';

const ICONS: Record<Tab, string> = {
  home: 'M3 11h18c0 5-3.500 8-9 8s-9-3-9-8zM9 4c-1.500 1.500 1.500 2.500 0 4M14 4c-1.500 1.500 1.500 2.500 0 4',
  gym: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  progress: 'M4 20h16M5 15l4-4 4 3 6-8',
  profile: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4.500 21c.5-4.500 3.500-6 7.500-6s7 1.500 7.500 6',
};
// Home stays open below the others, so the phone's Back button goes to Home.
const OPEN: Record<Tab, () => void> = {
  home: () => router.dismissTo('/home'),
  gym: () => router.navigate('/gym'),
  progress: () => router.navigate('/progress'),
  profile: () => router.navigate('/profile'),
};
const MAIN = ['home', 'gym', 'progress'] as const;
const LAST = ['profile'] as const;
const HEIGHT = 64;
/** From the start of the neck to the end of the bar. */
const END = 96;

/** Two round shapes that melt together. */
const barShape = (w: number) => {
  const n = w - END;
  return (
    `M32 0H${n}C${n + 18} 0 ${n + 16} 13 ${n + 28} 13S${n + 38} 0 ${n + 58} 0H${w - 32}` +
    `A32 32 0 0 1 ${w - 32} 64H${n + 58}C${n + 38} 64 ${n + 40} 51 ${n + 28} 51` +
    `S${n + 18} 64 ${n} 64H32A32 32 0 0 1 32 0Z`
  );
};

export function TabBar({ current }: { current: Tab }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const width = useWindowDimensions().width - 2 * spacing.lg;

  const tab = (key: Tab) => {
    const selected = key === current;
    return (
      <Pressable
        key={key}
        accessibilityRole="tab"
        accessibilityLabel={t(`tabs.${key}`)}
        accessibilityState={{ selected }}
        onPress={selected ? undefined : OPEN[key]}
        style={({ pressed }) => [
          styles.tab,
          selected && styles.selected,
          pressed && !selected && styles.pressed,
        ]}
      >
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path
            d={ICONS[key]}
            fill="none"
            stroke={selected ? colors.bar : colors.onBar}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
        {selected && key !== 'profile' ? (
          <Text style={styles.label} maxFontSizeMultiplier={1.3}>
            {t(`tabs.${key}`)}
          </Text>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.bar} accessibilityRole="tablist">
      <Svg style={styles.shape} width={width} height={HEIGHT}>
        <Path d={barShape(width)} fill={colors.bar} />
      </Svg>
      <View style={styles.main}>{MAIN.map(tab)}</View>
      {LAST.map(tab)}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    bar: {
      height: HEIGHT,
      marginHorizontal: spacing.lg,
      marginVertical: spacing.sm,
      paddingHorizontal: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    shape: {
      position: 'absolute',
      left: 0,
      top: 0,
      transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }],
    },
    main: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'space-around',
      marginRight: END - touchSize - spacing.sm,
    },
    tab: {
      minWidth: touchSize,
      minHeight: touchSize,
      paddingHorizontal: spacing.md - 4,
      flexDirection: 'row',
      gap: spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.pill,
    },
    selected: { backgroundColor: colors.onBar },
    pressed: { opacity: 0.6 },
    label: { fontSize: fontSize.small, fontWeight: '600', color: colors.bar },
  }),
);
