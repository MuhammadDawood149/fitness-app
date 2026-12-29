// Home: today's workout (FR-2.11) and the food diary of one day (FR-1.23 to FR-1.30). It opens on
// today.
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { addDays } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { BottomBar } from '@/food/BottomBar';
import { DateBar } from '@/food/DateBar';
import { DaySummary } from '@/food/DaySummary';
import { LoadProblem } from '@/food/LoadProblem';
import { MealCard } from '@/food/MealCard';
import { useWaiting } from '@/food/offline';
import { useDay, useDismissRefused, useRestoreEntry } from '@/food/queries';
import { TodayCard } from '@/gym/TodayCard';
import { apiErrorKey } from '@/lib/api-errors';
import { useToday } from '@/lib/dates';
import { formatDay } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { colors, fontSize, spacing } from '@/theme';

/** How long "Undo" is offered (FR-1.28). */
const UNDO_MS = 5000;

export default function Home() {
  const { t } = useTranslation();
  const me = useMe().data;
  const today = useToday();
  // Empty means "today", so the app moves on by itself when a new day starts.
  const [chosen, setChosen] = useState<string | null>(null);
  const date = chosen ?? today;
  const day = useDay(date);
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

  return (
    <Screen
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
      <View style={styles.top}>
        <Text style={styles.greeting} accessibilityRole="header">
          {t('home.greeting', { name: me?.profile?.displayName ?? '' })}
        </Text>
        <Button label={t('home.profile')} variant="link" onPress={() => router.push('/profile')} />
      </View>

      <DateBar
        date={date}
        today={today}
        latest={addDays(today, 1)}
        onChange={(next) => setChosen(next === today ? null : next)}
      />

      {target ? (
        <DaySummary eaten={day.data?.totals ?? null} target={target}>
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

      {date === today ? <TodayCard today={today} /> : null}

      {day.offline && day.data ? <Text style={styles.offline}>{t('offline.note')}</Text> : null}
      {refused.map(({ body, food }) => (
        <View key={body.id} style={styles.refused}>
          <Notice
            kind="error"
            message={t('offline.refused', { name: food.name, day: formatDay(body.date) })}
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

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  greeting: { flex: 1, fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  offline: { fontSize: fontSize.small, color: colors.text, textAlign: 'center' },
  refused: { gap: spacing.sm },
  note: { fontSize: fontSize.small, color: colors.textMuted, textAlign: 'center' },
});
