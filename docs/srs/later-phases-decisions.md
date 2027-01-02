# Phases 2 to 8 – review and decisions

Made on 28 December 2026 by checking the SRS files for Phases 2 to 8 against each other and
against the built app. Where this file and an SRS disagree, this file wins. When a phase starts,
its own decisions file continues the numbering.

## Needs the project owner

These can't be decided or done by code alone. None of them blocks Phases 1 to 3.

| When                                    | What                                                                                | Why                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------- |
| Before Phase 4                          | Choose the AI provider (P4-D-1)                                                     | Gemini's terms don't allow this app |
| Before the Phase 2 and Phase 1 releases | Someone checks the exercise texts and the food list                                 | NFR-2.7, Phase 1 section 9          |
| Before Phase 4 launch                   | Check a mental-health helpline for Pakistan by calling it                           | Rule S-1                            |
| Phase 6                                 | Google Play account (US$25 and ID), final app name, at least 12 testers for 14 days | Play's rules                        |
| Phase 7                                 | A native Urdu reviewer, and a second one for health and legal text                  | Phase 7 section 3.1                 |
| Phase 8                                 | Apple Developer membership (US$99 a year) and an iPhone to test on                  | Apple's rules                       |

## Every phase

- LP-D-1 (Phase 0 D-36): Phase 5 says it is the first to need a database function. In fact Phase 1 (a food with its servings) and Phase 2 (a plan with its days) need one too. All of them run as the signed-in user, unless a decision says otherwise.
- LP-D-2: Everything saved offline gets its id on the phone, as in Phase 1 (P1-D-12), and waits in the same encrypted on-phone database (P1-D-20).

## Phase 2: Gym

- P2-D-1 (NFR-2.2): `workout_sessions.id` is made on the phone too, not only the set ids. Otherwise a workout can't be started offline.
- P2-D-2 (NFR-2.2, FR-2.18, FR-2.22): The summary, records and progression hints are worked out in `packages/shared`, so the phone can show them offline and the backend gets the same numbers.
- P2-D-3 (FR-2.4, section 3.1): There are no 5 or 6 day templates for home dumbbells or bodyweight. The table in section 3.1 wins over "2 to 6 days for all three equipment levels"; those users are offered 4 days with the reason.
- P2-D-4 (section 3.1): Each number of days is its own template, with every training day written out (3 days of Full body A/B = A, B, A). A plan day holds one weekday, so a day used twice a week must exist twice.
- P2-D-5 (section 3.4): `exercises` gets a `load_type` (barbell, machine, dumbbell, bodyweight). The hint rules need it and the table didn't have it.
- P2-D-6 (section 3.4): A hint compares past sets with the plan's current rep range.
- P2-D-7 (NFR-2.5): Weights are stored in kg with 3 decimal places, so a weight typed in lb shows the same number again.
- P2-D-8 (NFR-2.8): Exercise and template text lives in the database, not in the app's translation file, because Phase 7 adds `name_ur` columns there.
- P2-D-9 (section 3.2): "Advanced" uses the intermediate-plus templates.
- P2-D-10 (section 8): Main lifts rest 120 seconds by default, other exercises 90. The screen stays on during a workout.
- P2-D-11 (FR-2.17): The rest timer uses a local notification, so notification permission is first asked here, not in Phase 6.

## Phase 3: Progress and check-in

- P3-D-1 (FR-3.1, Phase 0 T-9): With a custom calorie target, every weigh-in would ask "replace your target?". From Home and Progress the app keeps the user's own target without asking, and only asks if it is no longer safe. Profile still asks.
- P3-D-2 (FR-3.4): The "hide weight" choice needs a place: a new `weight_display` column on `profiles`.
- P3-D-3 (FR-3.12, NFR-3.3): A check-in saved offline and sent more than 7 days late is refused. The app then says so instead of dropping it silently.
- P3-D-4 (section 4): The `/photos` routes and the `progress_photos` table are not built. Photos stay on the phone.
- P3-D-5 (FR-3.17): "Planned" workouts come from the plan that was active that week, with its weekdays as they are now. Old weekday changes are not kept.
- P3-D-6 (FR-3.15): A new day's water goal starts as the last one the user chose.
- P3-D-7 (FR-3.17): Plan days without a fixed weekday count as planned once a week. In the week a plan was made, days that were already over don't count.
- P3-D-8 (`/progress/weight`): The route has no `range`. The trend depends on every weight since the first, so the phone gets them all, works out the trend with the shared formula, and shows the chosen range. This also works offline.
- P3-D-9 (FR-3.16): A streak counts the days that were done; the free day keeps it but adds nothing.
- P3-D-10 (NFR-3.3): `POST /weights` accepts the `date` of the weigh-in, so a weight that waited for internet lands on its own day. An older one never changes the target.
- P3-D-11 (FR-3.10): The side of a pain is left out for parts without sides, such as the neck.
- P3-D-13 (FR-3.1, FR-3.8, NFR-3.3): Weights, check-ins, measurements and water are all saved the same way: first on the phone, then sent. The phone keeps one change per kind and day, and a newer one replaces it, so nothing is sent twice.
- P3-D-14 (FR-3.14): The phone applies the "see a doctor" rule itself with the shared formula, so the suggestion also comes without internet.
- P3-D-15 (FR-3.7): Progress photos (Could) are not built yet. They need the camera, and so a new native package and a new build of the app.
- P3-D-16 (section 6): The Progress tab is called "Body", as in the approved design. Weigh-ins are for today only, on a ruler that starts at the last weight. The profile keeps the field for typing a weight.
- P3-D-12 (section 4): `measurements` has no separate id: the user and the day are the key.

## Phase 4: AI coach

- P4-D-1 (FR-4.7, section 5): **Gemini's free tier can't be used, and this blocks Phase 4 until the owner chooses.** Its terms (read on 28 December 2026) say users must be 18 or older and that apps likely to be used by under-18s are not allowed; EasyFit accepts 16. They also forbid sending sensitive or personal information on the free tier, where people may read it. EasyFit would send health data. A consent screen doesn't change that. Options: a provider whose terms allow this use, a small paid budget, or releasing without the coach.
- P4-D-2 (S-7, section 10): Whatever the provider, the coach is only for users aged 18 and over, unless the provider's terms clearly allow younger users. Everyone else keeps the rest of the app.
- P4-D-3 (FR-4.14): Memory search uses the small text model built into Supabase Edge Functions, so notes aren't sent to an outside company for this. It understands English only.
- P4-D-4 (FR-4.10, NFR-4.6): `coach_usage` can only be changed by a database function with its own rights. Under the usual rules a user could reset their own count, and the shared daily total can't belong to one user.
- P4-D-5 (NFR-4.6): 1,000 users × 20 messages is 20,000 calls a day, probably far above any free limit. The shared daily budget decides, so the coach will sometimes be "resting".

## Phase 5: Suggestions

- P5-D-1 (section 3.4, 4.1): A lighter week needs a place: a `light_until` date on `plans`. The plan's own sets are never changed, so it ends by itself. It lasts 7 days from the day the user approves it, not until Monday: approved on a Saturday, it would otherwise last 2 days.
- P5-D-2 (T5-4, section 4.1): Nearly every exercise for the front of the thigh loads the knee, so "same primary muscle without the knee tag" often finds nothing. The swap looks for the same muscle first, then the same muscle group (legs).
- P5-D-3 (section 3.3): An approved calorie change is a custom target, so P3-D-1 must be built first. Otherwise the next weigh-in would ask to undo it.
- P5-D-4 (FR-5.13): AI-written plans depend on P4-D-1. The rest of Phase 5 (patterns, proposals, undo) uses no AI and can be built before it.
- P5-D-5 (FR-5.4, FR-5.11 to FR-5.14): Built after Phase 4: the coach's proposals in chat, "change sets or reps" (only the chat creates it) and AI-written plans.
- P5-D-6 (section 5): `GET /suggestions` answers with everything the screens show, instead of 5 separate routes, and every change answers with the same. The daily run is `POST /suggestions/run`, and undo is `POST /proposals/:id/undo`. The change history and the answered suggestions are one list.
- P5-D-7 (section 3.1): A day only counts with a check-in and with food logged, and today doesn't count yet. The day after the food is on neither side, because a symptom then may still come from it. Days without the food also look at the next day, so both sides are counted the same way. Otherwise a food eaten every second day would be blamed for a symptom that comes at random.
- P5-D-8 (section 3.3): A calorie proposal also needs 10 weigh-ins in the 21 days, or the trend is flat only because nobody stepped on the scale, and a target that stayed the same (within 50 kcal). Nobody under 18 is told to eat less.
- P5-D-9 (section 9): The same thing is proposed again at the earliest 30 days after it was answered, expired or undone. A swap replaces the exercise on every day of the plan.
- P5-D-10 (FR-5.16): Once pain is strong (7 or more), or stays after a swap, no exercise is swapped for that body part any more. Only the advice to see a professional is shown.
- P5-D-11 (section 3.4): A lighter week needs at least 3 check-ins in the 7 days.
- P5-D-12 (FR-5.17): Suggestions are on at first. The engine is EasyFit's own code and sends nothing to anyone.
- P5-D-13 (NFR-5.2): Undo is refused when the old calorie target is no longer within the safety limits.
- P5-D-14 (section 7): Suggestions, possible links, watched foods and the change history are one screen, opened from the Body tab. For most users each is a short list or empty, so four screens would mostly be empty ones.
- P5-D-15 (FR-3.4, NFR-5.4): People who hide their weight see the reason for a calorie change without kilograms.
- P5-D-16 (section 7): Suggestions are not kept on the phone. Without internet there are none, because approving needs the backend's checks anyway.

## Phase 6: Launch

- P6-D-1 (FR-6.9): All reminders together can pass 3 a day. When they do, the order is workout, check-in, summary, meals.
- P6-D-2 (FR-6.1): Supabase's free plan allows 2 active projects (dev and prod), pauses a project after a week without use, and has no backups. So FR-6.4 (the weekly backup) becomes a Must.
- P6-D-3 (FR-6.11): If Phase 4 isn't ready, the app can launch without the coach. The store text and the privacy policy then don't mention it.
- P6-D-4 (FR-6.8, section 4): The phone plans the reminders itself, so the choices also stay on the phone: no `reminder_settings` and `push_tokens` tables and routes. They would only be needed for FR-6.10 (Could), which is not built. A new phone starts with all reminders off.
- P6-D-5 (FR-6.13): `GET /export` answers with JSON, and the phone makes the ZIP. The user chooses the folder. A database test fails when a new table is forgotten.
- P6-D-6 (FR-6.17): The oldest version that works and the maintenance notice are the optional secrets `MINIMUM_APP_VERSION` and `MAINTENANCE=on` of the Edge Function, so they change without a new release. If the answer doesn't come, the app works as always.
- P6-D-7 (FR-6.8): Reminders are planned 14 days ahead, again each time the app is opened. Someone who stops using EasyFit gets no more after two weeks.
- P6-D-8 (FR-6.8): Meal reminders are for lunch and dinner, and times change in steps of 30 minutes. With a limit of 3 a day, a third meal would hardly ever come.
- P6-D-9 (FR-6.11, FR-6.12): The website is made of plain files (Next.js static export). The privacy policy and terms come from `docs/legal`, so there is one text. Until the app is on Google Play it says "Coming soon".
- P6-D-10 (FR-6.14): Browsers may call only `DELETE /account` from another website, and it still needs the sign-in token. People who use Google sign in with Google there.
- P6-D-11 (FR-6.4): The code repository is public, so the weekly backup doesn't run there: even an encrypted file shouldn't be open to everybody. `docs/launch/backup.yml` is for a small private repository. It encrypts with a public key; only the owner has the key that opens it.
- P6-D-12 (FR-6.15, NFR-6.3): Crash reports go to Sentry (free plan). Only a fixed list of things is sent: the kind of error, the place in the code, the phone's model. Numbers and quoted parts are cut out of error texts. Without an address in the build settings nothing is sent.
- P6-D-13 (FR-6.2, NFR-6.2): `backends.json` names the test and the production project, and every build checks its settings against it first. There is no production project yet, so a production build stops on purpose.
- P6-D-14 (FR-6.1): Production is updated by GitHub after all checks on `main` passed. It is off until the variable `PRODUCTION_PROJECT` is set.
- P6-D-15 (FR-6.5): Brevo sends the emails: its free plan works with one confirmed sender address. Services such as Resend need a domain, which costs money each year.
- P6-D-16 (FR-6.18): Usage counts (Could) are not built. Google Play already shows installs and active users.

## Phase 7: Urdu

- P7-D-1 (section 4): The Roman Urdu spelling rules must also be applied to the stored names, not only to what the user types. Otherwise "chaawal" becomes "chawal" but a food saved as "chaawal" no longer matches.
- P7-D-2 (FR-7.2, FR-7.7): The app restarts to change the language, because Android can only turn a screen around at a start. It says so first. The restart is the same for a language that comes from the account.
- P7-D-3 (FR-7.3): `profiles.language` is empty until the app sends it. An account from before Phase 7 then takes the language of the phone, instead of being put back to English.
- P7-D-4 (FR-7.3): Only a fresh answer from the backend can change the language, never the copy on the phone. What was just chosen on this phone wins until it is sent.
- P7-D-5 (FR-7.10): Search compares whole names first, in English, Roman Urdu and Urdu letters, and then parts of names. Letters typed with an Arabic keyboard count as the Urdu ones.
- P7-D-6 (FR-7.9): Exercise names stay in English, because gyms use them. The steps are in Urdu.
- P7-D-7 (FR-7.4, FR-7.6): The weight chart, the ruler and all numbers stay left to right, with the digits 0 to 9.
- P7-D-8 (FR-7.16): The Naskh font and Urdu digits (Could) are not built, so `urdu_font` and `digits` are not in the database.
- P7-D-9 (FR-7.14): The sign-in service sends the emails and can't read our tables, so the language is also saved in the sign-in account.
- P7-D-10 (FR-7.15): If the Urdu and the English legal text ever differ, the English one counts. The text says so.
- P7-D-11 (FR-7.12, FR-7.13): The Urdu coach waits for Phase 4 (P4-D-1).
- P7-D-12 (FR-7.15, FR-6.11): The website is built around the 3D figure, with the same drawing code as the app. Without WebGL 2 the page works the same, without the figure.

## Phase 8: iOS and desktop

- P8-D-1 (FR-8.3): Ending the Apple link needs a token that Apple gives at sign-in, so it must be stored, on the server only. "Phase 8 adds no tables" is therefore wrong.
- P8-D-2 (T8-1): Sign in with Apple sends no verification email, because Apple has already checked the address. The test uses a password-reset or other email instead.
- P8-D-3 (NFR-8.6): SecureStore and the encrypted database don't exist in a browser, so the web version keeps its data in a different way. This is designed when the phase starts.
