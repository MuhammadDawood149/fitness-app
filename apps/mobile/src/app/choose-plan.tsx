// Choosing a plan: the suggested one with its reason (FR-2.6), or any template, filtered by days
// and equipment (FR-2.5).
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { equipmentSchema } from '@easyfit/shared';
import type { Equipment, Template } from '@easyfit/shared';
import { TitledScreen } from '@/food/TitledScreen';
import { inLanguage } from '@/i18n/names';
import { Chips } from '@/gym/Chips';
import { Loading } from '@/gym/Loading';
import { closestDays } from '@/gym/plan';
import { useGymAnswers, useSuggestion, useTemplates } from '@/gym/queries';
import { fontSize, radius, spacing, themed } from '@/theme';

const DAYS = [2, 3, 4, 5, 6];

export default function ChoosePlan() {
  const styles = useStyles();
  const { t } = useTranslation();
  const gym = useGymAnswers();
  const suggestion = useSuggestion(gym);
  const templates = useTemplates();
  const all = templates.data?.templates ?? [];
  const level = gym?.experience === 'beginner' ? 'beginner' : 'intermediate';

  const [equipment, setEquipment] = useState<Equipment>(gym?.equipment ?? 'full_gym');
  const [chosenDays, setChosenDays] = useState<number | null>(null);
  const wanted = gym?.daysPerWeek ?? 3;
  // Until the user picks a number: their own, or the closest there is a plan for.
  const days = chosenDays ?? closestDays(all, equipment, wanted);
  const found = all
    .filter((template) => template.daysPerWeek === days && template.equipment === equipment)
    // The version for the user's own level first.
    .sort((a, b) => Number(b.level === level) - Number(a.level === level));

  return (
    <TitledScreen title={t('gym.choose.title')}>
      {gym?.planChoice === 'suggest' ? (
        <>
          <Loading of={[suggestion]} />
          {suggestion.data && gym.experience && gym.equipment ? (
            <View style={styles.suggestion}>
              <Text style={styles.heading}>{t('gym.choose.suggested')}</Text>
              <Text style={styles.text}>
                {t('gym.choose.reason', {
                  days: wanted,
                  experience: t(`onboarding.trainingDetails.${gym.experience}`).toLowerCase(),
                  equipment: t(`onboarding.trainingDetails.${gym.equipment}`).toLowerCase(),
                })}
              </Text>
              <TemplateRow template={suggestion.data.template} />
              {suggestion.data.fewerDays ? (
                <Text style={styles.text}>
                  {t('gym.choose.fewerDays', { days: suggestion.data.template.daysPerWeek })}
                </Text>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}

      <Text style={styles.heading} accessibilityRole="header">
        {t('gym.choose.all')}
      </Text>
      <Chips<number>
        title={t('onboarding.trainingDetails.days')}
        value={days}
        onChange={setChosenDays}
        choices={DAYS.map((count) => ({ value: count, label: String(count) }))}
      />
      <Chips<Equipment>
        title={t('onboarding.trainingDetails.equipment')}
        value={equipment}
        onChange={setEquipment}
        choices={equipmentSchema.options.map((value) => ({
          value,
          label: t(`onboarding.trainingDetails.${value}`),
        }))}
      />
      <Loading of={[templates]} />
      {templates.data && chosenDays === null && days < wanted ? (
        <Text style={styles.text}>{t('gym.choose.fewerDays', { days })}</Text>
      ) : null}
      {found.map((template) => (
        <TemplateRow key={template.id} template={template} />
      ))}
      {templates.data && found.length === 0 ? (
        <Text style={styles.text}>
          {t('gym.choose.none', { days: closestDays(all, equipment, days) })}
        </Text>
      ) : null}
    </TitledScreen>
  );
}

function TemplateRow({ template }: { template: Template }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const line = t('gym.choose.line', {
    days: template.daysPerWeek,
    level: t(`gym.levels.${template.level}`),
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={inLanguage(template.name)}
      accessibilityHint={line}
      onPress={() =>
        router.push({ pathname: '/plan-preview', params: { templateId: template.id } })
      }
      style={({ pressed }) => [styles.template, pressed && styles.pressed]}
    >
      <Text style={styles.name}>{inLanguage(template.name)}</Text>
      <Text style={styles.muted}>{line}</Text>
      <Text style={styles.muted}>{inLanguage(template.description)}</Text>
    </Pressable>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    suggestion: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    heading: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    text: { fontSize: fontSize.small, color: colors.text, lineHeight: 20 },
    template: {
      gap: 2,
      padding: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
    },
    pressed: { opacity: 0.6 },
    name: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    muted: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
