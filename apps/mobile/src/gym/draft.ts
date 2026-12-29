// The plan while it is edited, before "Save". Several screens work on it. It is only in memory,
// and not in the query cache: that one updates the screen a moment later, which is too late for
// text fields and for a quick "Save".
import { useSyncExternalStore } from 'react';
import type { Plan, PlanRequest } from '@easyfit/shared';

export type Draft = PlanRequest & { planId: string; changed: boolean };

let draft: Draft | null = null;
const listeners = new Set<() => void>();

function set(next: Draft | null) {
  draft = next;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function startDraft({ id, name, days }: Plan) {
  set({ planId: id, name, days, changed: false });
}

/** Also on sign-out. */
export const forgetDraft = () => set(null);

export function changeDraft(change: (draft: Draft) => Partial<PlanRequest>) {
  if (draft) set({ ...draft, ...change(draft), changed: true });
}

export const useDraft = () => useSyncExternalStore(subscribe, () => draft);
