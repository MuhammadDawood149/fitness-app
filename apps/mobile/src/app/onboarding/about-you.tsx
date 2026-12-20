// Step 1: name, body type and date of birth (FR-0.8). Under 16 stops here (FR-0.9, D-3).
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { displayNameSchema, isoDateSchema } from '@easyfit/shared';
import type { Sex } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { TextField } from '@/components/TextField';
import { ApiError } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { localToday } from '@/lib/dates';
import { useMe } from '@/lib/queries';
import { StepScreen } from '@/onboarding/StepScreen';
import { useSaveStep } from '@/onboarding/use-save-step';
import type { TranslationKey } from '@/i18n';
import { colors, fontSize, spacing } from '@/theme';

/** "2004", "1", "9" -> "2004-01-09" if it is a real date between 1900 and today, else null. */
function toDateOfBirth(year: string, month: string, day: string): string | null {
  if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) return null;
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  if (!isoDateSchema.safeParse(iso).success) return null;
  return iso >= '1900-01-01' && iso <= localToday() ? iso : null;
}

export default function AboutYou() {
  const { t } = useTranslation();
  const profile = useMe().data?.profile;
  const [birthYear, birthMonth, birthDay] = profile?.dateOfBirth.split('-') ?? [];

  const [name, setName] = useState(profile?.displayName ?? '');
  const [sex, setSex] = useState<Sex | null>(profile?.sex ?? null);
  const [day, setDay] = useState(birthDay ? String(Number(birthDay)) : '');
  const [month, setMonth] = useState(birthMonth ? String(Number(birthMonth)) : '');
  const [year, setYear] = useState(birthYear ?? '');
  const [nameError, setNameError] = useState<string | undefined>();
  const [dobError, setDobError] = useState<string | undefined>();
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);

  const save = useSaveStep({
    onError: (error, body) => {
      if (error instanceof ApiError && error.code === 'UNDER_16' && body.step === 1) {
        router.replace({ pathname: '/onboarding/under-16', params: { dob: body.dateOfBirth } });
        return;
      }
      setErrorKey(apiErrorKey(error));
    },
  });

  function submit() {
    setErrorKey(null);
    const nameResult = displayNameSchema.safeParse(name);
    const dateOfBirth = toDateOfBirth(year, month, day);
    setNameError(nameResult.success ? undefined : t('onboarding.aboutYou.nameError'));
    setDobError(dateOfBirth ? undefined : t('onboarding.aboutYou.dobError'));
    if (!nameResult.success || !dateOfBirth || !sex) return;
    save.mutate({ step: 1, displayName: nameResult.data, sex, dateOfBirth });
  }

  return (
    <StepScreen
      step={1}
      title={t('onboarding.aboutYou.title')}
      error={errorKey ? t(errorKey) : null}
      onContinue={submit}
      canContinue={sex !== null}
      busy={save.isPending}
    >
      <TextField
        label={t('onboarding.aboutYou.name')}
        placeholder={t('onboarding.aboutYou.namePlaceholder')}
        value={name}
        onChangeText={setName}
        error={nameError}
        autoCapitalize="words"
        autoComplete="given-name"
        maxLength={50}
      />
      <ChoiceGroup<Sex>
        title={t('onboarding.aboutYou.bodyType')}
        hint={t('onboarding.aboutYou.bodyTypeHint')}
        value={sex}
        onChange={setSex}
        choices={[
          { value: 'male', label: t('onboarding.aboutYou.male') },
          { value: 'female', label: t('onboarding.aboutYou.female') },
          {
            value: 'prefer_not_to_say',
            label: t('onboarding.aboutYou.preferNot'),
            description: t('onboarding.aboutYou.preferNotHint'),
          },
        ]}
      />
      <View style={styles.dob}>
        <Text style={styles.label}>{t('onboarding.aboutYou.dob')}</Text>
        <View style={styles.dobRow}>
          <View style={styles.small}>
            <TextField
              label={t('onboarding.aboutYou.day')}
              value={day}
              onChangeText={setDay}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
          <View style={styles.small}>
            <TextField
              label={t('onboarding.aboutYou.month')}
              value={month}
              onChangeText={setMonth}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
          <View style={styles.large}>
            <TextField
              label={t('onboarding.aboutYou.year')}
              value={year}
              onChangeText={setYear}
              keyboardType="number-pad"
              maxLength={4}
            />
          </View>
        </View>
        {dobError ? <Text style={styles.error}>{dobError}</Text> : null}
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  dob: { gap: spacing.xs },
  label: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
  dobRow: { flexDirection: 'row', gap: spacing.sm },
  small: { flex: 1 },
  large: { flex: 1.6 },
  error: { fontSize: fontSize.small, color: colors.danger },
});
