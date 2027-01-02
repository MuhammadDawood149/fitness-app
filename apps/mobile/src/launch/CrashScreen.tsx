// Shown instead of an empty screen when a screen of the app breaks.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ErrorBoundaryProps } from 'expo-router';
import { Button } from '@/components/Button';
import { Headline } from '@/components/Headline';
import { Text } from '@/components/Text';
import { reportCrash } from '@/lib/crash-reports';
import { fontSize, spacing, themed } from '@/theme';

export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  useEffect(() => reportCrash(error), [error]);
  return (
    <View style={styles.screen}>
      <Headline>{t('crash.title')}</Headline>
      <Text style={styles.text}>{t('crash.text')}</Text>
      <Button label={t('common.tryAgain')} onPress={() => void retry()} />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      justifyContent: 'center',
      gap: spacing.md,
      padding: spacing.lg,
      backgroundColor: colors.background,
    },
    text: { fontSize: fontSize.body, color: colors.text },
  }),
);
