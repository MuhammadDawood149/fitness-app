// Feedback and the export of all data (Phase 6 SRS section 4). GET /config is in app.ts, because
// it needs no sign-in.
import { feedbackRequestSchema } from '@easyfit/shared';
import type { App } from '../env.ts';
import { readBody } from '../validate.ts';

export function launchRoutes(app: App) {
  // POST /feedback – a short message for the team (FR-6.16).
  app.post('/feedback', async (c) => {
    await c.var.store.saveFeedback(await readBody(c, feedbackRequestSchema));
    return c.json({ done: true as const });
  });

  // GET /export – every row of the user. The phone makes the files (P6-D-5).
  app.get('/export', async (c) => c.json({ tables: await c.var.store.exportData() }));
}
