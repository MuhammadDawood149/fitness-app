// What the suggestion routes need from the database (Phase 5). Part of `Store` in deps.ts.
import type {
  PatternFinding,
  ProposalStatus,
  ProposedChange,
  SuggestionSettings,
  Symptom,
  WatchedFood,
  WithdrawnReason,
} from '@easyfit/shared';
import type { EatenFood } from './engine.ts';

export interface PatternRow {
  id: string;
  finding: PatternFinding;
  foundOn: string;
  /** The day it may be shown again after "not related". */
  dismissedUntil: string | null;
}

export interface ProposalRow {
  id: string;
  change: ProposedChange;
  status: ProposalStatus;
  createdOn: string;
  /** The last day it can be answered. */
  expiresOn: string;
  /** The day it is shown again after "Later". */
  hiddenUntil: string | null;
  decidedOn: string | null;
  withdrawnReason: WithdrawnReason | null;
}

export interface SuggestionStore {
  /** Each food once per day, from one date to another, both included. */
  foodsEaten(from: string, to: string): Promise<EatenFood[]>;

  /** Null until the first run or change: then everything is on. */
  suggestionSettings(): Promise<(SuggestionSettings & { lastRunOn: string | null }) | null>;
  saveSuggestionSettings(settings: SuggestionSettings): Promise<void>;

  patterns(): Promise<PatternRow[]>;
  /** False if there is no such pattern. */
  dismissPattern(id: string, until: string): Promise<boolean>;

  /** Newest first. */
  proposals(limit: number): Promise<ProposalRow[]>;
  /** Saves what a run found, at most once a day, with at most one new proposal. */
  saveSuggestionRun(
    today: string,
    findings: PatternFinding[],
    proposal: { change: ProposedChange; expiresOn: string } | null,
  ): Promise<void>;
  /** An open proposal that is declined, put off or withdrawn. Never applies anything. */
  answerProposal(
    id: string,
    answer:
      | { status: 'declined'; decidedOn: string }
      | { status: 'withdrawn'; decidedOn: string; withdrawnReason: WithdrawnReason }
      | { status: 'open'; hiddenUntil: string },
  ): Promise<void>;
  /**
   * Makes the change of an open proposal, all or nothing, and records it. If something isn't as
   * the user saw it, the proposal is withdrawn instead. `target`: only for a calorie change.
   */
  applyProposal(
    id: string,
    today: string,
    target: { proteinG: number; carbsG: number; fatG: number; formulaVersion: number } | null,
  ): Promise<void>;
  /** Puts back the values from before. False if the same thing was changed again since. */
  undoProposal(id: string, today: string): Promise<boolean>;

  watchedFoods(): Promise<Omit<WatchedFood, 'result'>[]>;
  watchFood(food: {
    foodId: string;
    symptom: Symptom;
    startedOn: string;
    tryUntil: string;
  }): Promise<void>;
  unwatchFood(foodId: string): Promise<void>;
}
