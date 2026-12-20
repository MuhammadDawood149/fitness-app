// Step 7: the calculated targets with the reason (FR-0.15), "set my own" (FR-0.16), and the
// guidance notice that must be accepted before finishing (FR-0.14).
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { MeResponse } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { api, ApiError } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { formatNumber } from '@/lib/format';
import { parseWhole } from '@/lib/numbers';
import { useMe, useUpdateMe } from '@/lib/queries';
import { StepScreen } from '@/onboarding/StepScreen';
import { colors, fontSize, radius, spacing } from '@/theme';

/** The saved answers the formula needs, or null if one is missing. */
function previewInput(me: MeResponse | undefined) {
  const p = me?.profile;
  const weightKg = me?.currentWeight?.weightKg;
  if (!p || weightKg === undefined || p.heightCm === null || !p.activityLevel || !p.goal)
    return null;
  return {
    sex: p.sex,
    dateOfBirth: p.dateOfBirth,
    heightCm: p.heightCm,
    weightKg,
    activityLevel: p.activityLevel,
    goal: p.goal,
    pace: p.pace,
  };
}

const MACROS = [
  { label: 'onboarding.targets.protein', field: 'proteinG' },
  { label: 'onboarding.targets.carbs', field: 'carbsG' },
  { label: 'onboarding.targets.fat', field: 'fatG' },
] as const;

const REFUSALS = ['BELOW_MINIMUM', 'TOO_FAR_BELOW_TDEE', 'ABOVE_MAXIMUM'] as const;
type Refusal = (typeof REFUSALS)[number];
const isRefusal = (code: string): code is Refusal => (REFUSALS as readonly string[]).includes(code);

export default function Targets() {
  const { t } = useTranslation();
  const me = useMe();
  const updateMe = useUpdateMe();
  const input = previewInput(me.data);

  const preview = useQuery({
    queryKey: ['targets-preview', input],
    queryFn: () => api.previewTargets(input as NonNullable<typeof input>),
    enabled: input !== null,
  });

  const [ownTarget, setOwnTarget] = useState(false);
  const [kcalText, setKcalText] = useState('');
  const [kcalError, setKcalError] = useState<string | undefined>();
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = useMutation({
    mutationFn: async (customKcal: number | null) => {
      await api.completeOnboarding(); // safe to repeat: it does nothing the second time
      if (customKcal !== null) await api.setCustomTarget(customKcal); // D-34
    },
    // Only now does the app move on, so a refused custom target can be fixed right here.
    onSuccess: () => void updateMe.refresh(),
    onError: (e) => {
      if (e instanceof ApiError && isRefusal(e.code) && e.limitKcal !== undefined) {
        setError(t(`onboarding.targets.refused.${e.code}`, { kcal: formatNumber(e.limitKcal) }));
      } else {
        setError(t(apiErrorKey(e)));
      }
    },
  });

  function submit() {
    setError(null);
    let customKcal: number | null = null;
    if (ownTarget) {
      customKcal = parseWhole(kcalText);
      if (customKcal === null || customKcal <= 0) {
        setKcalError(t('onboarding.targets.ownKcalError'));
        return;
      }
    }
    setKcalError(undefined);
    finish.mutate(customKcal);
  }

  const result = preview.data;

  return (
    <StepScreen
      step={7}
      title={t('onboarding.targets.title')}
      error={error}
      continueLabel={t('onboarding.targets.finish')}
      canContinue={accepted && result !== undefined}
      busy={finish.isPending}
      onContinue={submit}
    >
      {preview.isError ? (
        <>
          <Notice kind="error" message={t(apiErrorKey(preview.error))} />
          <Button
            label={t('common.tryAgain')}
            variant="secondary"
            onPress={() => void preview.refetch()}
          />
        </>
      ) : !result ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          accessibilityLabel={t('app.loading')}
        />
      ) : (
        <View style={styles.card}>
          <Text style={styles.kcal}>
            {t('onboarding.targets.kcal', { kcal: formatNumber(result.kcal) })}
          </Text>
          <Text style={styles.reason}>{t('onboarding.targets.reason')}</Text>
          <View style={styles.macros}>
            {MACROS.map(({ label, field }) => (
              <View key={field} style={styles.macro}>
                <Text style={styles.macroValue}>
                  {t('onboarding.targets.grams', { grams: result[field] })}
                </Text>
                <Text style={styles.macroLabel}>{t(label)}</Text>
              </View>
            ))}
          </View>
          {result.limitApplied ? (
            <Text style={styles.note}>{t(`onboarding.targets.limits.${result.limitApplied}`)}</Text>
          ) : null}
          {result.lessPrecise ? (
            <Text style={styles.note}>{t('onboarding.targets.lessPrecise')}</Text>
          ) : null}
        </View>
      )}

      <Button
        label={t(ownTarget ? 'onboarding.targets.useCalculated' : 'onboarding.targets.setOwn')}
        variant="link"
        onPress={() => {
          setOwnTarget(!ownTarget);
          setKcalError(undefined);
          setError(null);
        }}
      />
      {ownTarget ? (
        <TextField
          label={t('onboarding.targets.ownKcal')}
          value={kcalText}
          onChangeText={setKcalText}
          error={kcalError}
          keyboardType="number-pad"
          maxLength={4}
        />
      ) : null}

      <Checkbox
        checked={accepted}
        onChange={setAccepted}
        accessibilityLabel={t('onboarding.targets.notice')}
      >
        <Text style={styles.notice}>{t('onboarding.targets.notice')}</Text>
      </Checkbox>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
  },
  kcal: { fontSize: fontSize.hero, fontWeight: '800', color: colors.primary },
  reason: { fontSize: fontSize.small, color: colors.textMuted, textAlign: 'center' },
  macros: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  macro: { alignItems: 'center', minWidth: 80 },
  macroValue: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
  macroLabel: { fontSize: fontSize.small, color: colors.textMuted },
  note: { fontSize: fontSize.small, color: colors.text, textAlign: 'center' },
  notice: { fontSize: fontSize.small, color: colors.text, lineHeight: 20 },
});
