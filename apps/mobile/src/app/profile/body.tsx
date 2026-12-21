// Edit units, height and weight (FR-0.22). A new weight is saved as today's dated entry
// (FR-0.23); height or weight changes recalculate the target (FR-0.17, T-9).
import type { ChangeResponse } from '@easyfit/shared';
import { BodyForm } from '@/forms/BodyForm';
import type { BodyValues } from '@/forms/BodyForm';
import { api } from '@/lib/api';
import { useMe } from '@/lib/queries';
import { EditScreen } from '@/profile/EditScreen';
import { ChangeFlowContext, useChange } from '@/profile/use-change';

export default function EditBody() {
  const me = useMe().data;
  const change = useChange(
    async (values: BodyValues, confirmReplaceCustom): Promise<ChangeResponse | null> => {
      const profile = me?.profile;
      const profileChanged =
        values.unitSystem !== profile?.unitSystem || values.heightCm !== profile?.heightCm;
      const weightChanged = values.weightKg !== me?.currentWeight?.weightKg;

      // Only what changed is sent, and both calls get the same answer to "replace or keep?".
      // If either one asks, the question is shown and the whole change is sent again with the
      // answer; sending the same answers twice is harmless (D-49).
      let result: ChangeResponse | null = null;
      if (profileChanged) {
        result = await api.updateProfile({
          unitSystem: values.unitSystem,
          heightCm: values.heightCm,
          confirmReplaceCustom,
        });
        if (result.needsConfirm) return result;
      }
      if (weightChanged) result = await api.saveWeight(values.weightKg, confirmReplaceCustom);
      return result;
    },
  );
  return (
    <ChangeFlowContext.Provider value={change.flow}>
      <BodyForm
        Frame={EditScreen}
        me={me}
        busy={change.busy}
        error={change.error}
        onSubmit={change.submit}
      />
    </ChangeFlowContext.Provider>
  );
}
