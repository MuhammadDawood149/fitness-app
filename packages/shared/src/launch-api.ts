// Phase 6: the version check, feedback and the export of all data.
import { z } from 'zod';

const versionSchema = z.string().regex(/^\d+\.\d+\.\d+$/);

/** GET /config, without sign-in (FR-6.17). */
export const configResponseSchema = z.object({
  /** Older apps can't be used any more. */
  minimumVersion: versionSchema,
  /** The team is working on the backend, so some things may fail for a while. */
  maintenance: z.boolean(),
});
export type ConfigResponse = z.infer<typeof configResponseSchema>;

/** Is version a older than b? "0.10.0" is newer than "0.9.0". */
export function isOlder(a: string, b: string): boolean {
  const [x, y] = [a, b].map((version) => version.split('.').map(Number));
  for (let i = 0; i < 3; i++) {
    const difference = (x?.[i] ?? 0) - (y?.[i] ?? 0);
    if (difference !== 0) return difference < 0;
  }
  return false;
}

export const MAX_FEEDBACK = 1000;
export const feedbackRequestSchema = z.object({
  message: z.string().trim().min(1).max(MAX_FEEDBACK),
  appVersion: versionSchema,
});
export type FeedbackRequest = z.infer<typeof feedbackRequestSchema>;

/** Every row of the user, by the name of its table (FR-6.13). */
export const exportResponseSchema = z.object({
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});
export type ExportResponse = z.infer<typeof exportResponseSchema>;
