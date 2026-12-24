# Phase 0 – decisions

Decisions made after reviewing the Phase 0 SRS (`docs/srs/phase-0.md`). Where this file and the
SRS disagree, this file wins. One line per decision, with the requirement or test it affects.

## Accounts

- D-1 (FR-0.6, FR-0.2): The terms and privacy checkbox sits on the Welcome screen, so it covers both Google and email sign-up.
- D-2 (FR-0.6, FR-0.9, T-4): Terms acceptance is kept in the auth user's metadata until the profile row is created; the profile row is created only after the Step 1 age check passes, and `terms_accepted_at` is copied into it then.
- D-3 (FR-0.9, T-4): An under-16 user sees a stop screen with one "OK" button; the server then deletes their auth account and the app signs them out. They cannot go back and change the date in that session.
- D-4 (FR-0.9, section 6): Because of D-3, a second route (the under-16 stop) uses the service-role key, in addition to `DELETE /account`. The key stays server-side only, as an Edge Function secret.
- D-5 (section 7, T-15): Until GitHub branch protection is on (after the Student Pack is approved), work happens on one feature branch per milestone and is merged through pull requests.

## Target formula

- D-6 (section 4, T-7, D-32): A loss target is never set above TDEE. If the minimum calorie floor is above TDEE, the target is capped at TDEE and the app shows a plain message. Exception: if TDEE is under 1,200, the target is 1,200 and the app says a safe loss target can't be calculated for this profile and suggests talking to a doctor.
- D-7 (section 4 step 5): The fat floor (0.6 g per kg) uses the same adjusted weight as protein (the weight at BMI 25 when BMI is over 30). Carbs never go below 0.
- D-8 (section 4, T-6, NFR-0.7): Rounding copies the worked example exactly: grams are rounded to the nearest whole number, and carbs are calculated from the unrounded fat kcal.
- D-9 (FR-0.16, T-8): A custom calorie target has a maximum of 5,000 kcal. Its macros come from the custom calorie number using the same section 4 rules.
- D-10 (FR-0.17): Targets are recalculated when any formula input changes: weight, height, date of birth, body type, activity, goal or pace.
- D-20 (section 4 step 4): When the 25% loss cap applies, the calorie target is rounded up to the next 10 kcal (not to the nearest), so it never ends below the cap.
- D-21 (section 4 step 5, T-6): Carbs are calculated from unrounded protein and fat kcal; grams are rounded only at the end.
- D-22 (section 4 step 4, D-6): When a loss target is capped at TDEE, it is rounded down to the next 10 kcal, so it never ends above TDEE. This only happens when TDEE is 1,200 or more; below that, D-6's exception applies.
- D-32 (section 4, section 5, D-29): Every target is between 1,200 and 5,000 kcal. The database enforces this on every `daily_targets` row, so it holds even for direct writes. A calculated target above 5,000 is capped at 5,000 and the app says so.
- D-23 (FR-0.16, T-8): If a custom target breaks both the minimum and the 25% loss cap, the refusal shows the higher of the two limits (the lowest number that will be accepted).
- D-24 (FR-0.16): The 25% loss cap applies to any custom target below TDEE, whatever the profile's goal (including maintain).
- D-25 (FR-0.9, T-4): Someone born on 29 February turns a year older on 1 March in years without a 29 February.

## Data and API

- D-11 (FR-0.23): FR-0.23 (dated weight entries) is treated as Must, because current weight only lives in `weight_entries`.
- D-12 (FR-0.23, section 5): "Today" is the phone's local date, for `weight_entries.entry_date` and `daily_targets.valid_from`. If targets change twice on one day, the latest change wins.
- D-13 (FR-0.17, T-9, section 6): `POST /weights` uses the same ask-first flow as `PATCH /profile`: both return `needsConfirm: true` when a custom target would be replaced, and the user confirms by resending with `confirmReplaceCustom: true`.
- D-14 (FR-0.24, T-13): For Google users, signing in again after deleting the account creates a fresh, empty account. This is acceptable.
- D-15 (FR-0.9, section 9): The age check happens at Step 1, as the text says. The flow diagram showing it after Step 2 is wrong.
- D-33 (FR-0.17, T-9, D-13): `confirmReplaceCustom` has three states. Left out: nothing is saved and the reply is `needsConfirm: true`. `true`: the change is saved and the custom target is replaced by the calculated one. `false`: the change is saved and the custom target is kept. If the custom target would break a safety limit after the change, it cannot be kept and only `true` is accepted.
- D-34 (FR-0.16, FR-0.14): "Set my own" at Step 7: the app calls `POST /onboarding/complete` first (which saves the calculated target), then `PUT /targets/custom`.
- D-35 (D-12, D-26): Requests that save something or depend on "today" send `today` (the phone's local date, YYYY-MM-DD). The backend accepts it only if it is within one day of its own UTC date; otherwise it replies 400.
- D-36 (section 6): The backend does not use database transactions. Writes in one request are ordered so that if one fails halfway, sending the same request again finishes the job (for example, `/onboarding/complete` saves the target before marking onboarding done).
- D-37 (section 7, T-12, T-13): A CI job named "API tests" runs the real routes against a local Supabase stack in GitHub Actions, and is a required check on `main`.

## Database

- D-26 (FR-0.9, section 5): The database's age rule allows one day of slack (the database's "today" is UTC; Pakistan is UTC+5). The exact 16+ check happens in the backend, using the phone's local date (D-12).
- D-27 (FR-0.8, FR-0.21): `display_name` is 1–50 characters; the injuries/limits note (`limits_note`) is at most 500 characters.
- D-28 (FR-0.18, FR-0.19, T-10): The database requires all gym details to be empty when `trains = false`. When `trains = true` they may be empty during onboarding (Step 5 is saved before Step 6); the backend checks they are filled in at `/onboarding/complete`.
- D-29 (NFR-0.3, section 4): Known limitation, accepted: the app ships the public key, so a user can skip the backend and write directly to their own rows (for example their own `daily_targets`). RLS still blocks every other user's rows.
- D-30 (NFR-0.3, NFR-0.5): New tables get no API access automatically. Migrations grant the `authenticated` role exactly what it needs on each table and grant nothing to `anon` (or `service_role`). CI's database is set up the same way, and a test fails if any grant is missing or extra.
- D-31 (section 7): The Supabase CLI is a dev dependency (the `supabase` npm package). Its install script would be allowed, but version 3 has none, so no install scripts run in this repo.

## Technical

- D-16 (FR-0.4, NFR-0.4): The Supabase session is split across several Expo SecureStore entries (SecureStore holds about 2 KB per value). It is never written to plain storage.
- D-17 (FR-0.1, FR-0.3): Supabase's built-in email has a very low free-tier rate limit. It is fine for development; a free SMTP provider is needed before launch (see the Phase 6 checklist below).
- D-18 (FR-0.2, T-1): Google sign-in needs an EAS development build, not Expo Go. The Google OAuth client IDs are created by the project owner.
- D-19 (section 7): `packages/shared` is imported by both Node (app, Vitest) and Deno (Edge Functions). Relative imports use explicit `.ts` extensions, and bare package names (`zod`, `hono`) are mapped in the function's `deno.json`. CI runs `deno check` on the function to prove this works.
- D-38 (FR-0.1, T-2): Email confirmation uses Supabase's standard link email, because the free tier can't change email templates (so no typed codes) without a custom SMTP provider (D-17). The link opens the app at `auth-callback` and signs the user in (PKCE: only the phone that signed up can use it). Opened on another device, the link still confirms the email, so "I've confirmed my email" signs in with the password from a moment ago, kept in memory only. After an app restart the user simply signs in.
- D-39 (FR-0.3): Password reset uses the same kind of link. Opened on the phone, it shows "Choose a new password"; the new password is saved with the user signed in, and "Cancel" signs out.
- D-40 (FR-0.1): Passwords need at least 8 characters, checked in the app and set as Supabase's minimum in `supabase/config.jsonc`.
- D-41 (FR-0.1, FR-0.3): Supabase may send email links to `easyfit://**` and, in the dev project only, `exp://**` (Expo Go). The production project will allow `easyfit://**` only. Auth settings live in `supabase/config.jsonc` and are applied with `supabase config push`, never changed by hand in the dashboard.
- D-42 (FR-0.4, NFR-0.2): The app learns the sign-in state only from Supabase's `onAuthStateChange` (which first reports the saved session), and the root layout moves the user to the right screen whenever it changes. `Stack.Protected` guards also block screens that don't fit the state, for links that open a screen directly.
- D-43 (FR-0.8): The date of birth is typed into three number fields (day, month, year) rather than a calendar picker: quicker for a birth date, readable by screen readers, and no extra package. It must be a real date between 1900 and today.
- D-44 (FR-0.7): After sign-in the app loads `GET /me`. Until onboarding is finished, the user can only be on steps up to the one they have reached (minus Step 6 after "not yet"), and Home is closed. Back opens the previous step with its saved answers, even after an app restart; saving an earlier step again moves to the next screen. If `/me` can't be loaded, the start screen says so and offers "Try again" (no silent retries).
- D-45 (FR-0.10): In imperial, height is whole feet and inches and weight is whole pounds. Both are converted to metric (1 decimal place) before saving, and switching units converts what has already been typed. Decimal numbers accept "," as well as ".".
- D-46 (FR-0.9, D-3): Someone who goes back to Step 1 and changes their date of birth to under 16 already has a profile, so `POST /onboarding/under-16` refuses (PROFILE_EXISTS). The stop screen's "OK" then deletes the account with `DELETE /account` instead, so the result is the same: the account is gone.
- D-47 (FR-0.10, T-5): A saved height or weight is used exactly as saved until the user types in that field. Otherwise showing it in imperial and converting back would change it slightly (175.0 cm shows as 5 ft 9 in, which is 175.3 cm).
- D-48 (FR-0.9, FR-0.22): On Profile, a date of birth under 16 is refused with a message; nothing is saved or deleted. The under-16 stop screen (D-3) is for onboarding only.
- D-49 (FR-0.17, FR-0.22, FR-0.23): Profile edits units, height and weight on one screen. Only what changed is sent (`PATCH /profile` for units and height, `POST /weights` for weight), and both calls get the same "replace or keep your own target?" answer. If either one asks, the whole change is sent again with the answer.
- D-50 (FR-0.22, FR-0.17): Profile's edit screens reuse the onboarding questions, so both check answers the same way. When the backend asks before replacing the user's own target, the question replaces the Save button, with "Use the new calculated target", "Keep my own target" (only if it is still safe) and "Cancel".
- D-51 (FR-0.5, FR-0.26): Sign out moves from Home to Profile, as FR-0.5 says. Home shows a greeting, the four targets, the reason (or "This is your own target"), any safety-limit note, and a link to Profile.
- D-52 (NFR-0.10, FR-0.15): The word "Fat" is allowed only as the name of the nutrient target, which FR-0.15 requires. No other screen text may use judging words about bodies; a test checks every English string. The Step 6 example "bad knee" became "sore knee".
- D-53 (NFR-0.9): Every button is at least 48 dp tall, including text-only "link" buttons such as Back (they were 40 dp). The app never turns off font scaling, so text follows the phone's font size.
- D-54 (FR-0.1, FR-0.3, D-41): Supabase refuses email-link addresses whose host is a raw IP, such as Expo Go's `exp://10.100.21.188:8081`, and sends the user to its fallback page instead. When testing email links in Expo Go, start Expo with `REACT_NATIVE_PACKAGER_HOSTNAME=<IP>.nip.io` so the address has a name. Real builds use `easyfit://` and are not affected.
- D-55 (FR-0.2, T-1, D-18): Google sign-in uses one Google Cloud project with two OAuth clients. The "Web application" client's ID is used by the app (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`) and by Supabase, which checks Google's ID token against it. The "Android" client (package `com.easyfitapp.mobile` plus the SHA-1 of the EAS signing key) lets the app ask Google at all. The Supabase client ID and secret live in `supabase/.env` (Git-ignored) and reach the dev project through `supabase config push --yes`; the CLI does not read a piped "y". The app's development build is made with EAS (`eas.json`, profile `development`).
- D-56 (T-14, NFR-0.2): Start time is measured on a standalone build (`eas.json`, profile `preview`), because Expo Go and the development build load their code from the laptop. It uses the dev Supabase project. Its settings are the four public `EXPO_PUBLIC_` values, stored as EAS environment variables; no secret is stored there.
- D-57 (NFR-0.2, T-14, FR-0.4, D-42): Timed by hand on a phone, the first standalone build took 3 to 5 seconds to show Home, because it waited for the backend. The app now keeps the last `GET /me` answer in encrypted storage (it is health data), shows it at once, and replaces it when the fresh answer arrives. It is saved only after onboarding, only shown to the same user, and deleted on sign-out. The saved sign-in is also used straight away instead of waiting for Supabase to refresh it, so opening the app offline no longer shows Welcome to a signed-in user.

## Phase 6 launch checklist

- [ ] Set up a free SMTP provider for Supabase Auth emails before launch (D-17).
- [ ] Check the name "EasyFit" is free on Google Play (SRS section 11).
- [ ] In the production Supabase project, allow only `easyfit://**` as a redirect URL (D-41).
