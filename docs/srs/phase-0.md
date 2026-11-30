# Fitness App — Phase 0 SRS: Foundation & Onboarding

Nov 27, 2026 · @saim

## 1. Introduction

Phase 0 gets a new user from installing the app to a home screen that knows their daily calorie and macro targets, in under 3 minutes.

**Purpose.** This SRS defines the foundation every later phase builds on: the project setup, accounts, the user profile, goals, calculated targets, and the gym preferences that Phase 2 will use.

**Scope.** In scope: project and repo setup, sign-up and sign-in (email and Google), a step-by-step onboarding, calorie and macro target calculation, gym preference questions, editing the profile, deleting the account, and the translation system (English only for now). Food logging is Phase 1; the gym section itself is Phase 2.

**Definitions**

| Term | Meaning |
| --- | --- |
| BMR | Basal metabolic rate: calories the body uses at full rest |
| TDEE | Total daily energy expenditure: BMR × activity factor |
| Target | The daily calorie, protein, carbs and fat goal shown to the user |
| Goal | Lose weight, maintain, or gain (muscle) |
| Onboarding | The first-run questions that build the profile |
| Gym preferences | Days per week, experience, equipment, and "pick a template" vs "suggest one" |
| Translation key | A name like `home.caloriesLeft` that maps to text in a language file |

**Priority labels.** Must = Phase 0 is not done without it. Should = build it if time allows. Could = can move later.

## 2. Overall description

Phase 0 ships no fitness feature on its own, but a mistake here (wrong targets, weak security, hard-coded text) spreads into every later phase.

**Product perspective.** A free Android app built with React Native, Expo and TypeScript. Supabase provides PostgreSQL and sign-in. The app's own backend is written with Hono and runs on Supabase Edge Functions. An iOS app, a desktop app and Urdu text come in later phases.

**Users**

| User type | What they need from Phase 0 |
| --- | --- |
| New user, mostly in Pakistan | Quick sign-up, simple questions, targets that make sense |
| Returning user | Stay signed in; edit weight or goal later |
| App team | One clean repo where tests run on every push |

**Assumptions**

- Users are 16 or older. Younger users are blocked at onboarding, because calorie targets for teenagers need medical input.
- Users know their height and roughly their weight.
- Most users will choose Google sign-in.

**Constraints**

- Zero budget: Supabase free tier, Expo free plan, free Google sign-in.
- Health data is personal; nothing leaves the app's own backend in Phase 0.
- All screen text goes through translation keys from day one (Urdu in Phase 7).

## 3. Functional requirements

Phase 0 has 26 requirements in 6 areas: 22 Must, 3 Should and 1 Could.

**3.1 Accounts**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-0.1 | The user shall sign up and sign in with email and password; the email must be verified before onboarding starts. | Must |
| FR-0.2 | The user shall sign up and sign in with Google. | Must |
| FR-0.3 | The user shall reset a forgotten password by email. | Must |
| FR-0.4 | The user shall stay signed in across app restarts until they sign out; tokens are kept in the phone's secure storage. | Must |
| FR-0.5 | The user shall sign out from the profile screen. | Must |
| FR-0.6 | The sign-up screen shall link to the privacy policy and terms, and the user must accept them to continue. | Must |

**3.2 Onboarding**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-0.7 | Onboarding shall run once after the first sign-in; the user cannot reach Home until it is finished. Each step is saved, so closing the app resumes at the same step. | Must |
| FR-0.8 | It shall ask for: display name, body type for calorie calculation (male, female, or prefer not to say; used only by the formula), date of birth, height, and current weight. | Must |
| FR-0.9 | Users under 16 shall be stopped with a kind message explaining why, and no profile is saved. | Must |
| FR-0.10 | The user shall choose metric (kg, cm) or imperial (lb, ft/in) units; values are always stored in metric. | Must |
| FR-0.11 | It shall ask for activity level from 5 options, each with an everyday example (e.g. "Mostly sitting: student, office job"). | Must |
| FR-0.12 | It shall ask for a goal (lose, maintain, gain) and, for lose or gain, a pace: slow (0.25 kg a week) or steady (0.5 kg a week). | Must |
| FR-0.13 | It may ask for a target weight; it is shown as progress later and never changes the daily target. | Should |
| FR-0.14 | Before finishing, the user shall accept a short notice that the app gives general guidance, not medical advice. | Must |

**3.3 Targets**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-0.15 | The system shall calculate daily calorie, protein, carbs and fat targets using section 4 and show them with a one-line reason ("Based on your weight, activity and goal"). | Must |
| FR-0.16 | The user shall set their own calorie target instead, within the safety limits in section 4. | Should |
| FR-0.17 | When weight, activity or goal changes, targets shall be recalculated; if the user set their own target, the app asks before replacing it. | Must |

**3.4 Gym preferences**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-0.18 | Onboarding shall ask whether the user trains or plans to (yes / not yet). "Not yet" skips the rest of this section. | Must |
| FR-0.19 | If yes, it shall ask: days per week (2 to 6), experience (beginner: under 6 months, intermediate: 6 months to 2 years, advanced: over 2 years), and equipment (full gym, dumbbells at home, bodyweight only). | Must |
| FR-0.20 | It shall ask: "I'll pick a template myself" or "Suggest one for me". The answer is stored for Phase 2. | Must |
| FR-0.21 | It may ask for injuries or limits as free text, stored for the AI coach in later phases. | Could |

**3.5 Profile and account**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-0.22 | A profile screen shall let the user edit every onboarding answer. | Must |
| FR-0.23 | Each weight change shall be stored as a dated entry (one per day, latest wins), so Phase 3 can chart it. | Should |
| FR-0.24 | The user shall delete their account from inside the app; after a typed confirmation, all their data and their sign-in are removed. Google Play requires this for apps with accounts. | Must |

**3.6 App shell and translation**

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-0.25 | Every piece of screen text shall come from a translation key in an English file; no text is typed directly into screens. | Must |
| FR-0.26 | A temporary Home screen shall show the four daily targets, ready to become the Phase 1 day view. | Must |

## 4. Target calculation

Targets use the Mifflin-St Jeor formula, an activity factor, and a goal adjustment, then pass through safety limits that can never be overridden.

**Step 1: BMR** (W = weight in kg, H = height in cm, A = age in years)

```latex
\text{BMR}_{\text{male}} = 10W + 6.25H - 5A + 5
```

```latex
\text{BMR}_{\text{female}} = 10W + 6.25H - 5A - 161
```

"Prefer not to say" uses the average of the two, and the targets screen notes they may be slightly less precise:

```latex
\text{BMR}_{\text{average}} = 10W + 6.25H - 5A - 78
```

**Step 2: TDEE = BMR × activity factor**

| Activity level (shown to user) | Factor |
| --- | --- |
| Mostly sitting: student, office job | 1.2 |
| Lightly active: walking, 1–3 workouts a week | 1.375 |
| Moderately active: 3–5 workouts a week | 1.55 |
| Very active: 6–7 workouts a week or a standing job | 1.725 |
| Extremely active: hard physical job plus training | 1.9 |

**Step 3: goal adjustment** (about 7,700 kcal per kg of body weight)

| Goal and pace | Daily change |
| --- | --- |
| Lose, slow (0.25 kg a week) | TDEE − 275 kcal |
| Lose, steady (0.5 kg a week) | TDEE − 550 kcal |
| Maintain | TDEE |
| Gain, slow (0.25 kg a week) | TDEE + 275 kcal |
| Gain, steady (0.5 kg a week) | TDEE + 550 kcal |

**Step 4: safety limits** (also apply to a target the user types in, FR-0.16)

- Calories never go below 1,500 for male, 1,200 for female, or 1,350 for prefer-not-to-say profiles.
- A loss target never goes more than 25% below TDEE.
- If a limit changes the number, the app says so in plain words.
- The final number is rounded to the nearest 10 kcal.

**Step 5: macros**

- Protein: 2.0 g per kg when losing, 1.6 g per kg when maintaining, 1.8 g per kg when gaining. If BMI is over 30, use the weight at BMI 25 for this step, so protein is not set unrealistically high.
- Fat: 25% of calories, and never under 0.6 g per kg.
- Carbs: whatever calories are left, divided by 4.

**Worked example** (the test in T-6 uses it): male, 22 years, 175 cm, 80 kg, moderately active, lose steady.

| Step | Result |
| --- | --- |
| BMR | 800 + 1,093.75 − 110 + 5 = 1,788.75 kcal |
| TDEE | 1,788.75 × 1.55 = 2,772.6 kcal |
| Goal | 2,772.6 − 550 = 2,222.6, passes all limits, rounds to 2,220 kcal |
| Protein | 2.0 × 80 = 160 g |
| Fat | 25% of 2,220 = 555 kcal = 62 g |
| Carbs | (2,220 − 640 − 555) ÷ 4 = 256 g |

The calculation lives in one pure TypeScript function in the backend, with unit tests for every row of the tables above.

## 5. Data requirements

Phase 0 adds 4 tables, all linked to Supabase's `auth.users` with ON DELETE CASCADE, so deleting a user removes every row they own (FR-0.24).

| Table | Key fields | Notes |
| --- | --- | --- |
| `profiles` | user\_id (PK = auth.users.id), display\_name, sex, date\_of\_birth, height\_cm, unit\_system, activity\_level, goal, pace, target\_weight\_kg?, onboarding\_step, onboarding\_completed\_at, terms\_accepted\_at, disclaimer\_accepted\_at, created\_at, updated\_at | Age is calculated from date\_of\_birth, never stored |
| `weight_entries` | id, user\_id, entry\_date, weight\_kg, created\_at | Unique (user\_id, entry\_date); current weight = newest row |
| `daily_targets` | user\_id, valid\_from (date), kcal, protein\_g, carbs\_g, fat\_g, is\_custom, formula\_version | Primary key (user\_id, valid\_from). A new row on every change, so Phase 1 can show past days against the target that applied then |
| `gym_preferences` | user\_id (PK), trains, days\_per\_week?, experience?, equipment?, plan\_choice?, limits\_note? | plan\_choice = "template" or "suggest", read by Phase 2 |

**Enums:** sex (male, female, prefer\_not\_to\_say) · unit\_system (metric, imperial) · activity\_level (5 values) · goal (lose, maintain, gain) · pace (slow, steady) · experience (beginner, intermediate, advanced) · equipment (full\_gym, home\_dumbbells, bodyweight) · plan\_choice (template, suggest).

**Rules the database enforces**

- height\_cm between 120 and 230; weight\_kg between 30 and 300.
- date\_of\_birth gives an age of at least 16.
- days\_per\_week between 2 and 6.
- RLS on all 4 tables: a user can read and change only rows where user\_id is their own.
- Every change is made through a migration file in `supabase/migrations`, never by hand in the dashboard.

## 6. API endpoints

Sign-up, sign-in, Google sign-in and password reset use the Supabase Auth SDK directly from the app; everything else goes through these 11 Hono routes, each needing the user's sign-in token except `/health`.

| Method | Path | Does | Covers |
| --- | --- | --- | --- |
| GET | `/health` | Returns `{ ok: true }` for checks and CI | Section 7 |
| GET | `/me` | Profile, gym preferences, current targets, onboarding step | FR-0.7, 0.26 |
| PATCH | `/onboarding/step` | Saves one step's answers and the step number | FR-0.7 to 0.13, 0.18 to 0.21 |
| POST | `/targets/preview` | Calculates targets from given answers without saving | FR-0.15 |
| POST | `/onboarding/complete` | Checks all answers, saves targets, marks onboarding done | FR-0.7, 0.14, 0.15 |
| PATCH | `/profile` | Edits profile; returns `needsConfirm: true` if a custom target would be replaced | FR-0.17, 0.22 |
| PUT | `/targets/custom` | Sets the user's own calorie target within safety limits | FR-0.16 |
| DELETE | `/targets/custom` | Goes back to the calculated target | FR-0.16 |
| POST | `/weights` | Adds or replaces today's weight; recalculates targets | FR-0.17, 0.23 |
| PUT | `/gym-preferences` | Saves gym answers | FR-0.18 to 0.21 |
| DELETE | `/account` | Needs body `{ "confirm": "DELETE" }`; removes the user and all their data | FR-0.24 |

**Rules for every route**

- Input is checked with Zod; failures return 400 naming the field.
- Errors use one shape: `{ "error": { "code": "UNDER_16", "message": "..." } }`.
- Only `/account` uses the Supabase service-role key, and only on the server; it is stored as an Edge Function secret, never in the app or in Git.

## 7. Project setup

One GitHub repo holds the app, the backend, the database migrations and these docs; checks run on every push from the first commit.

**Repo layout**

| Folder | Holds |
| --- | --- |
| `apps/mobile` | Expo app (Expo Router for screens, TanStack Query for server data) |
| `apps/web` | Next.js info site, empty until Phase 6 |
| `supabase/migrations` | SQL migrations and seed files |
| `supabase/functions/api` | The Hono backend (runs on Deno in Edge Functions) |
| `packages/shared` | Plain TypeScript shared by app and backend: types, Zod schemas, constants |
| `docs` | One SRS per phase |

**Tooling**

| Need | Choice |
| --- | --- |
| Language | TypeScript in strict mode everywhere |
| Packages | npm workspaces |
| Code style | ESLint + Prettier, run before every commit |
| Translation | i18next + react-i18next, with expo-localization to read the phone's language |
| Backend tests | Vitest (target calculation, validation, date rules) |
| App tests | Jest with jest-expo and React Native Testing Library |
| Local database | A free "dev" Supabase project in the cloud; migrations pushed with the Supabase CLI; the Docker stack runs only in CI |

**Ways of working**

- `main` is protected: changes arrive through pull requests from feature branches, even when working alone.
- GitHub Actions runs typecheck, lint and tests on every push and pull request; a red check blocks merging.
- `.env` files are never committed; `.env.example` lists every variable name with no values.
- `packages/shared` must not use Node-only or Deno-only imports, so both the app and the Edge Functions can use it.

## 8. Non-functional requirements

The headline target: a new user finishes sign-up and onboarding in under 3 minutes.

| ID | Area | Requirement | Priority |
| --- | --- | --- | --- |
| NFR-0.1 | Speed | Onboarding has at most 8 screens and takes under 3 minutes for a first-time user. | Must |
| NFR-0.2 | Speed | The app opens to Home within 2 seconds for a signed-in user on a mid-range Android phone. | Must |
| NFR-0.3 | Security | RLS is on for every table; tests prove user B cannot read user A's rows. | Must |
| NFR-0.4 | Security | Sign-in tokens are kept in Expo SecureStore, never in plain storage. | Must |
| NFR-0.5 | Security | No secret key is in the app or in Git; only the public Supabase key ships in the build. | Must |
| NFR-0.6 | Privacy | Health data is used only to run the app; the privacy policy says this in plain English. | Must |
| NFR-0.7 | Accuracy | The target function matches the worked example in section 4 exactly and is covered by unit tests. | Must |
| NFR-0.8 | Translation | A check in CI fails if any screen contains text not taken from a translation key. | Should |
| NFR-0.9 | Accessibility | Tap targets at least 48 × 48 dp; text follows the phone's font size; every input has a label. | Must |
| NFR-0.10 | Wellbeing | Onboarding never uses words like "overweight", "fat" or "bad"; goals are framed neutrally. | Must |
| NFR-0.11 | Reliability | If the network drops during onboarding, no answer is lost; the step resumes when it returns. | Must |
| NFR-0.12 | Compatibility | Works on Android 8 and newer, on screens from 5 to 7 inches. | Must |

## 9. Screens and onboarding flow

Phase 0 has 3 account screens, 7 onboarding steps and 2 app screens; a progress bar shows "Step 3 of 7" through onboarding.

| Screen | Asks or shows | Covers |
| --- | --- | --- |
| Welcome | App name, one-line promise, "Continue with Google", "Use email" | FR-0.1, 0.2 |
| Sign up / sign in | Email, password, terms checkbox, "Forgot password" | FR-0.1, 0.3, 0.6 |
| Verify email | "Check your inbox", resend button | FR-0.1 |
| Step 1: About you | Display name, sex, date of birth (under-16 stop here) | FR-0.8, 0.9 |
| Step 2: Your body | Units, height, current weight | FR-0.8, 0.10 |
| Step 3: Activity | 5 activity cards with examples | FR-0.11 |
| Step 4: Goal | Lose / maintain / gain, pace, optional target weight | FR-0.12, 0.13 |
| Step 5: Training | "Do you train or plan to?" yes / not yet | FR-0.18 |
| Step 6: Training details | Days per week, experience, equipment, template or suggest, optional limits | FR-0.19 to 0.21 |
| Step 7: Your targets | Calories and macros with the reason, "set my own", guidance notice to accept | FR-0.14 to 0.16 |
| Home (temporary) | The four daily targets | FR-0.26 |
| Profile | All answers editable, sign out, delete account | FR-0.5, 0.22 to 0.24 |

&#91;embedded content: onboarding flow · 7 steps, 2 decisions\]

Users under 16 stop at Step 1 with nothing saved, and "not yet" on training skips Step 6, so a non-gym user answers 6 steps.

## 10. Acceptance criteria and test cases

Phase 0 is done when every Must requirement passes and all 15 tests below pass on a real Android phone and in CI.

| Test | Steps | Expected result | Checks |
| --- | --- | --- | --- |
| T-1 | Sign up with Google | Lands on onboarding Step 1 | FR-0.2, 0.7 |
| T-2 | Sign up with email, don't verify | Onboarding stays locked; resend works | FR-0.1 |
| T-3 | Close the app on Step 4, reopen | Resumes on Step 4 with earlier answers kept | FR-0.7, NFR-0.11 |
| T-4 | Enter a birth date that makes the user 15 | Kind stop message; no profile row saved | FR-0.9 |
| T-5 | Enter 5 ft 9 in and 176 lb | Stored as 175.3 cm and 79.8 kg; shown back in ft/in and lb | FR-0.10 |
| T-6 | Male, 22, 175 cm, 80 kg, moderately active, lose steady | 2,220 kcal, 160 g protein, 62 g fat, 256 g carbs | FR-0.15, NFR-0.7 |
| T-7 | Female, 30, 155 cm, 45 kg, mostly sitting, lose steady | 1,200 kcal, with a message that the minimum was applied | Section 4 limits |
| T-8 | Male profile with a low TDEE (about 1,566 kcal) types a custom target of 1,000 kcal | Refused, showing the 1,500 kcal minimum | FR-0.16 |
| T-9 | With a custom target set, log a new weight | App asks before replacing the custom target | FR-0.17 |
| T-10 | Answer "Not yet" to training | Step 6 is skipped; trains = false saved | FR-0.18 |
| T-11 | Choose "Suggest one for me" | plan\_choice = suggest saved | FR-0.20 |
| T-12 | As user B, request user A's profile through the API and a direct database query | Nothing returned both ways | NFR-0.3 |
| T-13 | Delete account with "DELETE" typed | No rows left in any of the 4 tables; signing in again fails | FR-0.24 |
| T-14 | Sign in, force-close the app, reopen | Still signed in; Home shows within 2 seconds | FR-0.4, NFR-0.2 |
| T-15 | Push a branch with a failing test | GitHub Actions turns red and merging is blocked | Section 7 |

## 11. Out of scope and open questions

**Not in Phase 0**

| Feature | Moves to |
| --- | --- |
| Food logging and the real Home day view | Phase 1 |
| Workout templates and the suggested plan | Phase 2 |
| Weight chart and body measurements | Phase 3 |
| Sign in with Apple | Phase 8 (iOS) |
| Urdu text | Phase 7 |
| Export my data | Later, before public launch |

**Open questions**

- [ ] Decided: the app is called EasyFit, with the promise "Track what you eat, train smarter, completely free." (Check the name is free on Google Play before launch.)
- [ ] Decided: the privacy policy and terms are drafted with Claude as Markdown in docs/legal/, published free with GitHub Pages, and written when the sign-up screen is built. They move to the website in Phase 6.
- [ ] Decided: the question reads "Body type for calorie calculation" with Male, Female and Prefer not to say. The last uses the averaged formula (−78) and a 1,350 kcal minimum.
- [ ] Decided: the minimum age is 16, and the same rules apply to every user aged 16 and over.
- [ ] Decided: development uses a second free Supabase project ("dev"), so Docker doesn't run on the laptop; "prod" stays empty until launch. GitHub Actions runs the local Supabase stack in Docker for tests.
