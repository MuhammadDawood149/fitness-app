// Export my data (FR-6.13). The user chooses the folder, so the file goes nowhere else.
import { Directory } from 'expo-file-system';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { TitledScreen } from '@/food/TitledScreen';
import { exportZip } from '@/launch/export-files';
import { api, ApiError } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { localToday } from '@/lib/dates';

/** Null: the user closed the folder list. */
async function pickFolder(): Promise<Directory | null> {
  try {
    return await Directory.pickDirectoryAsync();
  } catch {
    return null;
  }
}

export default function ExportData() {
  const { t } = useTranslation();
  const save = useMutation({
    mutationFn: async () => {
      const { tables } = await api.exportData();
      const folder = await pickFolder();
      if (!folder) return null;
      const file = folder.createFile(`easyfit-${localToday()}.zip`, 'application/zip');
      await file.write(exportZip(tables));
      return folder.name;
    },
  });
  return (
    <TitledScreen title={t('exportData.title')}>
      <Text>{t('exportData.about')}</Text>
      <Text>{t('exportData.careful')}</Text>
      {save.data ? <Notice kind="success" message={t('exportData.done')} /> : null}
      {save.isError ? (
        <Notice
          kind="error"
          message={t(
            save.error instanceof ApiError ? apiErrorKey(save.error) : 'exportData.failed',
          )}
        />
      ) : null}
      <Button
        label={t('exportData.button')}
        loading={save.isPending}
        onPress={() => save.mutate()}
      />
    </TitledScreen>
  );
}
