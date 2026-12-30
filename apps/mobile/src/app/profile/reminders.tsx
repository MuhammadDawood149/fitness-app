// Reminders (FR-6.8, FR-6.9): all are off until the user turns one on, and only then the phone
// asks for permission.
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { SwitchRow } from '@/components/SwitchRow';
import { Text } from '@/components/Text';
import { TitledScreen } from '@/food/TitledScreen';
import { useGymAnswers } from '@/gym/queries';
import { Stepper } from '@/gym/Stepper';
import { formatClock } from '@/lib/format';
import { allowReminders, useReminderSettings } from '@/reminders/reminders';
import { isQuiet, MAX_A_DAY, reminderKinds } from '@/reminders/schedule';
import type { ReminderKind } from '@/reminders/schedule';
import { fontSize, spacing, themed } from '@/theme';

const QUIET = ['quietFrom', 'quietUntil'] as const;
const LAST = 23 * 60 + 30;

export default function RemindersScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const trains = useGymAnswers()?.trains === true;
  const { settings, save } = useReminderSettings();
  const [refused, setRefused] = useState(false);
  if (!settings) return null;

  async function turnOn(kind: ReminderKind) {
    if (!settings) return;
    const allowed = await allowReminders(t('reminders.title')).catch(() => false);
    setRefused(!allowed);
    if (allowed) save({ ...settings, [kind]: { ...settings[kind], on: true } });
  }

  return (
    <TitledScreen title={t('reminders.title')}>
      <Text style={styles.text}>{t('reminders.about', { count: MAX_A_DAY })}</Text>
      {refused ? (
        <View>
          <Notice kind="error" message={t('reminders.refused')} />
          <Button
            label={t('reminders.openSettings')}
            variant="link"
            onPress={() => void Linking.openSettings()}
          />
        </View>
      ) : null}
      {reminderKinds
        .filter((kind) => kind !== 'workout' || trains)
        .map((kind) => {
          const { on, time } = settings[kind];
          return (
            <View key={kind}>
              <SwitchRow
                label={t(`reminders.kinds.${kind}`)}
                value={on}
                onChange={(next) =>
                  next ? void turnOn(kind) : save({ ...settings, [kind]: { on: false, time } })
                }
              />
              {on ? (
                <Stepper
                  label={t('reminders.time')}
                  value={time}
                  text={formatClock(time)}
                  min={0}
                  max={LAST}
                  step={30}
                  onChange={(next) => save({ ...settings, [kind]: { on, time: next } })}
                />
              ) : null}
              {on && isQuiet(time, settings) ? (
                <Text style={styles.small}>{t('reminders.inQuiet')}</Text>
              ) : null}
            </View>
          );
        })}
      <Text style={styles.heading} accessibilityRole="header">
        {t('reminders.quiet')}
      </Text>
      <Text style={styles.small}>{t('reminders.quietAbout')}</Text>
      {QUIET.map((key) => (
        <Stepper
          key={key}
          label={t(`reminders.${key}`)}
          value={settings[key]}
          text={formatClock(settings[key])}
          min={0}
          max={LAST}
          step={30}
          onChange={(next) => save({ ...settings, [key]: next })}
        />
      ))}
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    text: { fontSize: fontSize.body, color: colors.text },
    small: { fontSize: fontSize.small, color: colors.textMuted },
    heading: {
      marginTop: spacing.sm,
      fontSize: fontSize.body,
      fontWeight: '700',
      color: colors.text,
    },
  }),
);
