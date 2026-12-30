// The numbers of a past week, Monday to Sunday, and the weeks before it (FR-3.17, FR-3.18).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { addDays } from '@easyfit/shared';
import type { UnitSystem } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { BUST, useHeroText } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TitledScreen } from '@/food/TitledScreen';
import { Loading } from '@/gym/Loading';
import { formatDay, formatMacro, formatNumber } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { SummaryRow } from '@/profile/SummaryRow';
import { Fact } from '@/progress/Fact';
import { bodyWeightText } from '@/progress/labels';
import { useWeeks, useWeekSummary } from '@/progress/queries';
import { ratingWord } from '@/progress/Rating';
import { fontSize, themed } from '@/theme';

const PAGE = 8;

export default function WeeklySummaryScreen() {
  const heroText = useHeroText();
  const styles = useStyles();
  const { t } = useTranslation();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const weeks = useWeeks();
  const [chosen, setChosen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const list = weeks.data?.weeks ?? [];
  const week = chosen ?? list[0];
  const query = useWeekSummary(week);
  const summary = query.data?.summary;
  const weekText = (monday: string) =>
    t('progress.week.dates', { from: formatDay(monday), to: formatDay(addDays(monday, 6)) });
  const nothing = t('progress.week.nothing');

  function weightText(kg: number | null) {
    if (kg === null) return nothing;
    if (kg === 0) return t('progress.measurements.same');
    const length = bodyWeightText(t, Math.abs(kg), units);
    return t(kg < 0 ? 'progress.measurements.less' : 'progress.measurements.more', { length });
  }

  return (
    <TitledScreen
      title={
        summary
          ? t('progress.week.ofSeven', { days: summary.daysLogged })
          : t('progress.week.title')
      }
      body={BUST}
      notes={
        week && summary ? (
          <>
            <Text style={heroText.line}>{t('progress.week.daysLogged')}</Text>
            <Text style={heroText.small}>{weekText(week)}</Text>
          </>
        ) : null
      }
    >
      <Loading of={week ? [weeks, query] : [weeks]} />
      {weeks.data && !week ? <Text>{t('progress.week.none')}</Text> : null}
      {summary ? (
        <View>
          <Fact
            name={t('progress.week.food')}
            note={
              summary.averageTargetKcal === null
                ? t('progress.week.average')
                : t('progress.week.averageOf', { target: formatNumber(summary.averageTargetKcal) })
            }
            value={
              summary.averageKcal === null
                ? nothing
                : t('day.kcal', { kcal: formatNumber(summary.averageKcal) })
            }
          />
          <Fact
            name={t('progress.week.protein')}
            note={t('progress.week.average')}
            value={
              summary.averageProteinG === null
                ? nothing
                : t('progress.week.grams', { grams: formatNumber(summary.averageProteinG) })
            }
          />
          <Fact
            name={t('progress.week.workouts')}
            value={
              summary.workoutsPlanned === null
                ? String(summary.workoutsDone)
                : t('progress.week.of', {
                    done: summary.workoutsDone,
                    planned: summary.workoutsPlanned,
                  })
            }
          />
          <Fact
            name={t('progress.weight')}
            note={t('progress.week.trend')}
            value={weightText(summary.weightChangeKg)}
          />
          <Fact
            name={t('progress.checkIn.energy')}
            note={t('progress.week.average')}
            value={
              summary.averageEnergy === null
                ? nothing
                : t(ratingWord(Math.round(summary.averageEnergy)))
            }
          />
          <Fact
            name={t('progress.week.sleep')}
            note={t('progress.week.average')}
            value={
              summary.averageSleepHours === null
                ? nothing
                : t('progress.checkIn.hours', { hours: formatMacro(summary.averageSleepHours) })
            }
          />
          <Fact
            name={t('progress.week.symptom')}
            value={
              summary.commonSymptom === null
                ? t('progress.week.noSymptom')
                : t(`progress.symptoms.${summary.commonSymptom}`)
            }
          />
        </View>
      ) : null}
      {list.length > 1 ? (
        <View>
          <Text style={styles.heading} accessibilityRole="header">
            {t('progress.week.others')}
          </Text>
          {list
            .filter((monday) => monday !== week)
            .slice(0, shown)
            .map((monday) => (
              <SummaryRow
                key={monday}
                label={t('progress.week.weekOf')}
                value={weekText(monday)}
                onPress={() => setChosen(monday)}
              />
            ))}
          {list.length - 1 > shown ? (
            <Button
              label={t('gym.past.more')}
              variant="link"
              onPress={() => setShown(shown + PAGE)}
            />
          ) : null}
        </View>
      ) : null}
    </TitledScreen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
  }),
);
