// The start screen: a spinner while the session and profile load. The root layout then moves the
// user to Welcome, Reset password, their onboarding step or Home. If the profile can't be loaded,
// it says so and offers "Try again".
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { apiErrorKey } from '@/lib/api-errors';
import { useMe } from '@/lib/queries';
import { spacing, themed, useColors } from '@/theme';

export default function Index() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const me = useMe();

  if (me.isError) {
    return (
      <View style={styles.center}>
        <Notice kind="error" message={t(apiErrorKey(me.error))} />
        <Button
          label={t('common.tryAgain')}
          onPress={() => void me.refetch()}
          loading={me.isFetching}
        />
      </View>
    );
  }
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

const useStyles = themed((colors) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: 'stretch',
      justifyContent: 'center',
      gap: spacing.md,
      padding: spacing.lg,
      backgroundColor: colors.background,
    },
  }),
);
