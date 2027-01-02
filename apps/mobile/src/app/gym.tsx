// Gym: the active plan with its week and days (FR-2.9, FR-2.10, FR-2.26), or the way to get one.
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { weekdayOf } from '@easyfit/shared';
import type { Plan } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { BUST, Screen, useHeroText } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import type { BodyWish } from '@/body/stage';
import { Notice } from '@/components/Notice';
import { isOffline } from '@/food/offline';
import { inLanguage } from '@/i18n/names';
import { DayCard } from '@/gym/DayCard';
import { startDraft } from '@/gym/draft';
import { Loading } from '@/gym/Loading';
import { dayState } from '@/gym/progress';
import {
  useActivePlan,
  useExercises,
  useGymAnswers,
  useLoadWorkouts,
  useWeek,
} from '@/gym/queries';
import { dayOn, useStart } from '@/gym/start';
import { WeekStrip } from '@/gym/WeekStrip';
import { dropFinished, keepFinished, useWorkouts } from '@/gym/workouts';
import { useToday } from '@/lib/dates';
import { formatDay, weekdayName } from '@/lib/format';
import { fontSize, radius, spacing, themed } from '@/theme';

const STANDING: BodyWish = { x: 306, feetY: 468, size: 232, turn: -0.42 };

export default function Gym() {
  const styles = useStyles();
  const { t } = useTranslation();
  const trains = useGymAnswers()?.trains === true;
  const query = useActivePlan(trains);
  const plan = query.data?.plan;
  const date = useToday();
  const week = useWeek(date);
  const now = plan?.days.find((day) => day.weekday === weekdayOf(date));
  const heroText = useHeroText();
  useLoadWorkouts(date);

  return (
    <Screen
      footer={<TabBar current="gym" />}
      hero={{
        top: (
          <>
            <Text style={heroText.small}>{inLanguage(plan?.name ?? '')}</Text>
            <ThemeSwitch />
          </>
        ),
        title: plan ? (now ? inLanguage(now.name) : t('gym.restDay')) : t('gym.title'),
        notes: plan ? (
          <WeekStrip
            days={plan.days}
            today={weekdayOf(date)}
            stateOf={(day) => dayState(day, plan, week, date)}
          />
        ) : null,
        body: plan ? STANDING : BUST,
        height: plan ? 484 : undefined,
      }}
    >
      <KeptWorkouts />
      {!trains ? (
        <Card title={t('gym.start.title')} body={t('gym.start.body')}>
          <Button label={t('gym.start.button')} onPress={() => router.push('/start-training')} />
        </Card>
      ) : null}
      {trains && query.data === undefined ? <Loading of={[query]} /> : null}
      {trains && plan === null ? (
        <Card title={t('gym.noPlan.title')} body={t('gym.noPlan.body')}>
          <Button label={t('gym.noPlan.button')} onPress={() => router.push('/choose-plan')} />
        </Card>
      ) : null}
      {trains && isOffline(query.error) && query.data ? (
        <Text style={styles.muted}>{t('offline.note')}</Text>
      ) : null}
      {trains && plan ? <PlanOverview plan={plan} /> : null}
      {trains ? (
        <Button
          label={t('gym.past.title')}
          variant="link"
          onPress={() => router.push('/workout-history')}
        />
      ) : null}
      <Button label={t('gym.library')} variant="link" onPress={() => router.push('/exercises')} />
    </Screen>
  );
}

function PlanOverview({ plan }: { plan: Plan }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const limits = useGymAnswers()?.limitsNote;
  const exercises = useExercises();
  const date = useToday();
  const today = weekdayOf(date);
  const week = useWeek(date);
  const start = useStart();
  const stateOf = (day: Plan['days'][number]) => dayState(day, plan, week, date);
  const now = plan.days.find((day) => day.weekday === today);

  function edit() {
    startDraft(plan);
    router.push('/edit-plan');
  }

  return (
    <>
      {limits ? <Text style={styles.limits}>{t('gym.limits', { note: limits })}</Text> : null}
      {plan.lightUntil && plan.lightUntil >= date ? (
        <Notice kind="success" message={t('gym.lighter', { day: formatDay(plan.lightUntil) })} />
      ) : null}
      <Loading of={[exercises]} />
      {exercises.list
        ? plan.days.map((day) => {
            const weekday = day.weekday === null ? t('gym.anyDay') : weekdayName(day.weekday);
            const state = stateOf(day);
            return (
              <DayCard
                key={day.id}
                name={day.name}
                note={
                  state === 'open'
                    ? weekday
                    : t('day.named', { name: weekday, date: t(`gym.status.${state}`) })
                }
                exercises={dayOn(date, day, plan).exercises}
                library={exercises.byId}
              >
                {start && day.exercises.length > 0 ? (
                  <Button
                    label={t('gym.startDay')}
                    spokenLabel={t('gym.startNamed', { name: inLanguage(day.name) })}
                    variant={day === now && state !== 'done' ? 'primary' : 'secondary'}
                    large
                    onPress={() => start(day)}
                  />
                ) : null}
              </DayCard>
            );
          })
        : null}
      <Button label={t('gym.edit')} variant="secondary" onPress={edit} disabled={!exercises.list} />
      <Button label={t('gym.change')} variant="link" onPress={() => router.push('/choose-plan')} />
    </>
  );
}

/** The workout that is going on, and finished ones that aren't sent yet. */
function KeptWorkouts() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { ongoing, finished } = useWorkouts();
  const refused = finished.filter((item) => item.refused);
  const waiting = finished.length - refused.length;
  return (
    <>
      {ongoing ? (
        <Card title={inLanguage(ongoing.name)} body={t('gym.goingOn')}>
          <Button label={t('gym.continue')} large onPress={() => router.push('/workout')} />
        </Card>
      ) : null}
      {waiting > 0 ? (
        <Text style={styles.muted}>{t('gym.waiting', { count: waiting })}</Text>
      ) : null}
      {refused.map(({ workout }) => (
        <View key={workout.id}>
          <Notice
            kind="error"
            message={t('gym.refused', {
              name: inLanguage(workout.name),
              day: formatDay(workout.date),
            })}
          />
          <Button
            label={t('common.tryAgain')}
            variant="link"
            onPress={() => keepFinished(workout)}
          />
          <Button
            label={t('gym.deleteWorkout')}
            variant="link"
            onPress={() => dropFinished(workout.id)}
          />
        </View>
      ))}
    </>
  );
}

function Card({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <Text style={styles.plan}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {children}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    plan: { fontSize: 18, fontWeight: '700', color: colors.text },
    body: { fontSize: fontSize.body, color: colors.text, lineHeight: 22 },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    card: {
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    limits: {
      fontSize: fontSize.small,
      color: colors.text,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
  }),
);
