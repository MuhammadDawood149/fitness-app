// The frame of every onboarding step: "Step 3 of 7" with a progress bar, a back button, the
// questions, an error box and the Continue button.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { useMe } from '@/lib/queries';
import { supabase } from '@/lib/supabase';
import { colors, fontSize, radius } from '@/theme';
import { previousStep, stepPath, TOTAL_STEPS } from './steps';
import type { StepNumber } from './steps';
import type { Frame, FrameProps } from '@/forms/frame';

type Props = {
  step: StepNumber;
  title: string;
  children: ReactNode;
  error?: string | null;
  continueLabel?: string;
  onContinue: () => void;
  canContinue?: boolean;
  busy?: boolean;
};

export function StepScreen({
  step,
  title,
  children,
  error,
  continueLabel,
  onContinue,
  canContinue = true,
  busy = false,
}: Props) {
  const { t } = useTranslation();
  const me = useMe();

  function goBack() {
    if (router.canGoBack()) router.back();
    // After an app restart there is no history: open the previous step directly.
    else router.replace(stepPath(previousStep(step, me.data?.gym?.trains)) as never);
  }

  return (
    <Screen>
      <View style={styles.top}>
        {step === 1 ? (
          // Step 1 has nothing before it; signing out is the way out.
          <Button
            label={t('onboarding.signOut')}
            variant="link"
            onPress={() => void supabase.auth.signOut()}
          />
        ) : (
          <Button label={t('common.back')} variant="link" onPress={goBack} />
        )}
        <Text style={styles.progressText}>
          {t('onboarding.progress', { step, total: TOTAL_STEPS })}
        </Text>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: TOTAL_STEPS, now: step }}
      >
        <View style={[styles.fill, { width: `${(step / TOTAL_STEPS) * 100}%` }]} />
      </View>

      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {children}

      {error ? <Notice kind="error" message={error} /> : null}
      <Button
        label={continueLabel ?? t('common.continue')}
        onPress={onContinue}
        disabled={!canContinue}
        loading={busy}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressText: { fontSize: fontSize.small, color: colors.textMuted, fontWeight: '600' },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.surface },
  fill: { height: 6, borderRadius: radius.pill, backgroundColor: colors.primary },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
});

/** The frame for one onboarding step, so a shared form shows "Step N of 7" and Continue. */
export function stepFrame(step: StepNumber): Frame {
  function StepFrame(props: FrameProps) {
    return <StepScreen step={step} {...props} />;
  }
  return StepFrame;
}
