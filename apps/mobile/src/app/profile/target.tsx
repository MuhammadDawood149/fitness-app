// The daily calorie target: set your own within the safety limits (FR-0.16), or go back to the
// calculated one.
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { api } from '@/lib/api';
import { apiErrorKey, customTargetRefusal } from '@/lib/api-errors';
import { formatNumber } from '@/lib/format';
import { parseWhole } from '@/lib/numbers';
import { useMe, useUpdateMe } from '@/lib/queries';
import { EditScreen } from '@/profile/EditScreen';
import { backToProfile } from '@/profile/use-change';
import { fontSize, themed } from '@/theme';

export default function EditTarget() {
  const styles = useStyles();
  const { t } = useTranslation();
  const target = useMe().data?.target;
  const updateMe = useUpdateMe();
  const [kcalText, setKcalText] = useState(target?.isCustom ? String(target.kcal) : '');
  const [kcalError, setKcalError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (kcal: number | null) =>
      kcal === null ? api.clearCustomTarget() : api.setCustomTarget(kcal),
    onSuccess: async () => {
      await updateMe.refresh();
      backToProfile();
    },
    onError: (e) => {
      const refusal = customTargetRefusal(e);
      setError(
        refusal
          ? t(`onboarding.targets.refused.${refusal.code}`, {
              kcal: formatNumber(refusal.limitKcal),
            })
          : t(apiErrorKey(e)),
      );
    },
  });

  function saveOwn() {
    setError(null);
    const kcal = parseWhole(kcalText);
    if (kcal === null || kcal <= 0) {
      setKcalError(t('onboarding.targets.ownKcalError'));
      return;
    }
    setKcalError(undefined);
    save.mutate(kcal);
  }

  return (
    <EditScreen
      title={t('profile.target')}
      error={error}
      onContinue={saveOwn}
      continueLabel={t('profile.targetScreen.saveOwn')}
      busy={save.isPending && save.variables !== null}
    >
      {target ? (
        <>
          <Text style={styles.current}>
            {t('profile.targetScreen.current', { kcal: formatNumber(target.kcal) })}
          </Text>
          <Text style={styles.note}>
            {t(
              target.isCustom
                ? 'profile.targetScreen.ownNote'
                : 'profile.targetScreen.calculatedNote',
            )}
          </Text>
        </>
      ) : null}
      <TextField
        label={t('onboarding.targets.ownKcal')}
        value={kcalText}
        onChangeText={setKcalText}
        error={kcalError}
        keyboardType="number-pad"
        maxLength={4}
      />
      {target?.isCustom ? (
        <Button
          label={t('profile.targetScreen.useCalculated')}
          variant="secondary"
          onPress={() => {
            setError(null);
            save.mutate(null);
          }}
          loading={save.isPending && save.variables === null}
        />
      ) : null}
    </EditScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    current: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    note: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
