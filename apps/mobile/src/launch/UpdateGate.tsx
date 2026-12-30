// Covers the app when it is too old for the backend (FR-6.17). Without internet, or if the answer
// doesn't come, the app just works.
import { Linking, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isOlder } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Headline } from '@/components/Headline';
import { Text } from '@/components/Text';
import { api } from '@/lib/api';
import { STORE_URL } from '@/lib/links';
import { fontSize, spacing, themed } from '@/theme';
import { APP_VERSION } from './version';

export const useAppConfig = () =>
  useQuery({ queryKey: ['config'], queryFn: api.config, staleTime: 60 * 60 * 1000 }).data;

export function UpdateGate() {
  const styles = useStyles();
  const { t } = useTranslation();
  const config = useAppConfig();
  if (!config || !isOlder(APP_VERSION, config.minimumVersion)) return null;
  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <Headline>{t('update.title')}</Headline>
      <Text style={styles.text}>{t('update.text')}</Text>
      <Button label={t('update.button')} onPress={() => void Linking.openURL(STORE_URL)} />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    cover: {
      ...StyleSheet.absoluteFill,
      justifyContent: 'center',
      gap: spacing.md,
      padding: spacing.lg,
      backgroundColor: colors.background,
    },
    text: { fontSize: fontSize.body, color: colors.text },
  }),
);
