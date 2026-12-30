// A short message for the team (FR-6.16).
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MAX_FEEDBACK } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { TitledScreen } from '@/food/TitledScreen';
import { APP_VERSION } from '@/launch/version';
import { api } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';

export default function Feedback() {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const send = useMutation({
    mutationFn: () => api.sendFeedback({ message: message.trim(), appVersion: APP_VERSION }),
    onSuccess: () => setMessage(''),
  });
  return (
    <TitledScreen title={t('feedback.title')}>
      <Text>{t('feedback.about')}</Text>
      <TextField
        label={t('feedback.label')}
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={MAX_FEEDBACK}
      />
      {send.isSuccess && message === '' ? (
        <Notice kind="success" message={t('feedback.thanks')} />
      ) : null}
      {send.isError ? <Notice kind="error" message={t(apiErrorKey(send.error))} /> : null}
      <Button
        label={t('feedback.send')}
        disabled={message.trim() === ''}
        loading={send.isPending}
        onPress={() => send.mutate()}
      />
    </TitledScreen>
  );
}
