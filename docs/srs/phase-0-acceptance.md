# EasyFit Phase 0 – acceptance report

Checked on 21 December 2026 against [phase-0.md](phase-0.md) and [phase-0-decisions.md](phase-0-decisions.md).

**Result:** every requirement and every acceptance test (T-1 to T-15) is covered by an automated test or check that runs in CI. A few points can only be confirmed on a real phone or need a setup step only the project owner can do. They are listed at the end, under "Still to check by hand".

**How to read this:**

- **App** means Jest tests in `apps/mobile/src/__tests__/`. They run the real screens and navigation, with Supabase and the backend replaced by stand-ins.
- **API** means Vitest tests in `supabase/functions/api/src/`. They run the real routes against an in-memory store.
- **API (real stack)** means `supabase/functions/api/integration/api.itest.ts`. It runs the real routes against a local Supabase stack in CI.
- **DB** means pgTAP tests in `supabase/tests/database/`. They run against the real migrations.
- **Shared** means Vitest tests in `packages/shared/src/`.

## Acceptance tests (section 10)

| Test | What it proves                                                                          | Result                                      | Evidence                                                                                                                                                                                                                           |
| ---- | --------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-1  | Sign up with Google, then land on Step 1                                                | Pass (app flow); live Google still to check | App `welcome.test.tsx`: "signs in with Google, records the terms and lands on onboarding Step 1". The real Google sign-in needs the OAuth client and a development build (D-18).                                                   |
| T-2  | Email not verified: onboarding stays locked; resend works                               | Pass                                        | App `email.test.tsx` and `verify.test.tsx`: "sends an unconfirmed user to Check your inbox", "stays locked while the email is not confirmed", "sends the email again".                                                             |
| T-3  | Close on Step 4 and reopen: resumes at Step 4 with earlier answers                      | Pass                                        | API `onboarding.test.ts` (T-3). App `onboarding.test.tsx`: "resumes at the saved step after the app is closed", "goes back to the previous step with the saved answer, even after a restart".                                      |
| T-4  | Birth date makes the user 15: kind stop, no profile saved                               | Pass                                        | API (real stack) T-4. API `onboarding.test.ts`. DB `03_rules.test.sql`. Shared `dates.test.ts`. App `onboarding.test.tsx`: the under-16 stop, including Android Back blocked (D-3) and the "went back to Step 1" case (D-46).      |
| T-5  | 5 ft 9 in and 176 lb are stored as 175.3 cm and 79.8 kg, and shown back in ft/in and lb | Pass                                        | Shared `units.test.ts`. API `onboarding.test.ts`. App `onboarding.test.tsx` (imperial is converted before saving) and `profile.test.tsx`: "shows height and weight back in feet, inches and pounds (T-5)".                         |
| T-6  | Worked example: 2,220 kcal, 160 g protein, 62 g fat, 256 g carbs                        | Pass                                        | API `targets/targets.test.ts`: "T-6: the worked example (NFR-0.7)". API `targets.test.ts`, `onboarding.test.ts` and `me.test.ts`.                                                                                                  |
| T-7  | Female, 30, 155 cm, 45 kg: 1,200 kcal with the minimum message                          | Pass                                        | API `targets/targets.test.ts`: "female: 1,200 (T-7, with the minimum-applied note)". App `onboarding.test.tsx`: "explains when a safety limit changed the number".                                                                 |
| T-8  | Custom 1,000 kcal refused, showing the 1,500 minimum                                    | Pass                                        | API `targets/custom-target.test.ts` and `targets.test.ts`. API (real stack) T-8. App `onboarding.test.tsx` (Step 7) and `profile.test.tsx` (Profile).                                                                              |
| T-9  | With a custom target, a new weight asks before replacing it                             | Pass                                        | API `profile.test.ts` (two T-9 tests). API (real stack) T-9. App `profile.test.tsx`: "asks before replacing your own target, then saves with the answer".                                                                          |
| T-10 | "Not yet" skips Step 6 and saves trains = false                                         | Pass                                        | API `onboarding.test.ts` and `account.test.ts`. DB `03_rules.test.sql`. Shared `requests.test.ts`. App `onboarding.test.tsx`: "skips the training details after not yet".                                                          |
| T-11 | "Suggest one for me" saves plan_choice = suggest                                        | Pass                                        | API `onboarding.test.ts` (T-11). DB `03_rules.test.sql`. App `onboarding.test.tsx`: "saves the training details".                                                                                                                  |
| T-12 | User B gets none of user A's data, through the API or the database                      | Pass                                        | DB `02_rls.test.sql`. API (real stack): "T-12: user B gets none of user A's data, through the API or the database".                                                                                                                |
| T-13 | Delete with "DELETE": no rows left; signing in again fails                              | Pass                                        | API (real stack): "T-13: DELETE /account removes the sign-in and every row; signing in again fails". DB `04_cascade.test.sql`. API `account.test.ts`. App `profile.test.tsx` (needs DELETE typed, then deletes and signs out).     |
| T-14 | Force-close and reopen: still signed in; Home within 2 seconds                          | Pass (signed in); timing still to check     | App `routing.test.tsx`: "opens straight to Home when a saved session exists (T-14)", and `secure-storage.test.ts`. The 2-second timing needs a real phone (see below).                                                             |
| T-15 | A failing test turns Actions red and blocks merging                                     | Pass                                        | `main` is protected, with "Typecheck, lint and test", "Database tests" and "API tests" required for everyone (read from GitHub on 21 December 2026). CI run #23 turned red on a type error in a test and was fixed before merging. |

## Functional requirements (section 3)

| ID      | Result          | Evidence                                                                                                                                               |
| ------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-0.1  | Pass            | App `email.test.tsx` and `verify.test.tsx`; auth settings in `supabase/config.jsonc` (D-38, D-40, D-41).                                               |
| FR-0.2  | Pass (app flow) | T-1.                                                                                                                                                   |
| FR-0.3  | Pass            | App `password-reset.test.tsx` (D-39).                                                                                                                  |
| FR-0.4  | Pass            | T-14; App `secure-storage.test.ts` (D-16).                                                                                                             |
| FR-0.5  | Pass            | App `routing.test.tsx`: "signs out from Profile and returns to Welcome" (D-51).                                                                        |
| FR-0.6  | Pass            | App `welcome.test.tsx`: both buttons stay off until the terms box is ticked, and the terms and privacy links open. The pages are live on GitHub Pages. |
| FR-0.7  | Pass            | App `onboarding.test.tsx` (the onboarding gate) and `profile.test.tsx` (Profile is closed until onboarding is done); T-3 (D-44).                       |
| FR-0.8  | Pass            | App `onboarding.test.tsx`, Steps 1 and 2 (D-43).                                                                                                       |
| FR-0.9  | Pass            | T-4; on Profile, a date under 16 is refused without deleting anything (App `profile.test.tsx`, D-48).                                                  |
| FR-0.10 | Pass            | T-5; untouched imperial values are not rounded (App `profile.test.tsx`, D-47).                                                                         |
| FR-0.11 | Pass            | App `onboarding.test.tsx` (Step 3). The labels match the SRS examples.                                                                                 |
| FR-0.12 | Pass            | App `onboarding.test.tsx`: "asks for a pace only when losing or gaining"; API `profile.test.ts`.                                                       |
| FR-0.13 | Pass            | API `profile.test.ts`: "a new target weight never changes the daily target (FR-0.13)", even with a custom target set.                                  |
| FR-0.14 | Pass            | App `onboarding.test.tsx`: Finish stays off until the notice is accepted.                                                                              |
| FR-0.15 | Pass            | T-6; App `onboarding.test.tsx` (the reason line).                                                                                                      |
| FR-0.16 | Pass            | T-8; App `profile.test.tsx` (going back to the calculated target).                                                                                     |
| FR-0.17 | Pass            | T-9; API `profile.test.ts` (recalculation, replace, keep, and "must replace"); App `profile.test.tsx` (D-49, D-50).                                    |
| FR-0.18 | Pass            | T-10.                                                                                                                                                  |
| FR-0.19 | Pass            | App `onboarding.test.tsx` (Step 6). Days 2 to 6, the experience bands and equipment match the SRS.                                                     |
| FR-0.20 | Pass            | T-11.                                                                                                                                                  |
| FR-0.21 | Pass            | App `onboarding.test.tsx` (the limits note is saved, trimmed).                                                                                         |
| FR-0.22 | Pass            | App `profile.test.tsx`: every answer has an edit screen, using the same forms as onboarding.                                                           |
| FR-0.23 | Pass            | API `profile.test.ts`: "one weight per day: a second one today replaces the first". DB unique key (D-11).                                              |
| FR-0.24 | Pass            | T-13.                                                                                                                                                  |
| FR-0.25 | Pass            | ESLint `i18next/no-literal-string` runs on every screen, component, form and profile file in CI.                                                       |
| FR-0.26 | Pass            | App `profile.test.tsx`: "shows today's four targets with the reason".                                                                                  |

## Non-functional requirements (section 8)

| ID       | Result                                              | Evidence                                                                                                                                                                                                                                                     |
| -------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-0.1  | Pass (screen count); timing still to check          | Onboarding has 7 steps; non-gym users answer 6. The under-3-minutes target needs a timed run on a phone.                                                                                                                                                     |
| NFR-0.2  | Still to check                                      | Needs a timed cold start on a mid-range Android phone (T-14).                                                                                                                                                                                                |
| NFR-0.3  | Pass                                                | T-12; DB `01_privileges.test.sql` (RLS on for every table, exact grants; D-30).                                                                                                                                                                              |
| NFR-0.4  | Pass                                                | App `secure-storage.test.ts`. The session is stored only through the chunked SecureStore adapter (D-16).                                                                                                                                                     |
| NFR-0.5  | Pass                                                | App `phase-0-rules.test.tsx`: "the app code never mentions the service-role key". The only env file in Git is `.env.example`. The Android bundle has no key-like tokens; its one `sb_secret_` text is Supabase's library checking a key's prefix, not a key. |
| NFR-0.6  | Pass                                                | `docs/legal/privacy.md` says health information is used only to run the app, and is never sold or shared with advertisers.                                                                                                                                   |
| NFR-0.7  | Pass                                                | T-6, plus the full set of formula and limit tests in API `targets/targets.test.ts`.                                                                                                                                                                          |
| NFR-0.8  | Pass                                                | The lint rule above runs in the required "Typecheck, lint and test" check.                                                                                                                                                                                   |
| NFR-0.9  | Pass                                                | App `phase-0-rules.test.tsx`: every button style is at least 48 dp tall, and every text field on every screen has a label. Font scaling is never turned off (D-53).                                                                                          |
| NFR-0.10 | Pass                                                | App `phase-0-rules.test.tsx`: no screen text uses judging words about bodies (D-52).                                                                                                                                                                         |
| NFR-0.11 | Pass                                                | App `onboarding.test.tsx`: "keeps the answer when the network drops, and saves it on retry"; each step is saved as it goes (FR-0.7).                                                                                                                         |
| NFR-0.12 | Pass (Android version); screen sizes still to check | The build's minimum is Android 7 (API 24), so Android 8 and newer are covered. Layouts scroll; a look on a 5-inch and a 7-inch screen is still to do.                                                                                                        |

## Still to check by hand

These need a real phone, or a setup only the project owner can do:

1. **Google sign-in, live (T-1, FR-0.2):** create the Google OAuth client, fill in `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, make an EAS development build (D-18), then sign up with Google and confirm you land on Step 1.
2. **Email links on a phone (FR-0.1, FR-0.3):** sign up with a real email, open the confirmation link on the phone, and try a password reset link.
3. **Speed (T-14, NFR-0.2):** on a mid-range Android phone, sign in, force-close the app, reopen it, and time how long Home takes to appear (target: under 2 seconds).
4. **Onboarding time (NFR-0.1):** time a first run from Step 1 to Home (target: under 3 minutes).
5. **Screen sizes (NFR-0.12):** look at every screen on a small (5-inch) and a large (7-inch) phone or emulator.
