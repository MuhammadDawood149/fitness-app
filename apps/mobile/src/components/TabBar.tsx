// The two main screens, always at the bottom of both: Home (food) and Gym.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, fontSize, radius, spacing, touchSize } from '@/theme';

export function TabBar({ current }: { current: 'home' | 'gym' }) {
  const { t } = useTranslation();
  // Home stays open below Gym, so the phone's Back button on Gym goes to Home.
  const tabs = [
    { key: 'home', open: () => router.dismissTo('/home') },
    { key: 'gym', open: () => router.push('/gym') },
  ] as const;
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {tabs.map(({ key, open }) => {
        const selected = key === current;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={t(`tabs.${key}`)}
            accessibilityState={{ selected }}
            onPress={selected ? undefined : open}
            style={({ pressed }) => [
              styles.tab,
              selected && styles.selected,
              pressed && !selected && styles.pressed,
            ]}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>{t(`tabs.${key}`)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  tab: {
    flex: 1,
    minHeight: touchSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  selected: { backgroundColor: colors.successSurface },
  pressed: { opacity: 0.6 },
  label: { fontSize: fontSize.body, fontWeight: '600', color: colors.textMuted },
  labelSelected: { color: colors.success },
});
