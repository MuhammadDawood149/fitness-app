# EasyFit

A free fitness app: track what you eat, train smarter. Android first (React Native + Expo),
with a Supabase backend.

- Requirements: `docs/srs/` (the SRS, plus `phase-0-decisions.md`, which wins where they differ).
- Project rules: `CLAUDE.md`.

## Repo layout

| Folder                   | Holds                                                          |
| ------------------------ | -------------------------------------------------------------- |
| `apps/mobile`            | The Expo app (from milestone 5)                                |
| `apps/web`               | Info website (Phase 6)                                         |
| `packages/shared`        | Plain TypeScript shared by app and backend: types, Zod schemas |
| `supabase/functions/api` | The Hono backend (runs on Deno in Supabase Edge Functions)     |
| `supabase/migrations`    | SQL migrations                                                 |

## Getting started

Needs Node 24 (see `.nvmrc`). Deno is installed by npm, so you do not need to install it.

```sh
npm install
```

## Everyday commands (run from the repo root)

| Command                | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm test`             | Runs every package's tests (Vitest, and Jest for the app) |
| `npm run typecheck`    | Checks TypeScript types in every package                  |
| `npm run lint`         | Runs ESLint                                               |
| `npm run format`       | Formats all files with Prettier                           |
| `npm run format:check` | Checks formatting without changing files                  |
| `npm run check:deno`   | Type-checks the Edge Function the way Deno will run it    |

A pre-commit hook (husky + lint-staged) runs ESLint and Prettier on the files you commit.
GitHub Actions runs all the checks above on every push and pull request.

## Running the app on your phone

See [apps/mobile/README.md](apps/mobile/README.md).

## Legal pages

The Terms of Use and Privacy Policy are in `docs/legal/` and are published with GitHub Pages
(from the `docs/` folder of `main`). The app links to them from the Welcome screen.
