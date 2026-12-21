// The temporary Home screen: today's four targets (FR-0.26), ready to become the Phase 1 day view.
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { colors, fontSize, radius, spacing } from '@/theme';

const MACROS = [
  { label: 'onboarding.targets.protein', field: 'proteinG' },
  { label: 'onboarding.targets.carbs', field: 'carbsG' },
  { label: 'onboarding.targets.fat', field: 'fatG' },
] as const;

export default function Home() {
  const { t } = useTranslation();
  const me = useMe().data;
  const target = me?.target;

  return (
    <Screen>
      <Text style={styles.greeting} accessibilityRole="header">
        {t('home.greeting', { name: me?.profile?.displayName ?? '' })}
      </Text>

      {target ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('home.targetsTitle')}</Text>
          <Text style={styles.kcal}>
            {t('onboarding.targets.kcal', { kcal: formatNumber(target.kcal) })}
          </Text>
          <View style={styles.macros}>
            {MACROS.map(({ label, field }) => (
              <View key={field} style={styles.macro}>
                <Text style={styles.macroValue}>
                  {t('onboarding.targets.grams', { grams: target[field] })}
                </Text>
                <Text style={styles.macroLabel}>{t(label)}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.note}>
            {t(target.isCustom ? 'home.own' : 'onboarding.targets.reason')}
          </Text>
          {target.limitApplied ? (
            <Text style={styles.note}>{t(`onboarding.targets.limits.${target.limitApplied}`)}</Text>
          ) : null}
          {target.lessPrecise ? (
            <Text style={styles.note}>{t('onboarding.targets.lessPrecise')}</Text>
          ) : null}
        </View>
      ) : null}

      <Button
        label={t('home.profile')}
        variant="secondary"
        onPress={() => router.push('/profile')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  greeting: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
  },
  cardTitle: { fontSize: fontSize.small, fontWeight: '600', color: colors.textMuted },
  kcal: { fontSize: fontSize.hero, fontWeight: '800', color: colors.primary },
  macros: { flexDirection: 'row', gap: spacing.md, marginVertical: spacing.sm },
  macro: { alignItems: 'center', minWidth: 80 },
  macroValue: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
  macroLabel: { fontSize: fontSize.small, color: colors.textMuted },
  note: { fontSize: fontSize.small, color: colors.text, textAlign: 'center' },
});
