// The Body tab: the weight with its trend (FR-3.2, FR-3.3), streaks (FR-3.16), and the way to the
// check-in, the measurements and the weekly summaries.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { addDays, trendOn, weightDisplays } from '@easyfit/shared';
import type { DayWeight, Streak, UnitSystem, WeightDisplay } from '@easyfit/shared';
import type { BodyWish } from '@/body/stage';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Screen, useHeroText } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { Text } from '@/components/Text';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { Chips } from '@/gym/Chips';
import { Loading } from '@/gym/Loading';
import { unitText } from '@/gym/set-text';
import { api } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { useToday } from '@/lib/dates';
import { formatDate, formatMacro } from '@/lib/format';
import { useMe, useUpdateMe } from '@/lib/queries';
import { SummaryRow } from '@/profile/SummaryRow';
import { Fact } from '@/progress/Fact';
import { ChangeProblems } from '@/progress/HomeCards';
import { bodyWeightText, changeText, inUnits } from '@/progress/labels';
import { useStreaks, useTrend, useWeeks } from '@/progress/queries';
import { WeightChart } from '@/progress/WeightChart';
import { useSuggestions } from '@/suggestions/queries';
import { fontSize, themed } from '@/theme';

const STANDING: BodyWish = { x: 302, feetY: 466, size: 232, turn: -0.42 };
const RANGES = [
  { value: 28, label: 'progress.ranges.weeks4' },
  { value: 91, label: 'progress.ranges.months3' },
  { value: 365, label: 'progress.ranges.year' },
  { value: 0, label: 'progress.ranges.all' },
] as const;

const STREAKS = ['food', 'checkIn'] as const;

/** Where the target weight is reached, seen from the first weight. */
function leftToTarget(weights: readonly DayWeight[], nowKg: number, targetKg: number): number {
  const down = targetKg <= (weights[0]?.weightKg ?? nowKg);
  return Math.max(0, down ? nowKg - targetKg : targetKg - nowKg);
}

export default function Progress() {
  const heroText = useHeroText();
  const styles = useStyles();
  const { t } = useTranslation();
  const today = useToday();
  const profile = useMe().data?.profile;
  const units: UnitSystem = profile?.unitSystem ?? 'metric';
  const { query, weights, trend, nowKg, changeKg } = useTrend(today);
  const streaks = useStreaks();
  const waiting = useSuggestions().data?.open.length ?? 0;
  const lastWeek = useWeeks().data?.weeks[0];
  const [days, setDays] = useState<number>(28);

  const chart = useMemo(() => {
    const from = days === 0 ? (weights[0]?.date ?? today) : addDays(today, -days);
    const inRange = (point: DayWeight) => point.date >= from;
    const before = trendOn(trend, from);
    const line = trend.filter(inRange);
    // The line starts with the trend from before the range.
    if (before !== null && line[0]?.date !== from) line.unshift({ date: from, weightKg: before });
    return { from, dots: weights.filter(inRange), line };
  }, [days, weights, trend, today]);
  const [first, last] = [chart.line[0], chart.line.at(-1)];
  const kgText = (kg: number) => bodyWeightText(t, kg, units);

  const targetKg = profile?.targetWeightKg ?? null;
  const left = targetKg === null || nowKg === null ? null : leftToTarget(weights, nowKg, targetKg);
  const streakText = ({ current }: Streak) =>
    current === 0 ? t('progress.newStreak') : t('progress.days', { count: current });

  return (
    <Screen
      footer={<TabBar current="progress" />}
      hero={{
        top: (
          <>
            <Text style={heroText.small}>{t('progress.trendWeight')}</Text>
            <ThemeSwitch />
          </>
        ),
        title: nowKg === null ? '…' : formatMacro(inUnits(nowKg, units)),
        spokenTitle: nowKg === null ? t('app.loading') : kgText(nowKg),
        notes: (
          <>
            <Text style={heroText.line}>{unitText(t, units)}</Text>
            {nowKg === null ? null : (
              <Text style={heroText.small}>{changeText(t, changeKg, units)}</Text>
            )}
          </>
        ),
        body: STANDING,
        height: 440,
      }}
    >
      <ChangeProblems />
      {weights.length === 0 ? <Loading of={[query]} /> : null}
      {first && last ? (
        <>
          <Chips
            title={t('progress.ranges.title')}
            oneLine
            value={days}
            onChange={setDays}
            choices={RANGES.map(({ value, label }) => ({ value, label: t(label) }))}
          />
          <WeightChart
            weights={chart.dots}
            trend={chart.line}
            from={chart.from}
            to={today}
            formatKg={kgText}
            summary={t('progress.chartSpoken', {
              count: chart.dots.length,
              ...{ from: formatDate(chart.from), to: formatDate(today) },
              ...{ first: kgText(first.weightKg), last: kgText(last.weightKg) },
            })}
          />
          <Text style={styles.muted}>{t('progress.chartHint')}</Text>
        </>
      ) : null}
      {left !== null && targetKg !== null ? (
        <Fact
          name={t('progress.target', { weight: kgText(targetKg) })}
          value={left < 0.05 ? t('progress.reached') : t('progress.toGo', { weight: kgText(left) })}
        />
      ) : null}
      <Button label={t('progress.weighIn.open')} onPress={() => router.push('/weigh-in')} />

      <View>
        <SummaryRow
          label={t('progress.checkIn.title')}
          value={t('progress.checkIn.rowHint')}
          onPress={() => router.push('/check-in')}
        />
        <SummaryRow
          label={t('progress.measurements.title')}
          value={t('progress.measurements.rowHint')}
          onPress={() => router.push('/measurements')}
        />
        <SummaryRow
          label={t('progress.week.title')}
          value={t(lastWeek ? 'progress.week.rowHint' : 'progress.week.none')}
          onPress={() => router.push('/weekly-summary')}
        />
        <SummaryRow
          label={t('suggestions.title')}
          value={
            waiting > 0 ? t('suggestions.waiting', { count: waiting }) : t('suggestions.rowHint')
          }
          onPress={() => router.push('/suggestions')}
        />
      </View>

      {streaks.data ? (
        <View>
          <Text style={styles.heading} accessibilityRole="header">
            {t('progress.streaks')}
          </Text>
          {STREAKS.map((name) => {
            const streak = streaks.data[name];
            return (
              <Fact
                key={name}
                name={t(`progress.streak.${name}`)}
                note={t('progress.longest', { count: streak.longest })}
                value={streakText(streak)}
              />
            );
          })}
          <Text style={styles.muted}>{t('progress.freeDay')}</Text>
        </View>
      ) : null}
      <DisplayChoice value={profile?.weightDisplay ?? 'number'} />
    </Screen>
  );
}

/** What Home shows of the weight (FR-3.4). */
function DisplayChoice({ value }: { value: WeightDisplay }) {
  const { t } = useTranslation();
  const updateMe = useUpdateMe();
  const save = useMutation({
    mutationFn: (weightDisplay: WeightDisplay) => api.updateProfile({ weightDisplay }),
    onSuccess: (_answer, weightDisplay) =>
      updateMe.set((me) => ({ ...me, profile: me.profile && { ...me.profile, weightDisplay } })),
  });
  return (
    <>
      <Chips
        title={t('progress.display.title')}
        value={save.isPending ? save.variables : value}
        onChange={(next) => save.mutate(next)}
        choices={weightDisplays.map((choice) => ({
          value: choice,
          label: t(`progress.display.${choice}`),
        }))}
      />
      {save.isError ? <Notice kind="error" message={t(apiErrorKey(save.error))} /> : null}
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
