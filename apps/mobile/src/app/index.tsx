// The start screen: a spinner while the saved session is read. The root layout then moves the
// user to Welcome (signed out), Reset password (opened a reset link) or Home (signed in).
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@/theme';

export default function Index() {
  const { t } = useTranslation();
  return (
    <View style={styles.center}>
      <ActivityIndicator
        size="large"
        color={colors.primary}
        accessibilityLabel={t('app.loading')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
