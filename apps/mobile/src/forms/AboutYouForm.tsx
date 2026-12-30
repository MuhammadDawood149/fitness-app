// Name, body type and date of birth (FR-0.8). Used by onboarding Step 1 and Profile.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { displayNameSchema, isoDateSchema } from '@easyfit/shared';
import type { Sex } from '@easyfit/shared';
import { setPerson } from '@/body/stage';
import { womanFor } from '@/body/use-person';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { TextField } from '@/components/TextField';
import { localToday } from '@/lib/dates';
import { fontSize, spacing, themed } from '@/theme';
import type { FormProps } from './frame';

export type AboutYouValues = { displayName: string; sex: Sex; dateOfBirth: string };

/** "2004", "1", "9" -> "2004-01-09" if it is a real date between 1900 and today (D-43). */
function toDateOfBirth(year: string, month: string, day: string): string | null {
  if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) return null;
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  if (!isoDateSchema.safeParse(iso).success) return null;
  return iso >= '1900-01-01' && iso <= localToday() ? iso : null;
}

export function AboutYouForm({ Frame, me, onSubmit, busy, error }: FormProps<AboutYouValues>) {
  const styles = useStyles();
  const { t } = useTranslation();
  const profile = me?.profile;
  const [birthYear, birthMonth, birthDay] = profile?.dateOfBirth.split('-') ?? [];

  const [name, setName] = useState(profile?.displayName ?? '');
  const [sex, setSex] = useState<Sex | null>(profile?.sex ?? null);
  const [day, setDay] = useState(birthDay ? String(Number(birthDay)) : '');
  const [month, setMonth] = useState(birthMonth ? String(Number(birthMonth)) : '');
  const [year, setYear] = useState(birthYear ?? '');
  const [nameError, setNameError] = useState<string | undefined>();
  const [dobError, setDobError] = useState<string | undefined>();

  function submit() {
    const nameResult = displayNameSchema.safeParse(name);
    const dateOfBirth = toDateOfBirth(year, month, day);
    setNameError(nameResult.success ? undefined : t('onboarding.aboutYou.nameError'));
    setDobError(dateOfBirth ? undefined : t('onboarding.aboutYou.dobError'));
    if (!nameResult.success || !dateOfBirth || !sex) return;
    onSubmit({ displayName: nameResult.data, sex, dateOfBirth });
  }

  return (
    <Frame
      title={t('onboarding.aboutYou.title')}
      error={error}
      onContinue={submit}
      canContinue={sex !== null}
      busy={busy}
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
        onChange={(next) => {
          setSex(next);
          setPerson({ woman: womanFor(next) });
        }}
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
    </Frame>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    dob: { gap: spacing.xs },
    label: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
    dobRow: { flexDirection: 'row', gap: spacing.sm },
    small: { flex: 1 },
    large: { flex: 1.6 },
    error: { fontSize: fontSize.small, color: colors.danger },
  }),
);
