// The frame of every Profile edit screen: Back, the title, the questions, an error box and Save.
// While the "replace or keep your own target?" question is open, it replaces the Save button.
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { IconButton } from '@/components/IconButton';
import { BUST as FULL_BUST, Screen } from '@/components/Screen';
import type { FrameProps } from '@/forms/frame';
import { fontSize, radius, spacing, themed } from '@/theme';
import { backToProfile, useChangeFlow } from './use-change';

const BUST = { ...FULL_BUST, feetY: 646 };

export function EditScreen({
  title,
  children,
  error,
  onContinue,
  canContinue = true,
  busy = false,
  continueLabel,
}: FrameProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const flow = useChangeFlow();

  return (
    <Screen
      hero={{
        top: <IconButton icon="left" label={t('common.back')} onPress={backToProfile} />,
        title,
        body: BUST,
        height: 230,
      }}
    >
      {children}

      {error ? <Notice kind="error" message={error} /> : null}
      {flow?.ask ? (
        <View style={styles.ask} accessibilityRole="alert">
          <Text style={styles.askText}>
            {t(flow.ask.canKeep ? 'profile.confirm.question' : 'profile.confirm.mustReplace')}
          </Text>
          <Button label={t('profile.confirm.replace')} onPress={flow.replace} loading={busy} />
          {flow.ask.canKeep ? (
            <Button
              label={t('profile.confirm.keep')}
              variant="secondary"
              onPress={flow.keep}
              disabled={busy}
            />
          ) : null}
          <Button
            label={t('profile.confirm.cancel')}
            variant="link"
            onPress={flow.cancel}
            disabled={busy}
          />
        </View>
      ) : (
        <Button
          label={continueLabel ?? t('profile.save')}
          onPress={onContinue}
          disabled={!canContinue}
          loading={busy}
        />
      )}
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    ask: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    askText: { fontSize: fontSize.body, color: colors.text, lineHeight: 22 },
  }),
);
