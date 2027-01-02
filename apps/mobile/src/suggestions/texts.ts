// What a suggestion says: its title, before and after, and why, always with the counts (NFR-5.4).
import { useTranslation } from 'react-i18next';
import type { PatternFinding, ProposedChange } from '@easyfit/shared';
import { useFoodName } from '@/food/queries';
import { useExercises } from '@/gym/queries';
import { formatNumber } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { bodyWeightText } from '@/progress/labels';
import { ratingWord } from '@/progress/Rating';

export interface ChangeTexts {
  title: string;
  before: string;
  after: string;
  why: string;
}

type FoodFinding = Extract<PatternFinding, { kind: 'food_symptom' }>;

export function useSuggestionTexts() {
  const { t } = useTranslation();
  const { byId } = useExercises();
  const foodName = useFoodName();
  const profile = useMe().data?.profile;
  const units = profile?.unitSystem ?? 'metric';
  const exercise = (id: string) => byId.get(id)?.name ?? t('gym.unknownExercise');
  const kcal = (value: number) => t('day.kcal', { kcal: formatNumber(value) });

  const foodWhy = (
    finding: Pick<FoodFinding, 'foodId' | 'foodName' | 'symptom' | 'evidence'>,
  ): string =>
    t('suggestions.why.food', {
      symptom: t(`progress.symptoms.${finding.symptom}`),
      food: foodName(finding.foodId, finding.foodName),
      ...finding.evidence,
    });

  const painWhy = (
    exerciseId: string,
    bodyPart: Extract<PatternFinding, { kind: 'exercise_pain' }>['bodyPart'],
    evidence: { sessions: number; painSessions: number },
  ) =>
    t('suggestions.why.pain', {
      part: t(`progress.parts.${bodyPart}`),
      exercise: exercise(exerciseId),
      ...evidence,
    });

  function change(item: ProposedChange): ChangeTexts {
    switch (item.type) {
      case 'swap_exercise': {
        const [before, after] = [exercise(item.fromExerciseId), exercise(item.toExerciseId)];
        return {
          title: t('suggestions.swap.title', { exercise: before }),
          before,
          after,
          why: painWhy(item.fromExerciseId, item.bodyPart, item.evidence),
        };
      }
      case 'lighter_week':
        return {
          title: t('suggestions.lighter.title'),
          before: t('suggestions.lighter.before'),
          after: t('suggestions.lighter.after'),
          why: t('suggestions.why.lighter', {
            hard: item.evidence.hardSessions,
            sessions: item.evidence.sessions,
            energy: t(ratingWord(Math.round(item.evidence.averageEnergy))),
          }),
        };
      case 'watch_food':
        return {
          title: t('suggestions.watch.title', { food: foodName(item.foodId, item.foodName) }),
          before: t('suggestions.watch.before'),
          after: t('suggestions.watch.after'),
          why: foodWhy(item),
        };
      case 'adjust_calories': {
        const { goal, trendChangeKg, daysLogged } = item.evidence;
        const faster = goal === 'lose' && item.toKcal > item.fromKcal;
        // People who hide their weight get no weight here either (FR-3.4).
        const shown = profile?.weightDisplay === 'number';
        const weight = bodyWeightText(t, Math.abs(trendChangeKg), units);
        return {
          title: t(
            item.toKcal > item.fromKcal ? 'suggestions.calories.more' : 'suggestions.calories.less',
          ),
          before: kcal(item.fromKcal),
          after: kcal(item.toKcal),
          why: t(
            faster
              ? shown
                ? 'suggestions.why.fastLoss'
                : 'suggestions.why.fastLossHidden'
              : shown
                ? 'suggestions.why.flat'
                : 'suggestions.why.flatHidden',
            { weight, days: daysLogged },
          ),
        };
      }
    }
  }

  function pattern(finding: PatternFinding): string {
    if (finding.kind === 'exercise_pain')
      return painWhy(finding.exerciseId, finding.bodyPart, finding.evidence);
    if (finding.comparable) return foodWhy(finding);
    return t('suggestions.why.always', {
      food: foodName(finding.foodId, finding.foodName),
      symptom: t(`progress.symptoms.${finding.symptom}`),
    });
  }
  return { change, pattern };
}
