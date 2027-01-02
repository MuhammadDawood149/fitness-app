// The cards on Home: the check-in until it is done (FR-3.13), water (FR-3.15) and the weight
// (FR-3.1, FR-3.4), and what the backend didn't take.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useTranslation } from 'react-i18next';
import { addDays, MAX_GLASSES, weekdayOfDate } from '@easyfit/shared';
import type { UnitSystem, Water } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { Stepper } from '@/gym/Stepper';
import { formatDay } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { SummaryRow } from '@/profile/SummaryRow';
import { fontSize, radius, spacing, themed, touchSize } from '@/theme';
import { changeId } from './change';
import { dropChange, useChanges, useSaveChange } from './changes';
import { bodyWeightText, changeText, directionText } from './labels';
import { useTrend, useWeeks } from './queries';

/** The day on which the user said "Not today". */
const DISMISSED = 'easyfit.no-check-in';
function dismissedDay(): string | null {
  try {
    return SecureStore.getItem(DISMISSED);
  } catch {
    return null;
  }
}

export function CheckInCard({ today }: { today: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(dismissedDay);
  if (dismissed === today) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('progress.checkIn.cardTitle')}</Text>
      <Text style={styles.text}>{t('progress.checkIn.cardText')}</Text>
      <Button label={t('progress.checkIn.open')} onPress={() => router.push('/check-in')} />
      <Button
        label={t('progress.checkIn.notToday')}
        variant="link"
        onPress={() => {
          setDismissed(today);
          void SecureStore.setItemAsync(DISMISSED, today).catch(() => undefined);
        }}
      />
    </View>
  );
}

export function WaterCard({ date, water }: { date: string; water: Water }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const save = useSaveChange();
  const { glasses, goalGlasses } = water;
  const set = (body: Water) => save({ kind: 'water', date, problem: null, body });
  const text = t('progress.water.of', { count: goalGlasses, glasses });
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('day.named', { name: t('progress.water.title'), date: text })}
          accessibilityHint={t('progress.water.changeGoal')}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={styles.grow}
        >
          <Text style={styles.title}>{t('progress.water.title')}</Text>
          <Text style={styles.text}>{text}</Text>
        </Pressable>
        <IconButton
          icon="minus"
          label={t('progress.water.less')}
          disabled={glasses === 0}
          onPress={() => set({ goalGlasses, glasses: glasses - 1 })}
        />
        <IconButton
          icon="plus"
          label={t('progress.water.more')}
          disabled={glasses === MAX_GLASSES}
          onPress={() => set({ goalGlasses, glasses: glasses + 1 })}
        />
      </View>
      <View style={styles.glasses}>
        {Array.from({ length: goalGlasses }, (_, i) => (
          <View key={i} style={[styles.glass, i < glasses && styles.full]} />
        ))}
      </View>
      {open ? (
        <Stepper
          label={t('progress.water.goal')}
          value={goalGlasses}
          min={1}
          max={MAX_GLASSES}
          onChange={(goal) => set({ glasses, goalGlasses: goal })}
        />
      ) : null}
    </View>
  );
}

export function WeightCard({ today }: { today: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const profile = useMe().data?.profile;
  const units: UnitSystem = profile?.unitSystem ?? 'metric';
  const shows = profile?.weightDisplay ?? 'number';
  const { nowKg, changeKg } = useTrend(today);
  let text: string | null = null;
  if (nowKg !== null && shows !== 'hidden')
    text = shows === 'trend' ? directionText(t, changeKg) : changeText(t, changeKg, units);
  return (
    <View style={[styles.card, styles.row]}>
      <View style={styles.grow}>
        <Text style={styles.title}>
          {shows === 'number' && nowKg !== null
            ? bodyWeightText(t, nowKg, units)
            : t('progress.weight')}
        </Text>
        {text ? <Text style={styles.text}>{text}</Text> : null}
      </View>
      <Button
        label={t('progress.weighIn.open')}
        variant="secondary"
        onPress={() => router.push('/weigh-in')}
      />
    </View>
  );
}

/** On Mondays: last week's summary is ready (FR-3.17). */
export function LastWeekRow({ today }: { today: string }) {
  const { t } = useTranslation();
  const isMonday = weekdayOfDate(today) === 1;
  const newest = useWeeks(isMonday).data?.weeks[0];
  if (!isMonday || newest !== addDays(today, -7)) return null;
  return (
    <SummaryRow
      label={t('progress.week.title')}
      value={t('progress.week.ready')}
      onPress={() => router.push('/weekly-summary')}
    />
  );
}

/** Things that could not be saved, each with what the user can do. */
export function ChangeProblems() {
  const styles = useStyles();
  const { t } = useTranslation();
  const save = useSaveChange();
  return useChanges().map((change) => {
    if (!change.problem) return null;
    const day = formatDay(change.date);
    if (change.problem === 'askTarget' && change.kind === 'weight') {
      const { body } = change;
      return (
        <View key={changeId(change)} style={styles.problem}>
          <Notice kind="error" message={t('progress.askTarget', { day })} />
          <Button
            label={t('progress.useNewTarget')}
            onPress={() =>
              save({ ...change, problem: null, body: { ...body, replaceTarget: true } })
            }
          />
          <Button
            label={t('progress.dropWeight')}
            variant="secondary"
            onPress={() => dropChange(change)}
          />
        </View>
      );
    }
    return (
      <View key={changeId(change)} style={styles.problem}>
        <Notice kind="error" message={t(`progress.refused.${change.kind}`, { day })} />
        <Button
          label={t('offline.dismiss')}
          variant="secondary"
          onPress={() => dropChange(change)}
        />
      </View>
    );
  });
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    grow: { flex: 1, minHeight: touchSize, justifyContent: 'center' },
    title: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    text: { fontSize: fontSize.small, color: colors.text },
    glasses: { flexDirection: 'row', gap: spacing.xs },
    glass: { flex: 1, height: 14, borderRadius: radius.pill, backgroundColor: colors.tile },
    full: { backgroundColor: colors.primary },
    problem: { gap: spacing.sm },
  }),
);
