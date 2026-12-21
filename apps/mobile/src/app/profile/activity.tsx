// Edit the activity level (FR-0.22). Recalculates the target (FR-0.17).
import { ActivityForm } from '@/forms/ActivityForm';
import type { ActivityValues } from '@/forms/ActivityForm';
import { api } from '@/lib/api';
import { useMe } from '@/lib/queries';
import { EditScreen } from '@/profile/EditScreen';
import { ChangeFlowContext, useChange } from '@/profile/use-change';

export default function EditActivity() {
  const me = useMe().data;
  const change = useChange((values: ActivityValues, confirmReplaceCustom) =>
    api.updateProfile({ ...values, confirmReplaceCustom }),
  );
  return (
    <ChangeFlowContext.Provider value={change.flow}>
      <ActivityForm
        Frame={EditScreen}
        me={me}
        busy={change.busy}
        error={change.error}
        onSubmit={change.submit}
      />
    </ChangeFlowContext.Provider>
  );
}
