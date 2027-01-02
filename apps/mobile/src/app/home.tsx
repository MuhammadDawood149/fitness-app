// Home: today's workout (FR-2.11) and the food diary of one day (FR-1.23 to FR-1.30). It opens on
// today.
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { addDays } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Screen, useHeroText } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import type { BodyWish } from '@/body/stage';
import { BottomBar } from '@/food/BottomBar';
import { DateBar } from '@/food/DateBar';
import { DaySummary, EatenNotes } from '@/food/DaySummary';
import { LoadProblem } from '@/food/LoadProblem';
import { MealCard } from '@/food/MealCard';
import { useWaiting } from '@/food/offline';
import { useDay, useDismissRefused, useFoodName, useRestoreEntry } from '@/food/queries';
import { TodayCard } from '@/gym/TodayCard';
import { apiErrorKey } from '@/lib/api-errors';
import { useToday } from '@/lib/dates';
import { formatDay, formatNumber } from '@/lib/format';
import { useMe } from '@/lib/queries';
import {
  ChangeProblems,
  CheckInCard,
  LastWeekRow,
  WaterCard,
  WeightCard,
} from '@/progress/HomeCards';
import { useAppConfig } from '@/launch/UpdateGate';
import { useDayProgress } from '@/progress/queries';
import { HomeSuggestion } from '@/suggestions/HomeSuggestion';
import { fontSize, spacing, themed, useColors } from '@/theme';

/** How long "Undo" is offered (FR-1.28). */
const UNDO_MS = 5000;

/** The body on this screen; the liquid shows how much of the target is eaten. */
const STANDING: BodyWish = { x: 302, feetY: 466, size: 232, turn: -0.42 };
const NOTHING_YET = '…';

export default function Home() {
  const heroText = useHeroText();
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const foodName = useFoodName();
  const maintenance = useAppConfig()?.maintenance === true;
  const me = useMe().data;
  const today = useToday();
  // Empty means "today", so the app moves on by itself when a new day starts.
  const [chosen, setChosen] = useState<string | null>(null);
  const date = chosen ?? today;
  const day = useDay(date);
  const progress = useDayProgress(day.data);
  const waiting = useWaiting() ?? [];
  const waitingIds = new Set(waiting.map((item) => item.body.id));
  const refused = waiting.filter((item) => item.refused);
  const dismiss = useDismissRefused();

  // The edit screen passes the entry it just deleted, for Undo.
  const { removedId, removedName } = useLocalSearchParams<{
    removedId?: string;
    removedName?: string;
  }>();
  const navigation = useNavigation();
  const restore = useRestoreEntry();
  useEffect(() => {
    if (!removedId) return;
    const timer = setTimeout(
      () => navigation.setParams({ removedId: undefined, removedName: undefined } as never),
      UNDO_MS,
    );
    return () => clearTimeout(timer);
  }, [removedId, navigation]);

  // From today on, the profile's target counts: it is there before the day has loaded, and right
  // at once after the user changed it. Past days keep the target they had (FR-1.23).
  const current = me?.target ?? day.data?.target;
  const target = date >= today ? current : (day.data?.target ?? current);

  const eaten = day.data?.totals ?? null;
  const left = eaten && target ? Math.abs(target.kcal - eaten.kcal) : null;
  const full = eaten && target ? eaten.kcal / target.kcal : 0;
  const body = useMemo<BodyWish>(() => ({ ...STANDING, liquid: full }), [full]);

  return (
    <Screen
      hero={{
        top: (
          <>
            <Text style={heroText.small}>
              {t('home.greeting', { name: me?.profile?.displayName ?? '' })}
            </Text>
            <ThemeSwitch />
          </>
        ),
        title: left === null ? NOTHING_YET : formatNumber(left),
        spokenTitle:
          left === null
            ? t('app.loading')
            : `${formatNumber(left)} ${t(full > 1 ? 'home.over' : 'home.left')}`,
        notes: target ? <EatenNotes eaten={eaten} target={target} /> : null,
        body,
        height: 482,
      }}
      footer={
        <>
          {removedId ? (
            <BottomBar
              message={t('home.undoMessage', { name: removedName ?? '' })}
              action={t('home.undo')}
              onAction={() =>
                restore.mutate(removedId, {
                  onSuccess: () =>
                    navigation.setParams({ removedId: undefined, removedName: undefined } as never),
                })
              }
              loading={restore.isPending}
            />
          ) : null}
          <TabBar current="home" />
        </>
      }
    >
      <DateBar
        date={date}
        today={today}
        latest={addDays(today, 1)}
        onChange={(next) => setChosen(next === today ? null : next)}
      />

      {target ? (
        <DaySummary eaten={eaten} target={target}>
          {date === today && me?.target ? (
            <View>
              <Text style={styles.note}>
                {t(me.target.isCustom ? 'home.own' : 'onboarding.targets.reason')}
              </Text>
              {me.target.limitApplied ? (
                <Text style={styles.note}>
                  {t(`onboarding.targets.limits.${me.target.limitApplied}`)}
                </Text>
              ) : null}
              {me.target.lessPrecise ? (
                <Text style={styles.note}>{t('onboarding.targets.lessPrecise')}</Text>
              ) : null}
            </View>
          ) : null}
        </DaySummary>
      ) : null}

      <ChangeProblems />
      {date === today ? (
        <>
          {progress && !progress.checkedIn ? <CheckInCard today={today} /> : null}
          <LastWeekRow today={today} />
          <HomeSuggestion />
          <TodayCard today={today} />
          <WeightCard today={today} />
        </>
      ) : null}
      {progress && date <= today ? <WaterCard date={date} water={progress.water} /> : null}

      {maintenance ? <Notice kind="success" message={t('update.maintenance')} /> : null}
      {day.offline && day.data ? <Text style={styles.offline}>{t('offline.note')}</Text> : null}
      {refused.map(({ body, food }) => (
        <View key={body.id} style={styles.refused}>
          <Notice
            kind="error"
            message={t('offline.refused', {
              name: foodName(food.id, food.name),
              day: formatDay(body.date),
            })}
          />
          <Button
            label={t('offline.dismiss')}
            variant="secondary"
            onPress={() => dismiss.mutate(body.id)}
          />
        </View>
      ))}
      {restore.isError ? <Notice kind="error" message={t(apiErrorKey(restore.error))} /> : null}
      {day.isError && !day.data ? <LoadProblem query={day} /> : null}
      {day.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('app.loading')} />
      ) : null}
      {day.data?.meals.map((meal) => (
        <MealCard
          key={meal.meal}
          meal={meal}
          waiting={waitingIds}
          onAdd={() => router.push({ pathname: '/add-food', params: { date, meal: meal.meal } })}
          onCopy={() => router.push({ pathname: '/copy-meal', params: { date, meal: meal.meal } })}
          onOpen={(entry) =>
            router.push({ pathname: '/entry', params: { date, entryId: entry.id } })
          }
        />
      ))}
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    offline: { fontSize: fontSize.small, color: colors.text, textAlign: 'center' },
    refused: { gap: spacing.sm },
    note: { fontSize: fontSize.small, color: colors.textMuted, textAlign: 'center' },
  }),
);
