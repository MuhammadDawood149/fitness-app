// The newest suggestion on Home (FR-5.5). The others wait in Suggestions.
import { useState } from 'react';
import type { Proposal } from '@easyfit/shared';
import { AnswerNotice, ProposalCard } from './ProposalCard';
import { useSuggestions } from './queries';

export function HomeSuggestion() {
  const first = useSuggestions().data?.open[0];
  const [answered, setAnswered] = useState<Proposal>();
  // One at a time: after an answer, the next one waits until the user comes back.
  const [done, setDone] = useState(false);
  if (done) return <AnswerNotice answered={answered} />;
  if (!first) return null;
  return (
    <ProposalCard
      key={first.id}
      proposal={first}
      onAnswered={(proposal) => {
        setAnswered(proposal);
        setDone(true);
      }}
    />
  );
}
