// Type-checks the Edge Function exactly the way Deno will run it.
//
// - DENO_NO_PACKAGE_JSON=1 stops Deno reading our npm package.json files, so it only
//   uses the imports in deno.json (like the deployed function does).
// - --node-modules-dir=none stops Deno using npm's node_modules folder, for the same reason.
//
// This is a Node script (not an inline npm script) so it works on Windows and Linux.
import { spawnSync } from 'node:child_process';

const result = spawnSync('deno', ['check', '--node-modules-dir=none', 'index.ts'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, DENO_NO_PACKAGE_JSON: '1' },
});

process.exit(result.status ?? 1);
