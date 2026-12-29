// Shown when something could not be loaded: why, and "Try again" (D-43).
import { useTranslation } from 'react-i18next';
import type { UseQueryResult } from '@tanstack/react-query';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { apiErrorKey } from '@/lib/api-errors';

export function LoadProblem({ query }: { query: UseQueryResult<unknown> }) {
  const { t } = useTranslation();
  return (
    <>
      <Notice kind="error" message={t(apiErrorKey(query.error))} />
      <Button
        label={t('common.tryAgain')}
        variant="secondary"
        onPress={() => void query.refetch()}
        loading={query.isFetching}
      />
    </>
  );
}
