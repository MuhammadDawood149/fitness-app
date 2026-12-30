// Shows a spinner while something loads for the first time, or why it couldn't be loaded.
import { ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { UseQueryResult } from '@tanstack/react-query';
import { LoadProblem } from '@/food/LoadProblem';
import { useColors } from '@/theme';

type Query = Pick<UseQueryResult, 'data' | 'error' | 'isError' | 'isPending' | 'isFetching'> & {
  refetch: () => unknown;
};

export function Loading({ of }: { of: Query[] }) {
  const colors = useColors();
  const { t } = useTranslation();
  const failed = of.find((query) => query.isError && query.data === undefined);
  if (failed) return <LoadProblem query={failed} />;
  if (!of.some((query) => query.isPending)) return null;
  return <ActivityIndicator color={colors.primary} accessibilityLabel={t('app.loading')} />;
}
