// The frame of most screens: Back, a title, and the content. With a `body`, the 3D body looks
// over the content.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { BodyWish } from '@/body/stage';
import { Headline } from '@/components/Headline';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';

type Props = {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  body?: BodyWish;
  /** Next to the body. */
  notes?: ReactNode;
  /** Where the sheet starts, as in Screen. */
  height?: number;
};

/** Back one screen, or to Home if there is none. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function TitledScreen({ title, children, footer, body, notes, height }: Props) {
  const { t } = useTranslation();
  const back = <IconButton icon="left" label={t('common.back')} onPress={goBack} />;
  if (body) {
    return (
      <Screen footer={footer} hero={{ top: back, title, notes, body, height }}>
        {children}
      </Screen>
    );
  }
  return (
    <Screen footer={footer}>
      <View style={styles.top}>{back}</View>
      <Headline small>{title}</Headline>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row' },
});
