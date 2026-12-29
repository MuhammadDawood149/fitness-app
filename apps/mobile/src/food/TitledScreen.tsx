// The frame of the food screens: Back, a title, and the content.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { colors, fontSize } from '@/theme';

type Props = { title: string; children: ReactNode; footer?: ReactNode };

/** Back one screen, or to Home if there is none. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function TitledScreen({ title, children, footer }: Props) {
  const { t } = useTranslation();
  return (
    <Screen footer={footer}>
      <View style={styles.top}>
        <Button label={t('common.back')} variant="link" onPress={goBack} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row' },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
});
