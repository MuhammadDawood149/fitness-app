// The real SuggestionStore. Like supabase-store.ts, it always acts as the signed-in user, so RLS
// decides which rows are reachable (NFR-5.10).
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  PatternFinding,
  ProposalStatus,
  ProposalType,
  ProposedChange,
  Symptom,
  WithdrawnReason,
} from '@easyfit/shared';
import { check } from '../check.ts';
import type { EatenFood } from './engine.ts';
import type { SuggestionStore } from './suggestion-store.ts';

export function supabaseSuggestionStore(db: SupabaseClient, userId: string): SuggestionStore {
  return {
    async foodsEaten(from, to) {
      return check(await db.rpc('foods_eaten', { p_from: from, p_to: to })) as EatenFood[];
    },

    async suggestionSettings() {
      const row = check(
        await db
          .from('suggestion_settings')
          .select('enabled, enabled_types, last_run_on')
          .eq('user_id', userId)
          .maybeSingle(),
      ) as { enabled: boolean; enabled_types: ProposalType[]; last_run_on: string | null } | null;
      return row && { enabled: row.enabled, types: row.enabled_types, lastRunOn: row.last_run_on };
    },

    async saveSuggestionSettings({ enabled, types }) {
      check(
        await db
          .from('suggestion_settings')
          .upsert({ user_id: userId, enabled, enabled_types: types }, { onConflict: 'user_id' }),
      );
    },

    async patterns() {
      const rows = check(
        await db
          .from('patterns')
          .select('id, finding, found_on, dismissed_until')
          .eq('user_id', userId),
      ) as {
        id: string;
        finding: PatternFinding;
        found_on: string;
        dismissed_until: string | null;
      }[];
      return rows.map((row) => ({
        id: row.id,
        finding: row.finding,
        foundOn: row.found_on,
        dismissedUntil: row.dismissed_until,
      }));
    },

    async dismissPattern(id, until) {
      const rows = check(
        await db
          .from('patterns')
          .update({ dismissed_until: until })
          .eq('user_id', userId)
          .eq('id', id)
          .select('id'),
      ) as unknown[];
      return rows.length > 0;
    },

    async proposals(limit) {
      const rows = check(
        await db
          .from('proposals')
          .select(
            'id, change, status, created_on, expires_on, hidden_until, decided_on, withdrawn_reason',
          )
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(limit),
      ) as {
        id: string;
        change: ProposedChange;
        status: ProposalStatus;
        created_on: string;
        expires_on: string;
        hidden_until: string | null;
        decided_on: string | null;
        withdrawn_reason: WithdrawnReason | null;
      }[];
      return rows.map((row) => ({
        id: row.id,
        change: row.change,
        status: row.status,
        createdOn: row.created_on,
        expiresOn: row.expires_on,
        hiddenUntil: row.hidden_until,
        decidedOn: row.decided_on,
        withdrawnReason: row.withdrawn_reason,
      }));
    },

    async saveSuggestionRun(today, findings, proposal) {
      check(
        await db.rpc('save_suggestion_run', {
          p_today: today,
          p_patterns: findings.map((finding) =>
            finding.kind === 'food_symptom'
              ? { food_id: finding.foodId, symptom: finding.symptom, finding }
              : { exercise_id: finding.exerciseId, body_part: finding.bodyPart, finding },
          ),
          p_change: proposal?.change ?? null,
          p_expires_on: proposal?.expiresOn ?? null,
        }),
      );
    },

    async answerProposal(id, answer) {
      const row =
        answer.status === 'open'
          ? { hidden_until: answer.hiddenUntil }
          : {
              status: answer.status,
              decided_on: answer.decidedOn,
              withdrawn_reason: answer.status === 'withdrawn' ? answer.withdrawnReason : null,
            };
      check(
        await db
          .from('proposals')
          .update(row)
          .eq('user_id', userId)
          .eq('id', id)
          .eq('status', 'open'),
      );
    },

    async applyProposal(id, today, target) {
      check(
        await db.rpc('apply_proposal', {
          p_id: id,
          p_today: today,
          p_target: target && {
            protein_g: target.proteinG,
            carbs_g: target.carbsG,
            fat_g: target.fatG,
            formula_version: target.formulaVersion,
          },
        }),
      );
    },

    async undoProposal(id, today) {
      return check(await db.rpc('undo_proposal', { p_id: id, p_today: today })) === true;
    },

    async watchedFoods() {
      const rows = check(
        await db
          .from('watched_foods')
          .select('food_id, symptom, started_on, try_until, foods(name)')
          .eq('user_id', userId)
          .order('started_on', { ascending: false }),
      ) as unknown as {
        food_id: string;
        symptom: Symptom;
        started_on: string;
        try_until: string;
        foods: { name: string };
      }[];
      return rows.map((row) => ({
        foodId: row.food_id,
        foodName: row.foods.name,
        symptom: row.symptom,
        startedOn: row.started_on,
        tryUntil: row.try_until,
      }));
    },

    async watchFood({ foodId, symptom, startedOn, tryUntil }) {
      check(
        await db.from('watched_foods').upsert(
          {
            user_id: userId,
            food_id: foodId,
            symptom,
            started_on: startedOn,
            try_until: tryUntil,
          },
          { onConflict: 'user_id,food_id' },
        ),
      );
    },

    async unwatchFood(foodId) {
      check(await db.from('watched_foods').delete().eq('user_id', userId).eq('food_id', foodId));
    },
  };
}
