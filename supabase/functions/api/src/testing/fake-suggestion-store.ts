// The suggestion part of the in-memory stand-in for Supabase. The real functions are tested in the
// database (11_suggestions) and over HTTP (integration/api.itest.ts).
import { addDays, proposalTypes } from '@easyfit/shared';
import type { PatternFinding, SuggestionSettings, WatchedFood } from '@easyfit/shared';
import type { TargetRow } from '../deps.ts';
import type { PatternRow, ProposalRow, SuggestionStore } from '../suggestions/suggestion-store.ts';
import type { UserData } from './fake-deps.ts';

export interface SuggestionData {
  settings: (SuggestionSettings & { lastRunOn: string | null }) | null;
  patterns: PatternRow[];
  /** Newest first. */
  proposals: ProposalRow[];
  watched: Omit<WatchedFood, 'result'>[];
  /** What undo puts back, by proposal. */
  undo: Map<string, () => boolean>;
}

export const noSuggestions = (): SuggestionData => ({
  settings: null,
  patterns: [],
  proposals: [],
  watched: [],
  undo: new Map(),
});

const copy = <T>(value: T): T => structuredClone(value);
const same = (a: PatternFinding, b: PatternFinding) =>
  a.kind === 'food_symptom'
    ? b.kind === a.kind && b.foodId === a.foodId && b.symptom === a.symptom
    : b.kind === a.kind && b.exerciseId === a.exerciseId && b.bodyPart === a.bodyPart;

export function fakeSuggestionStore(user: UserData): SuggestionStore {
  const { suggestions: data } = user;
  const targetOn = (date: string) =>
    user.targets
      .filter((t) => t.validFrom <= date)
      .sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0];
  const saveTarget = (target: TargetRow) => {
    user.targets = [...user.targets.filter((t) => t.validFrom !== target.validFrom), target];
  };

  /** Makes the change and returns how to undo it, or null if it doesn't fit any more. */
  function apply(
    row: ProposalRow,
    today: string,
    target: Parameters<SuggestionStore['applyProposal']>[2],
  ): (() => boolean) | null {
    const { change } = row;
    const { plan } = user.workouts;
    if (change.type === 'swap_exercise') {
      const places = (plan?.days ?? [])
        .flatMap((day) => day.exercises)
        .filter((e) => e.exerciseId === change.fromExerciseId);
      if (places.length === 0) return null;
      for (const place of places) place.exerciseId = change.toExerciseId;
      return () => {
        const now = (user.workouts.plan?.days ?? []).flatMap((day) => day.exercises);
        const changed = places.filter(
          (place) => now.includes(place) && place.exerciseId === change.toExerciseId,
        );
        if (changed.length < places.length) return false;
        for (const place of places) place.exerciseId = change.fromExerciseId;
        return true;
      };
    }
    if (change.type === 'lighter_week') {
      if (!plan) return null;
      const before = plan.lightUntil;
      plan.lightUntil = addDays(today, 6);
      return () => {
        plan.lightUntil = before;
        return true;
      };
    }
    if (change.type === 'watch_food') {
      if (data.watched.some((food) => food.foodId === change.foodId)) return null;
      const { foodId, foodName, symptom } = change;
      const tryUntil = addDays(today, 6);
      data.watched.push({ foodId, foodName, symptom, startedOn: today, tryUntil });
      return () => {
        const count = data.watched.length;
        data.watched = data.watched.filter((food) => food.foodId !== foodId);
        return data.watched.length < count;
      };
    }
    const before = targetOn(today);
    if (before?.kcal !== change.fromKcal || !target) return null;
    const after = { ...target, validFrom: today, kcal: change.toKcal, isCustom: true };
    saveTarget(after);
    return () => {
      if (targetOn(today) !== after) return false;
      saveTarget({ ...before, validFrom: today });
      return true;
    };
  }

  return {
    foodsEaten: async (from, to) => {
      const seen = new Map<string, { date: string; foodId: string | null; foodName: string }>();
      for (const { entry, deletedAt } of user.food.entries) {
        const { date, foodId, foodName } = entry;
        if (deletedAt !== null || date < from || date > to) continue;
        seen.set(`${date} ${foodId}`, { date, foodId, foodName });
      }
      return [...seen.values()];
    },
    suggestionSettings: async () => copy(data.settings),
    saveSuggestionSettings: async (settings) => {
      data.settings = { ...copy(settings), lastRunOn: data.settings?.lastRunOn ?? null };
    },
    patterns: async () => copy(data.patterns),
    dismissPattern: async (id, until) => {
      const row = data.patterns.find((pattern) => pattern.id === id);
      if (row) row.dismissedUntil = until;
      return row !== undefined;
    },
    proposals: async (limit) => copy(data.proposals.slice(0, limit)),
    saveSuggestionRun: async (today, findings, proposal) => {
      data.settings ??= { enabled: true, types: [...proposalTypes], lastRunOn: null };
      if (!data.settings.enabled || data.settings.lastRunOn === today) return;
      data.settings.lastRunOn = today;
      const kept = data.patterns.filter((p) => p.dismissedUntil && p.dismissedUntil > today);
      const fresh = findings
        .filter((finding) => !kept.some((p) => same(p.finding, finding)))
        .map((finding) => ({
          id: crypto.randomUUID(),
          finding: copy(finding),
          foundOn: today,
          dismissedUntil: null,
        }));
      data.patterns = [...kept, ...fresh];
      if (proposal) {
        data.proposals.unshift({
          id: crypto.randomUUID(),
          change: copy(proposal.change),
          status: 'open',
          createdOn: today,
          expiresOn: proposal.expiresOn,
          hiddenUntil: null,
          decidedOn: null,
          withdrawnReason: null,
        });
      }
    },
    answerProposal: async (id, answer) => {
      const row = data.proposals.find((p) => p.id === id && p.status === 'open');
      if (row) Object.assign(row, answer);
    },
    applyProposal: async (id, today, target) => {
      const row = data.proposals.find((p) => p.id === id && p.status === 'open');
      if (!row) return;
      const undo = apply(row, today, target);
      row.decidedOn = today;
      row.status = undo ? 'applied' : 'withdrawn';
      if (undo) data.undo.set(id, undo);
      else row.withdrawnReason = 'changed';
    },
    undoProposal: async (id, today) => {
      const row = data.proposals.find((p) => p.id === id && p.status === 'applied');
      if (!row || !data.undo.get(id)?.()) return false;
      row.status = 'undone';
      row.decidedOn = today;
      return true;
    },
    watchedFoods: async () => copy(data.watched),
    watchFood: async (food) => {
      const foodName =
        user.food.entries.find(({ entry }) => entry.foodId === food.foodId)?.entry.foodName ?? '';
      data.watched = [
        ...data.watched.filter(({ foodId }) => foodId !== food.foodId),
        { ...food, foodName },
      ];
    },
    unwatchFood: async (id) => {
      data.watched = data.watched.filter(({ foodId }) => foodId !== id);
    },
  };
}
