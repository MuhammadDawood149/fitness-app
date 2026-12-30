// Something about one day that the user saved: a weight, a check-in, measurements or water.
import { z } from 'zod';
import {
  checkInAnswersSchema,
  measurementSchema,
  waterSchema,
  weightKgSchema,
} from '@easyfit/shared';

const status = {
  date: z.string(),
  /**
   * Why the backend didn't take it. "refused": sending it again won't help. "askTarget": the
   * user's own calorie target isn't safe with this weight, so they must choose first (P3-D-1).
   */
  problem: z.enum(['refused', 'askTarget']).nullable(),
};

export const changeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('weight'),
    ...status,
    body: z.object({ weightKg: weightKgSchema, replaceTarget: z.boolean() }),
  }),
  z.object({ kind: z.literal('checkIn'), ...status, body: checkInAnswersSchema }),
  z.object({ kind: z.literal('measurement'), ...status, body: measurementSchema }),
  z.object({ kind: z.literal('water'), ...status, body: waterSchema }),
]);
export type Change = z.infer<typeof changeSchema>;
export type ChangeOf<K extends Change['kind']> = Extract<Change, { kind: K }>;

/** One per kind and day: a newer one replaces it, so nothing can be saved twice (T3-8). */
export const changeId = ({ kind, date }: Pick<Change, 'kind' | 'date'>) => `${kind}:${date}`;

/** The rows with one of them replaced or added. */
export const withDay = <T extends { date: string }>(rows: readonly T[], row: T): T[] => [
  ...rows.filter(({ date }) => date !== row.date),
  row,
];
export const oldestFirst = <T extends { date: string }>(rows: readonly T[]): T[] =>
  [...rows].sort((a, b) => a.date.localeCompare(b.date));
export const newestFirst = <T extends { date: string }>(rows: readonly T[]): T[] =>
  oldestFirst(rows).reverse();
