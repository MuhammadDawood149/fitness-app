// "API tests" (D-37): the real routes on a local Supabase stack. Runs in GitHub Actions only,
// because the stack needs Docker. `npm test` does not pick these files up (they end in .itest.ts).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['integration/**/*.itest.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // One file, run in order: later tests build on the users created earlier.
    fileParallelism: false,
  },
});
