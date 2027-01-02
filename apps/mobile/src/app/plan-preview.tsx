// A template with every day and exercise, the proposed weekdays, and "Use this plan" (FR-2.5,
// FR-2.7, FR-2.10).
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { defaultWeekdays } from '@easyfit/shared';
import type { TemplateResponse } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { TitledScreen } from '@/food/TitledScreen';
import { inLanguage } from '@/i18n/names';
import { DayCard } from '@/gym/DayCard';
import { Loading } from '@/gym/Loading';
import { setWeekday } from '@/gym/plan';
import { useCreatePlan, useExercises, useKnownPlan, useTemplate } from '@/gym/queries';
import { WeekdayPicker } from '@/gym/WeekdayPicker';
import { apiErrorKey } from '@/lib/api-errors';
import { fontSize, themed } from '@/theme';

export default function PlanPreview() {
  const { t } = useTranslation();
  const { templateId = '' } = useLocalSearchParams<{ templateId?: string }>();
  const query = useTemplate(templateId);
  const exercises = useExercises();
  const template = query.data?.template;
  return (
    <TitledScreen title={template ? inLanguage(template.name) : t('gym.choose.title')}>
      <Loading of={[query, exercises]} />
      {template && exercises.list ? <Preview template={template} library={exercises.byId} /> : null}
    </TitledScreen>
  );
}

function Preview({
  template,
  library,
}: {
  template: TemplateResponse['template'];
  library: ReturnType<typeof useExercises>['byId'];
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [days, setDays] = useState(() =>
    defaultWeekdays(template.days.length).map((weekday): { weekday: number | null } => ({
      weekday,
    })),
  );
  const hasPlan = Boolean(useKnownPlan());
  const create = useCreatePlan();

  return (
    <>
      <Text style={styles.text}>{inLanguage(template.description)}</Text>
      <Text style={styles.text}>{t('gym.preview.weekdays')}</Text>
      {template.days.map((day, i) => (
        <DayCard key={i} name={day.name} exercises={day.exercises} library={library}>
          <WeekdayPicker
            title={t('gym.weekdayOf', { name: inLanguage(day.name) })}
            value={days[i]?.weekday ?? null}
            onChange={(weekday) => setDays(setWeekday(days, i, weekday))}
          />
        </DayCard>
      ))}
      {hasPlan ? <Text style={styles.text}>{t('gym.preview.replaces')}</Text> : null}
      {create.error ? <Notice kind="error" message={t(apiErrorKey(create.error))} /> : null}
      <Button
        label={t('gym.preview.use')}
        loading={create.isPending}
        onPress={() =>
          create.mutate(
            { templateId: template.id, weekdays: days.flatMap((day) => day.weekday ?? []) },
            { onSuccess: () => router.dismissTo('/gym') },
          )
        }
      />
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    text: { fontSize: fontSize.body, color: colors.text, lineHeight: 22 },
  }),
);
