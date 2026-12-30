// One suggestion with Approve, Later and Decline (FR-5.5). It is calm on purpose: no countdown and
// no warning colours, and "Later" is as easy to tap as "Approve" (section 7).
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Proposal } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { Loading } from '@/gym/Loading';
import { useExercises } from '@/gym/queries';
import { api } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { fontSize, radius, spacing, themed } from '@/theme';
import { useSuggestionChange } from './queries';
import { useSuggestionTexts } from './texts';

type Props = { proposal: Proposal; onAnswered: (answered: Proposal | undefined) => void };

export function ProposalCard({ proposal, onAnswered }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const exercises = useExercises();
  const { title, before, after, why } = useSuggestionTexts().change(proposal.change);
  const answer = useSuggestionChange((kind: 'approve' | 'decline' | 'later') =>
    api.answerProposal(proposal.id, kind),
  );
  const send = (kind: 'approve' | 'decline' | 'later') =>
    answer.mutate(kind, {
      onSuccess: ({ decided }) => onAnswered(decided.find(({ id }) => id === proposal.id)),
    });
  // The names of a swap come from the library.
  if (proposal.change.type === 'swap_exercise' && !exercises.list)
    return <Loading of={[exercises]} />;

  return (
    <View style={styles.card}>
      <Text style={styles.small}>{t('suggestions.one')}</Text>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Line name={t('suggestions.now')} text={before} />
      <Line name={t('suggestions.then')} text={after} strong />
      <Text style={styles.text}>{why}</Text>
      {proposal.change.type === 'watch_food' || proposal.change.type === 'swap_exercise' ? (
        <Text style={styles.small}>{t('suggestions.notDiagnosis')}</Text>
      ) : null}
      {answer.isError ? <Notice kind="error" message={t(apiErrorKey(answer.error))} /> : null}
      <Button
        label={t('suggestions.approve')}
        loading={answer.isPending && answer.variables === 'approve'}
        disabled={answer.isPending}
        onPress={() => send('approve')}
      />
      <Button
        label={t('suggestions.later')}
        variant="secondary"
        disabled={answer.isPending}
        onPress={() => send('later')}
      />
      <Button
        label={t('suggestions.decline')}
        variant="link"
        disabled={answer.isPending}
        onPress={() => send('decline')}
      />
    </View>
  );
}

function Line({ name, text, strong = false }: { name: string; text: string; strong?: boolean }) {
  const styles = useStyles();
  return (
    <View accessible style={styles.line}>
      <Text style={styles.name}>{name}</Text>
      <Text style={[styles.value, strong && styles.strong]}>{text}</Text>
    </View>
  );
}

/** What happened after an answer: a change can be undone, or it no longer fitted (FR-5.7). */
export function AnswerNotice({ answered }: { answered: Proposal | undefined }) {
  const { t } = useTranslation();
  if (answered?.status === 'applied')
    return <Notice kind="success" message={t('suggestions.applied')} />;
  if (answered?.status === 'withdrawn')
    return (
      <Notice
        kind="success"
        message={t(`suggestions.withdrawn.${answered.withdrawnReason ?? 'changed'}`)}
      />
    );
  return null;
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    title: { fontSize: 20, fontWeight: '700', color: colors.text },
    text: { fontSize: fontSize.body, color: colors.text },
    small: { fontSize: fontSize.small, color: colors.textMuted },
    line: { flexDirection: 'row', gap: spacing.md, alignItems: 'baseline' },
    name: { width: 52, fontSize: fontSize.small, color: colors.textMuted },
    value: { flex: 1, fontSize: fontSize.body, color: colors.text },
    strong: { fontWeight: '700' },
  }),
);
