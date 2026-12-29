// Calories and macros eaten against the day's target (FR-1.23, FR-1.24). Going over is shown in
// the same neutral colour as everything else, as a plain number (FR-1.26).
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Nutrients } from '@easyfit/shared';
import { formatMacro, formatNumber } from '@/lib/format';
import { colors, fontSize, radius, spacing } from '@/theme';

const MACROS = [
  { label: 'onboarding.targets.protein', field: 'proteinG' },
  { label: 'onboarding.targets.carbs', field: 'carbsG' },
  { label: 'onboarding.targets.fat', field: 'fatG' },
] as const;

type Props = {
  /** Empty while the day is still loading. */
  eaten: Nutrients | null;
  target: Nutrients;
  /** Notes about the target. */
  children?: ReactNode;
};

function Bar({ part }: { part: number }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(1, part) * 100}%` }]} />
    </View>
  );
}

export function DaySummary({ eaten, target, children }: Props) {
  const { t } = useTranslation();
  const left = eaten ? target.kcal - eaten.kcal : null;
  return (
    <View style={styles.card}>
      <View style={styles.kcalRow}>
        <View style={styles.side}>
          <Text style={styles.number}>
            {eaten ? t('day.kcal', { kcal: formatNumber(eaten.kcal) }) : ' '}
          </Text>
          <Text style={styles.caption}>{t('home.eaten')}</Text>
        </View>
        <View style={styles.middle}>
          <Text style={styles.left}>{left === null ? ' ' : formatNumber(Math.abs(left))}</Text>
          <Text style={styles.caption}>
            {t(left !== null && left < 0 ? 'home.over' : 'home.left')}
          </Text>
        </View>
        <View style={styles.side}>
          <Text style={styles.number}>{t('day.kcal', { kcal: formatNumber(target.kcal) })}</Text>
          <Text style={styles.caption}>{t('home.target')}</Text>
        </View>
      </View>
      <Bar part={eaten ? eaten.kcal / target.kcal : 0} />
      <View style={styles.macros}>
        {MACROS.map(({ label, field }) => {
          const value = formatMacro(eaten?.[field] ?? 0);
          const goal = formatMacro(target[field]);
          return (
            <View
              key={field}
              style={styles.macro}
              accessible
              accessibilityLabel={t('home.macroSpoken', {
                name: t(label),
                eaten: value,
                target: goal,
              })}
            >
              <Text style={styles.macroLabel}>{t(label)}</Text>
              <Bar part={eaten && target[field] > 0 ? eaten[field] / target[field] : 0} />
              <Text style={styles.caption}>{t('home.macro', { eaten: value, target: goal })}</Text>
            </View>
          );
        })}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  },
  kcalRow: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, alignItems: 'center' },
  middle: { flex: 1.2, alignItems: 'center' },
  left: { fontSize: fontSize.hero, fontWeight: '800', color: colors.text },
  number: { fontSize: fontSize.body, fontWeight: '700', color: colors.text, textAlign: 'center' },
  caption: { fontSize: fontSize.small, color: colors.textMuted },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.border },
  fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  macros: { flexDirection: 'row', gap: spacing.md },
  macro: { flex: 1, gap: spacing.xs },
  macroLabel: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
});
