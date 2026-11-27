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
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
