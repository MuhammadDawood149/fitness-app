// Edit goal, pace and target weight (FR-0.22). Recalculates the target (FR-0.17).
import { GoalForm } from '@/forms/GoalForm';
import type { GoalValues } from '@/forms/GoalForm';
import { api } from '@/lib/api';
import { useMe } from '@/lib/queries';
import { EditScreen } from '@/profile/EditScreen';
import { ChangeFlowContext, useChange } from '@/profile/use-change';

export default function EditGoal() {
  const me = useMe().data;
  const change = useChange((values: GoalValues, confirmReplaceCustom) =>
    api.updateProfile({ ...values, confirmReplaceCustom }),
  );
  return (
    <ChangeFlowContext.Provider value={change.flow}>
      <GoalForm
        Frame={EditScreen}
        me={me}
        busy={change.busy}
        error={change.error}
        onSubmit={change.submit}
      />
    </ChangeFlowContext.Provider>
  );
}
