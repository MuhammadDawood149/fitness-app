// Gym: the active plan with its week and days (FR-2.9, FR-2.10, FR-2.26), or the way to get one.
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { weekdayOf } from '@easyfit/shared';
import type { Plan } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { isOffline } from '@/food/offline';
import { DayCard } from '@/gym/DayCard';
import { startDraft } from '@/gym/draft';
import { Loading } from '@/gym/Loading';
import { useActivePlan, useExercises, useGymAnswers } from '@/gym/queries';
import { WeekStrip } from '@/gym/WeekStrip';
import { useToday } from '@/lib/dates';
import { weekdayName } from '@/lib/format';
import { colors, fontSize, radius, spacing } from '@/theme';

export default function Gym() {
  const { t } = useTranslation();
  const trains = useGymAnswers()?.trains === true;
  const query = useActivePlan(trains);
  const plan = query.data?.plan;

  return (
    <Screen footer={<TabBar current="gym" />}>
      <Text style={styles.title} accessibilityRole="header">
        {t('gym.title')}
      </Text>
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
      <Button label={t('gym.library')} variant="link" onPress={() => router.push('/exercises')} />
    </Screen>
  );
}

function PlanOverview({ plan }: { plan: Plan }) {
  const { t } = useTranslation();
  const limits = useGymAnswers()?.limitsNote;
  const exercises = useExercises();
  const today = weekdayOf(useToday());
  const now = plan.days.find((day) => day.weekday === today);

  function edit() {
    startDraft(plan);
    router.push('/edit-plan');
  }

  return (
    <>
      <View>
        <Text style={styles.plan}>{plan.name}</Text>
        <Text style={styles.muted}>
          {t('gym.todayIs', { workout: now?.name ?? t('gym.restDay') })}
        </Text>
      </View>
      <WeekStrip days={plan.days} today={today} />
      {limits ? <Text style={styles.limits}>{t('gym.limits', { note: limits })}</Text> : null}
      <Loading of={[exercises]} />
      {exercises.list
        ? plan.days.map((day) => (
            <DayCard
              key={day.id}
              name={day.name}
              note={day.weekday === null ? t('gym.anyDay') : weekdayName(day.weekday)}
              exercises={day.exercises}
              library={exercises.byId}
            />
          ))
        : null}
      <Button label={t('gym.edit')} variant="secondary" onPress={edit} disabled={!exercises.list} />
      <Button label={t('gym.change')} variant="link" onPress={() => router.push('/choose-plan')} />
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
  return (
    <View style={styles.card}>
      <Text style={styles.plan}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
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
});
