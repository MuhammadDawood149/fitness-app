// Welcome (SRS section 9): app name, promise, terms box, "Continue with Google", "Use email".
// The terms box is here so it covers both ways of signing up (FR-0.6, D-1).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { Trans, useTranslation } from 'react-i18next';
import type { BodyWish } from '@/body/stage';
import { BODY_TEST } from '@/body/speed';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { LanguageChoice } from '@/i18n/LanguageChoice';
import { Notice } from '@/components/Notice';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { Screen, useHeroText } from '@/components/Screen';
import { GoogleUnavailableError, signInWithGoogle } from '@/auth/google';
import { authErrorKey } from '@/lib/auth-errors';
import { PRIVACY_URL, TERMS_URL } from '@/lib/links';
import type { TranslationKey } from '@/i18n';
import { fontSize, spacing, themed } from '@/theme';

/** Close to the user, almost full of liquid. */
const CLOSE: BodyWish = { x: 254, feetY: 1290, size: 600, turn: -0.55, liquid: 0.86 };

export default function Welcome() {
  const heroText = useHeroText();
  const styles = useStyles();
  const { t } = useTranslation();
  const [accepted, setAccepted] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);

  async function continueWithGoogle() {
    setErrorKey(null);
    setGoogleBusy(true);
    try {
      // On success the session changes and the app moves on by itself.
      await signInWithGoogle(new Date().toISOString());
    } catch (error) {
      setErrorKey(error instanceof GoogleUnavailableError ? error.key : authErrorKey(error));
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <Screen
      hero={{
        top: (
          <>
            <View />
            <ThemeSwitch />
          </>
        ),
        title: t('app.name'),
        notes: <Text style={heroText.line}>{t('welcome.promise')}</Text>,
        body: CLOSE,
        height: 500,
      }}
    >
      <Checkbox
        testID="terms-checkbox"
        checked={accepted}
        onChange={setAccepted}
        accessibilityLabel={t('welcome.termsLabel')}
      >
        <Text style={styles.terms}>
          <Trans
            i18nKey="welcome.terms"
            components={{
              terms: <Text style={styles.link} onPress={() => void Linking.openURL(TERMS_URL)} />,
              privacy: (
                <Text style={styles.link} onPress={() => void Linking.openURL(PRIVACY_URL)} />
              ),
            }}
          />
        </Text>
      </Checkbox>

      {errorKey ? <Notice kind="error" message={t(errorKey)} /> : null}

      <View style={styles.buttons}>
        <Button
          label={t('welcome.google')}
          onPress={() => void continueWithGoogle()}
          disabled={!accepted}
          loading={googleBusy}
        />
        <Button
          label={t('welcome.email')}
          variant="secondary"
          onPress={() => router.push('/email')}
          disabled={!accepted || googleBusy}
        />
        {!accepted ? <Text style={styles.hint}>{t('welcome.termsHint')}</Text> : null}
        <LanguageChoice />
        {BODY_TEST ? (
          <Button
            label={t('bodyTest.open')}
            variant="link"
            onPress={() => router.push('/body-test' as never)}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    terms: { fontSize: fontSize.small, color: colors.text, lineHeight: 20 },
    link: {
      fontSize: fontSize.small,
      color: colors.primary,
      textDecorationLine: 'underline',
      fontWeight: '600',
    },
    buttons: { gap: spacing.sm, marginTop: spacing.md },
    hint: { fontSize: fontSize.small, color: colors.textMuted, textAlign: 'center' },
  }),
);
