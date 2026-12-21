// Edit name, body type and date of birth (FR-0.22). An under-16 date is refused (D-48).
import { AboutYouForm } from '@/forms/AboutYouForm';
import type { AboutYouValues } from '@/forms/AboutYouForm';
import { api } from '@/lib/api';
import { useMe } from '@/lib/queries';
import { EditScreen } from '@/profile/EditScreen';
import { ChangeFlowContext, useChange } from '@/profile/use-change';

export default function EditAbout() {
  const me = useMe().data;
  const change = useChange((values: AboutYouValues, confirmReplaceCustom) =>
    api.updateProfile({ ...values, confirmReplaceCustom }),
  );
  return (
    <ChangeFlowContext.Provider value={change.flow}>
      <AboutYouForm
        Frame={EditScreen}
        me={me}
        busy={change.busy}
        error={change.error}
        onSubmit={change.submit}
      />
    </ChangeFlowContext.Provider>
  );
}
