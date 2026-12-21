// Edit the training answers (FR-0.18 to FR-0.22). These don't change the calorie target.
import { TrainingForm } from '@/forms/TrainingForm';
import type { TrainingValues } from '@/forms/TrainingForm';
import { api } from '@/lib/api';
import { useMe } from '@/lib/queries';
import { EditScreen } from '@/profile/EditScreen';
import { useChange } from '@/profile/use-change';

export default function EditTraining() {
  const me = useMe().data;
  const change = useChange(async (values: TrainingValues) => {
    await api.saveGym(values);
    return null;
  });
  return (
    <TrainingForm
      Frame={EditScreen}
      me={me}
      busy={change.busy}
      error={change.error}
      onSubmit={change.submit}
      askTrains
    />
  );
}
