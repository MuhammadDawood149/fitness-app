// Editing the plan: its name, and its days in order (FR-2.8). Nothing is saved before "Save".
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Redirect, router, usePreventRemove } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { TitledScreen } from '@/food/TitledScreen';
import { inLanguage } from '@/i18n/names';
import { changeDraft, useDraft } from '@/gym/draft';
import { MAX_DAYS, move, removeAt } from '@/gym/plan';
import { useSavePlan } from '@/gym/queries';
import { apiErrorKey } from '@/lib/api-errors';
import { weekdayName } from '@/lib/format';
import { fontSize, radius, spacing, touchSize, themed } from '@/theme';

export default function EditPlan() {
  const styles = useStyles();
  const { t } = useTranslation();
  const draft = useDraft();
  const save = useSavePlan();
  const [checked, setChecked] = useState(false);
  const [left, setLeft] = useState(false);
  /** Leaves after all. Set while the app asks whether to throw the changes away. */
  const [leave, setLeave] = useState<(() => void) | null>(null);

  usePreventRemove(draft?.changed === true && !save.isSuccess && !left, ({ repeat }) =>
    setLeave(() => repeat),
  );
  useEffect(() => {
    if (save.isSuccess) router.dismissTo('/gym');
  }, [save.isSuccess]);

  if (!draft) return <Redirect href="/gym" />;
  const { planId, name, days } = draft;
  const nameless = name.trim() === '' || days.some((day) => day.name.trim() === '');

  function forgetAndLeave() {
    setLeft(true);
    leave?.();
  }

  function submit() {
    setChecked(true);
    if (!nameless) save.mutate({ id: planId, body: { name, days } });
  }

  return (
    <TitledScreen
      title={t('gym.edit')}
      footer={
        <View style={styles.footer}>
          {leave ? (
            <View style={styles.leave} accessibilityRole="alert">
              <Text style={styles.text}>{t('gym.editor.leaveQuestion')}</Text>
              <Button label={t('gym.editor.leave')} variant="danger" onPress={forgetAndLeave} />
              <Button
                label={t('gym.editor.stay')}
                variant="secondary"
                onPress={() => setLeave(null)}
              />
            </View>
          ) : (
            <Button label={t('gym.editor.save')} onPress={submit} loading={save.isPending} />
          )}
        </View>
      }
    >
      <TextField
        label={t('gym.editor.planName')}
        value={name}
        onChangeText={(text) => changeDraft(() => ({ name: text }))}
        error={checked && name.trim() === '' ? t('gym.editor.nameError') : undefined}
        maxLength={60}
      />
      {days.map((day, i) => (
        <View key={day.id ?? `new-${i}`} style={styles.day}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('gym.editor.openDay', { name: inLanguage(day.name) })}
            onPress={() => router.push({ pathname: '/edit-day', params: { day: i } })}
            style={({ pressed }) => [styles.open, pressed && styles.pressed]}
          >
            <Text style={styles.name}>{inLanguage(day.name)}</Text>
            <Text style={styles.muted}>
              {t('day.named', {
                name: day.weekday === null ? t('gym.anyDay') : weekdayName(day.weekday),
                date: t('gym.exerciseCount', { count: day.exercises.length }),
              })}
            </Text>
            {checked && day.name.trim() === '' ? (
              <Text style={styles.error}>{t('gym.editor.nameError')}</Text>
            ) : null}
          </Pressable>
          <IconButton
            icon="up"
            label={t('gym.editor.up', { name: inLanguage(day.name) })}
            disabled={i === 0}
            onPress={() => changeDraft((old) => ({ days: move(old.days, i, -1) }))}
          />
          <IconButton
            icon="down"
            label={t('gym.editor.down', { name: inLanguage(day.name) })}
            disabled={i === days.length - 1}
            onPress={() => changeDraft((old) => ({ days: move(old.days, i, 1) }))}
          />
          {days.length > 1 ? (
            <IconButton
              icon="minus"
              label={t('gym.editor.remove', { name: inLanguage(day.name) })}
              onPress={() => changeDraft((old) => ({ days: removeAt(old.days, i) }))}
            />
          ) : null}
        </View>
      ))}
      {days.length < MAX_DAYS ? (
        <Button
          label={t('gym.editor.addDay')}
          variant="link"
          onPress={() => {
            const added = {
              name: t('gym.editor.newDay', { number: days.length + 1 }),
              weekday: null,
              exercises: [],
            };
            changeDraft((old) => ({ days: [...old.days, added] }));
            router.push({ pathname: '/edit-day', params: { day: days.length } });
          }}
        />
      ) : null}
      {save.error ? <Notice kind="error" message={t(apiErrorKey(save.error))} /> : null}
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    footer: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    leave: { gap: spacing.sm },
    text: { fontSize: fontSize.body, color: colors.text },
    day: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      paddingVertical: spacing.xs,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
    },
    open: { flex: 1, minHeight: touchSize, justifyContent: 'center' },
    pressed: { opacity: 0.6 },
    name: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    error: { fontSize: fontSize.small, color: colors.danger },
  }),
);
