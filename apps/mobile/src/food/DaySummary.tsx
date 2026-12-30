// Calories and macros eaten against the day's target (FR-1.23, FR-1.24). Going over is shown in
// the same neutral colour as everything else, as a plain number (FR-1.26).
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import type { Nutrients } from '@easyfit/shared';
import { formatMacro, formatNumber } from '@/lib/format';
import { fontSize, radius, spacing, themed } from '@/theme';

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
  const styles = useStyles();
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(1, part) * 100}%` }]} />
    </View>
  );
}

/** Next to the body: what the big number means, and what was eaten of the target. */
export function EatenNotes({ eaten, target }: Pick<Props, 'eaten' | 'target'>) {
  const styles = useStyles();
  const { t } = useTranslation();
  const over = eaten !== null && eaten.kcal > target.kcal;
  return (
    <>
      <View style={styles.line} />
      <Text style={styles.number}>{t(over ? 'home.over' : 'home.left')}</Text>
      <View style={styles.pair}>
        <Text style={styles.caption}>{t('home.eaten')}</Text>
        <Text style={styles.caption}>
          {eaten ? t('day.kcal', { kcal: formatNumber(eaten.kcal) }) : ' '}
        </Text>
      </View>
      <View style={styles.pair}>
        <Text style={styles.caption}>{t('home.target')}</Text>
        <Text style={styles.caption}>{t('day.kcal', { kcal: formatNumber(target.kcal) })}</Text>
      </View>
    </>
  );
}

export function DaySummary({ eaten, target, children }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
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

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      padding: spacing.md,
      gap: spacing.md,
    },
    line: { height: 3, borderRadius: 2, backgroundColor: colors.accent },
    pair: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
    number: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
    caption: { fontSize: fontSize.small, color: colors.textMuted },
    track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.border },
    fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
    macros: { flexDirection: 'row', gap: spacing.md },
    macro: { flex: 1, gap: spacing.xs },
    macroLabel: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
  }),
);
