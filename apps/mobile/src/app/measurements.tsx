// The newest body measurements, each with its own chart (FR-3.5, FR-3.6).
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { measures } from '@easyfit/shared';
import type { Measure, UnitSystem } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { LineChart } from '@/components/LineChart';
import { BUST } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TitledScreen } from '@/food/TitledScreen';
import { Loading } from '@/gym/Loading';
import { formatDate } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { lengthIn, lengthText } from '@/progress/labels';
import { useMeasurements } from '@/progress/queries';
import { Fact } from '@/progress/Fact';
import { themed } from '@/theme';

export default function Measurements() {
  const styles = useStyles();
  const { t } = useTranslation();
  const units: UnitSystem = useMe().data?.profile?.unitSystem ?? 'metric';
  const { query, measurements } = useMeasurements();
  const [open, setOpen] = useState<Measure | null>(null);
  const newest = measurements[0];

  const rows = measures.flatMap((measure) => {
    const values = measurements.flatMap(({ date, [measure]: cm }) =>
      cm === null ? [] : [{ date, cm }],
    );
    const [last, before] = values;
    if (!last) return [];
    const difference = before ? Math.round((last.cm - before.cm) * 10) / 10 : null;
    let note = t('progress.measurements.first');
    if (difference === 0) note = t('progress.measurements.same');
    else if (difference !== null)
      note = t(difference < 0 ? 'progress.measurements.less' : 'progress.measurements.more', {
        length: lengthText(t, Math.abs(difference), units),
      });
    return [{ measure, last, note, oldestFirst: values.reverse() }];
  });

  return (
    <TitledScreen title={t('progress.measurements.short')} body={BUST}>
      {newest ? (
        <Text style={styles.muted}>
          {t('progress.measurements.last', { date: formatDate(newest.date) })}
        </Text>
      ) : (
        <Loading of={[query]} />
      )}
      {!newest && !query.isPending ? (
        <Text style={styles.muted}>{t('progress.measurements.none')}</Text>
      ) : null}
      <View>
        {rows.map(({ measure, last, note, oldestFirst }) => {
          const name = t(`progress.measures.${measure}`);
          const value = lengthText(t, last.cm, units);
          const [first] = oldestFirst;
          return (
            <View key={measure}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('day.named', { name, date: value })}
                accessibilityHint={t('progress.measurements.chart')}
                accessibilityState={{ expanded: open === measure }}
                onPress={() => setOpen(open === measure ? null : measure)}
              >
                <Fact name={name} note={note} value={value} />
              </Pressable>
              {open === measure && first ? (
                <LineChart
                  points={oldestFirst.map(({ date, cm }) => ({
                    x: Date.parse(date),
                    y: lengthIn(cm, units),
                  }))}
                  formatY={(length) =>
                    t(units === 'metric' ? 'progress.cm' : 'progress.in', { length })
                  }
                  from={formatDate(first.date)}
                  to={formatDate(last.date)}
                  summary={t('progress.measurements.chartSpoken', {
                    name,
                    ...{ from: formatDate(first.date), to: formatDate(last.date) },
                    ...{ first: lengthText(t, first.cm, units), last: value },
                  })}
                />
              ) : null}
            </View>
          );
        })}
      </View>
      <Button label={t('progress.measurements.add')} onPress={() => router.push('/measure')} />
    </TitledScreen>
  );
}

const useStyles = themed((colors) => ({ muted: { color: colors.textMuted } }));
