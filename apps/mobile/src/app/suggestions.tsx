// Suggestions: the open ones (FR-5.5), possible links (FR-5.2), watched foods with the result of a
// try (FR-5.15), and what was answered, with Undo (FR-5.10).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { PatternFinding, Proposal, SuggestionsResponse, WatchedFood } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { useFoodName } from '@/food/queries';
import { TitledScreen } from '@/food/TitledScreen';
import { Loading } from '@/gym/Loading';
import { api } from '@/lib/api';
import { apiErrorKey, customTargetRefusal } from '@/lib/api-errors';
import { formatDay } from '@/lib/format';
import { SummaryRow } from '@/profile/SummaryRow';
import { AnswerNotice, ProposalCard } from '@/suggestions/ProposalCard';
import { useSuggestionChange, useSuggestions } from '@/suggestions/queries';
import { useSuggestionTexts } from '@/suggestions/texts';
import { fontSize, radius, spacing, themed } from '@/theme';

const PAGE = 5;

export default function Suggestions() {
  const { t } = useTranslation();
  const query = useSuggestions();
  const { data } = query;
  return (
    <TitledScreen title={t('suggestions.title')}>
      <Loading of={[query]} />
      {data ? <Content data={data} /> : null}
      <SummaryRow
        label={t('suggestions.settings.title')}
        value={t(data?.settings.enabled === false ? 'suggestions.off' : 'suggestions.on')}
        onPress={() => router.push('/suggestion-settings')}
      />
    </TitledScreen>
  );
}

function Content({ data }: { data: SuggestionsResponse }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [answered, setAnswered] = useState<Proposal>();
  const [shown, setShown] = useState(PAGE);
  const { open, patterns, watched, decided } = data;
  return (
    <>
      <AnswerNotice answered={answered} />
      {open.map((proposal) => (
        <ProposalCard key={proposal.id} proposal={proposal} onAnswered={setAnswered} />
      ))}
      {open.length === 0 ? (
        <Text>{t(data.settings.enabled ? 'suggestions.none' : 'suggestions.noneOff')}</Text>
      ) : null}

      {patterns.length > 0 ? (
        <View style={styles.section}>
          <Heading text={t('suggestions.patterns.title')} />
          <Text style={styles.small}>{t('suggestions.notDiagnosis')}</Text>
          {patterns.map(({ id, finding }) => (
            <Pattern key={id} id={id} finding={finding} watched={watched} />
          ))}
        </View>
      ) : null}

      {watched.length > 0 ? (
        <View style={styles.section}>
          <Heading text={t('suggestions.watched.title')} />
          {watched.map((food) => (
            <Watched key={food.foodId} food={food} />
          ))}
        </View>
      ) : null}

      {decided.length > 0 ? (
        <View style={styles.section}>
          <Heading text={t('suggestions.decided')} />
          {decided.slice(0, shown).map((proposal) => (
            <Decided key={proposal.id} proposal={proposal} />
          ))}
          {decided.length > shown ? (
            <Button
              label={t('gym.past.more')}
              variant="link"
              onPress={() => setShown(shown + PAGE)}
            />
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function Heading({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <Text style={styles.heading} accessibilityRole="header">
      {text}
    </Text>
  );
}

function Problem({ error }: { error: Error | null }) {
  const { t } = useTranslation();
  if (!error) return null;
  // An old calorie target that is no longer safe is not brought back (P5-D-13).
  const key = customTargetRefusal(error) ? 'suggestions.undoUnsafe' : apiErrorKey(error);
  return <Notice kind="error" message={t(key)} />;
}

function Pattern({
  id,
  finding,
  watched,
}: {
  id: string;
  finding: PatternFinding;
  watched: readonly WatchedFood[];
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { pattern } = useSuggestionTexts();
  const dismiss = useSuggestionChange(() => api.dismissPattern(id));
  const watch = useSuggestionChange((food: Extract<PatternFinding, { kind: 'food_symptom' }>) =>
    api.watchFood(food.foodId, food.symptom),
  );
  const canTry =
    finding.kind === 'food_symptom' &&
    finding.comparable &&
    !watched.some(({ foodId }) => foodId === finding.foodId);
  return (
    <View style={styles.item}>
      <Text style={styles.text}>{pattern(finding)}</Text>
      {finding.kind === 'exercise_pain' && finding.seeProfessional ? (
        <Text style={styles.text}>{t('progress.checkIn.seeDoctor')}</Text>
      ) : null}
      <Problem error={dismiss.error ?? watch.error} />
      {canTry ? (
        <Button
          label={t('suggestions.patterns.try')}
          variant="secondary"
          loading={watch.isPending}
          onPress={() => watch.mutate(finding)}
        />
      ) : null}
      <Button
        label={t('suggestions.patterns.notRelated')}
        variant="link"
        loading={dismiss.isPending}
        onPress={() => dismiss.mutate(undefined)}
      />
    </View>
  );
}

function Watched({ food }: { food: WatchedFood }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const name = useFoodName()(food.foodId, food.foodName);
  const stop = useSuggestionChange(() => api.unwatchFood(food.foodId));
  const { result } = food;
  const symptom = t(`progress.symptoms.${food.symptom}`);
  return (
    <View style={styles.item}>
      <Text style={styles.name}>{name}</Text>
      {result ? (
        <>
          <Text style={styles.text}>
            {t('suggestions.watched.result', {
              symptom,
              beforeWith: result.before.withSymptom,
              beforeDays: result.before.days,
              duringWith: result.during.withSymptom,
              duringDays: result.during.days,
            })}
          </Text>
          {result.daysEaten > 0 ? (
            <Text style={styles.small}>
              {t('suggestions.watched.eaten', { count: result.daysEaten })}
            </Text>
          ) : null}
        </>
      ) : (
        <Text style={styles.text}>
          {t('suggestions.watched.until', { day: formatDay(food.tryUntil), symptom })}
        </Text>
      )}
      <Problem error={stop.error} />
      <Button
        label={t('suggestions.watched.stop')}
        spokenLabel={t('suggestions.watched.stopNamed', { food: name })}
        variant="link"
        loading={stop.isPending}
        onPress={() => stop.mutate(undefined)}
      />
    </View>
  );
}

function Decided({ proposal }: { proposal: Proposal }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { title, before, after } = useSuggestionTexts().change(proposal.change);
  const undo = useSuggestionChange(() => api.undoProposal(proposal.id));
  return (
    <View style={styles.item}>
      <Text style={styles.name}>{title}</Text>
      <Text style={styles.text}>{t('suggestions.beforeAfter', { before, after })}</Text>
      <Text style={styles.small}>
        {t(`suggestions.status.${proposal.status}`, {
          day: formatDay(proposal.decidedOn ?? proposal.createdOn),
        })}
      </Text>
      <Problem error={undo.error} />
      {proposal.canUndo ? (
        <Button
          label={t('home.undo')}
          spokenLabel={t('suggestions.undoNamed', { title })}
          variant="secondary"
          loading={undo.isPending}
          onPress={() => undo.mutate(undefined)}
        />
      ) : null}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    section: { gap: spacing.sm },
    heading: { fontSize: 20, fontWeight: '700', color: colors.text },
    item: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    name: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    text: { fontSize: fontSize.body, color: colors.text },
    small: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
