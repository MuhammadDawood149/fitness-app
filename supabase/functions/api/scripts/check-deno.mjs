// Type-checks the Edge Function exactly the way Deno will run it.
//
// - DENO_NO_PACKAGE_JSON=1 stops Deno reading our npm package.json files, so it only
//   uses the imports in deno.json (like the deployed function does).
// - --node-modules-dir=none stops Deno using npm's node_modules folder, for the same reason.
// - It checks index.ts AND every non-test file in src/, so code that no route uses yet
//   (like the target calculation) is still proven to work on Deno. Test files are skipped
//   because they import Vitest, which only runs on Node.
//
// Deno comes from the "deno" npm package. We start it through that package's own launcher
// (bin.cjs) with Node, so we don't need its install script and it works on Windows and Linux.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const denoLauncher = require.resolve('deno/bin.cjs');

const sourceFiles = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
  .map((file) => join('src', file));

const result = spawnSync(
  process.execPath,
  [denoLauncher, 'check', '--node-modules-dir=none', 'index.ts', ...sourceFiles],
  {
    stdio: 'inherit',
    env: { ...process.env, DENO_NO_PACKAGE_JSON: '1' },
  },
);

process.exit(result.status ?? 1);
