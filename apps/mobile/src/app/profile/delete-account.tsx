// Delete the account from inside the app (FR-0.24, T-13). Typing DELETE unlocks the button; the
// backend removes the sign-in and, through ON DELETE CASCADE, every row the user owns.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { forgetUser } from '@/food/phone-copy';
import { api } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { supabase } from '@/lib/supabase';
import { backToProfile } from '@/profile/use-change';
import type { TranslationKey } from '@/i18n';
import { font, fontSize, themed } from '@/theme';

const CONFIRM_WORD = 'DELETE'; // what the backend requires (deleteAccountRequestSchema)

export default function DeleteAccount() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { session } = useAuth();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);

  async function remove() {
    setErrorKey(null);
    setBusy(true);
    try {
      await api.deleteAccount();
      if (session) await forgetUser(session.user.id);
      // The account is gone on the server; forget the session on this phone only.
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      setErrorKey(apiErrorKey(error));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.top}>
        <IconButton icon="left" label={t('common.back')} onPress={backToProfile} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {t('deleteAccount.title')}
      </Text>
      <Text style={styles.body}>{t('deleteAccount.body')}</Text>
      <TextField
        label={t('deleteAccount.typeLabel')}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      {errorKey ? <Notice kind="error" message={t(errorKey)} /> : null}
      <Button
        label={t('deleteAccount.button')}
        variant="danger"
        onPress={() => void remove()}
        disabled={typed.trim() !== CONFIRM_WORD}
        loading={busy}
      />
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    top: { flexDirection: 'row' },
    title: {
      fontFamily: font.headline,
      fontSize: fontSize.title,
      fontWeight: '700',
      color: colors.text,
    },
    body: { fontSize: fontSize.body, color: colors.text, lineHeight: 24 },
  }),
);
