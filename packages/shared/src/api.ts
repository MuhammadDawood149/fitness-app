// Shapes of API responses, shared by the app and the backend.
// This file must stay plain TypeScript: no Node-only or Deno-only imports (SRS section 7).
import { z } from 'zod';

/** GET /health always answers with exactly this. */
export const healthResponseSchema = z.object({ ok: z.literal(true) });
export type HealthResponse = z.infer<typeof healthResponseSchema>;

/**
 * Every error from the API uses this one shape (SRS section 6), e.g.
 * { "error": { "code": "UNDER_16", "message": "..." } }
 */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string(),
    /** For VALIDATION errors: the field that failed, e.g. "heightCm" (SRS section 6). */
    field: z.string().optional(),
    /** For a refused custom target: the limit to show the user (FR-0.16, T-8). */
    limitKcal: z.int().optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
