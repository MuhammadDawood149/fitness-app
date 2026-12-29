# EasyFit Phase 2 – acceptance report

Checked on 30 December 2026 against [phase-2.md](phase-2.md) and [phase-2-decisions.md](phase-2-decisions.md).

**Result: Phase 2 is built but not accepted yet.**

- All 26 functional requirements are built and covered by automated tests that run in CI.
- Three Must requirements are open: nobody has reviewed the exercise texts (NFR-2.7), exercise names are only in English (NFR-2.8), and staying inside the free plan is not proven (NFR-2.10).
- The SRS says all 15 tests must also pass on a real Android phone (section 7). None has been done on a phone yet. The list is at the end.

**How to read this:**

- **App** means Jest tests in `apps/mobile/src/__tests__/`. They run the real screens and navigation, with Supabase and the backend replaced by stand-ins.
- **API** means `supabase/functions/api/src/routes/gym.test.ts`. It runs the real routes against an in-memory store.
- **API (real stack)** means `supabase/functions/api/integration/api.itest.ts`. It runs the real routes against a local Supabase stack in CI.
- **DB** means pgTAP tests in `supabase/tests/database/`. They run against the real migrations.
- **Shared** means `packages/shared/src/gym.test.ts`.
- **Automated** means the tests pass, but the step on a phone is still open.

## Acceptance tests (section 7)

| Test  | What it proves                                                       | Result                | Evidence                                                                                           |
| ----- | -------------------------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------- |
| T2-1  | 3 days, beginner, full gym gives Full body A/B, with the reason      | Automated             | App `gym.test.tsx`: "T2-1, T2-5". API (real stack): "Phase 2 T2-1 to T2-3".                        |
| T2-2  | 6 days for a beginner gives 4 days, with an explanation              | Automated             | App `gym.test.tsx`: "T2-2". API (real stack): "Phase 2 T2-1 to T2-3".                              |
| T2-3  | 5 days with dumbbells at home gives Dumbbell upper/lower             | Automated             | Shared: "suggestPlan". API (real stack): "Phase 2 T2-1 to T2-3".                                   |
| T2-4  | Changing a template doesn't change a user's plan                     | Automated             | DB `07_gym.test.sql`: "T2-4".                                                                      |
| T2-5  | 3 days are Mon, Wed and Fri; other days are rest days                | Automated             | App `gym.test.tsx`: "T2-1, T2-5" and "T2-5: shows a rest day". Shared: "T2-5".                     |
| T2-6  | A set is filled in from last time and takes 1 tap                    | Automated (taps only) | App `workout.test.tsx`: "T2-6, T2-9". The 5 seconds have not been measured.                        |
| T2-7  | A whole workout without internet is sent once                        | Automated             | App `workout.test.tsx`: "T2-7". API: "T2-7". API (real stack): "Phase 2 T2-7, T2-11".              |
| T2-8  | A workout goes on after the app was closed                           | Automated             | App `workout.test.tsx`: "T2-8". The test closes and reopens the screens; it can't kill a real app. |
| T2-9  | 3 × 12 at 40 kg gives "Try +2.5 kg", or +5 lb                        | Automated             | Shared: "T2-9". App `workout.test.tsx`: "T2-6, T2-9" and "T2-9, T2-15".                            |
| T2-10 | Twice below the range gives "Stay at this weight, or drop about 10%" | Automated             | Shared: "T2-10". App `workout.test.tsx`: "T2-10".                                                  |
| T2-11 | 60 kg × 5 is a one-rep max of 70 kg, and a record                    | Automated             | Shared: "T2-11". App `workout.test.tsx`: "T2-7". API: "T2-11".                                     |
| T2-12 | User B can't reach user A's workouts                                 | Automated             | DB `07_gym.test.sql`: "T2-12". API and API (real stack): "T2-12".                                  |
| T2-13 | A swap only offers the same muscle with the user's equipment         | Automated             | App `gym.test.tsx`: "T2-13".                                                                       |
| T2-14 | A "Not yet" user answers the gym questions and gets a plan           | Automated             | App `gym.test.tsx`: "T2-14".                                                                       |
| T2-15 | 100 kg is 220.5 lb, and 100 kg again                                 | Automated             | Shared: "T2-15". App `workout.test.tsx`: "T2-9, T2-15" shows 220.5 lb.                             |

## Functional requirements (section 2)

"Pass" means the automated tests pass.

| ID      | Result    | Evidence                                                                                                                                                      |
| ------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-2.1  | Pass      | The library has 115 exercises. DB `08_gym_content.test.sql`: at least 80, with 3 to 5 steps each. App `gym.test.tsx`: "opens an exercise with its steps".     |
| FR-2.2  | Pass      | App `gym.test.tsx`: "searches the library from the Gym screen". The filters by muscle and equipment are used in "T2-13".                                      |
| FR-2.3  | Pass      | App `gym.test.tsx`: "adds a day with an exercise of the user's own". API: "a custom exercise only to its owner". DB `07_gym.test.sql`.                        |
| FR-2.4  | Pass      | DB `08_gym_content.test.sql`: "all templates, each for beginners and intermediates", and each only needs the equipment it is for.                             |
| FR-2.5  | Pass      | App and API: "filters the templates by days and equipment".                                                                                                   |
| FR-2.6  | Pass      | T2-1, T2-2 and T2-3.                                                                                                                                          |
| FR-2.7  | Pass      | T2-4. DB `07_gym.test.sql`: "create_plan copies the days and exercises".                                                                                      |
| FR-2.8  | Pass      | T2-13. App `gym.test.tsx`: "changes names, order, weekdays and numbers". API: "can be changed".                                                               |
| FR-2.9  | Pass      | DB `07_gym.test.sql`: "the old plan is archived" and "only one is active".                                                                                    |
| FR-2.10 | Pass      | T2-5. App `gym.test.tsx`: "lets the user choose other weekdays". App `workout.test.tsx`: "done, missed or still to come".                                     |
| FR-2.11 | Pass      | App `gym.test.tsx`: "shows today's workout on Home". All tests in `workout.test.tsx` start from Home with one tap.                                            |
| FR-2.12 | Pass      | Every day of the plan has a Start button on the Gym screen. Seen in a browser; the tests start the day from Home.                                             |
| FR-2.13 | Pass      | App `workout.test.tsx`: "T2-6, T2-9" shows the prescription, last time and the hint.                                                                          |
| FR-2.14 | Pass      | T2-6 and T2-15.                                                                                                                                               |
| FR-2.15 | Pass      | API: "refuses numbers that do not fit the exercise". App `workout.test.tsx`: "T2-7" logs a timed exercise.                                                    |
| FR-2.16 | Pass      | App `workout.test.tsx`: "adds sets, swaps an exercise and keeps the sets that are done".                                                                      |
| FR-2.17 | Automated | App `workout.test.tsx`: "rests after a set, with an alert for when the screen is off". The notification itself needs a phone (P2-D-50).                       |
| FR-2.18 | Pass      | App `workout.test.tsx`: "T2-7" sees the volume and the record.                                                                                                |
| FR-2.19 | Pass      | T2-8.                                                                                                                                                         |
| FR-2.20 | Pass      | App `workout-history.test.tsx`: "changes sets, date, rating and note" and "asks before deleting, and deletes". API: "changes a past workout, and deletes it". |
| FR-2.21 | Pass      | App `workout.test.tsx`: "T2-7" sends the rating. App `workout-history.test.tsx` shows and changes the rating and the note.                                    |
| FR-2.22 | Pass      | T2-9 and T2-10. Shared: "progressionHint".                                                                                                                    |
| FR-2.23 | Pass      | T2-11. Shared: "newRecords".                                                                                                                                  |
| FR-2.24 | Pass      | App `workout-history.test.tsx`: "the history of an exercise". The drawing of the chart was looked at in a browser.                                            |
| FR-2.25 | Pass      | T2-14.                                                                                                                                                        |
| FR-2.26 | Pass      | App `gym.test.tsx`: "the limits note on Gym".                                                                                                                 |

## Non-functional requirements (section 5)

| ID       | Result         | Evidence                                                                                                                                                                     |
| -------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-2.1  | Automated      | T2-6: 1 tap. Not timed on a phone.                                                                                                                                           |
| NFR-2.2  | Automated      | T2-7.                                                                                                                                                                        |
| NFR-2.3  | Automated      | T2-8. Every change is written to the phone's database at once (P2-D-44). A phone that restarts has not been tried.                                                           |
| NFR-2.4  | Automated      | The buttons for sets, rest, next and finish use the 56 dp size, and the last three are at the bottom. The screen lock needs a phone.                                         |
| NFR-2.5  | Pass           | Shared: volume, one-rep max, records and "weights in kg and lb".                                                                                                             |
| NFR-2.6  | Pass           | T2-12. DB `07_gym.test.sql` also checks changing and deleting.                                                                                                               |
| NFR-2.7  | **Open**       | Nobody has reviewed the how-to steps, joint tags and templates (P2-D-25).                                                                                                    |
| NFR-2.8  | **Partly**     | The app's own texts go through translation keys, and the lint rule against typed-in text runs in CI. Exercise names and steps are only in English in the database (P2-D-58). |
| NFR-2.9  | Pass           | A missed day is a grey "Missed". App `phase-0-rules.test.tsx`: no screen text uses words like "failed" or "guilty".                                                          |
| NFR-2.10 | **Not proven** | See "The free plan" below.                                                                                                                                                   |

## Open problems

### The free plan (NFR-2.10)

Nothing has been measured with real users. These are estimates for 1,000 users with 4 workouts a week:

- **Backend calls:** a workout is sent as a whole, so it takes 1 or 2 calls instead of about 20 (P2-D-30). With opening the Gym screen and asking for the plan once a day, the gym makes roughly 130,000 calls a month. That fits in the free 500,000 by itself, but the food diary alone may already need more (NFR-1.9).
- **Database size:** about 4 million sets a year don't fit in the free 500 MB together with the food entries (P2-D-19).

The numbers must be checked before launch and each month after it.

### Before launch

- Someone who knows training must read `supabase/exercise-list/exercises.txt` and `templates.txt` (NFR-2.7).

## Still to do on a phone

This needs a new build, because notifications were added after the last one.

1. Do T2-1, T2-2, T2-5 to T2-11 and T2-13 to T2-15 as written in section 7. For T2-6, use a stopwatch.
2. T2-3, T2-4 and T2-12 check the rules and the backend, and are covered by the tests on the real stack and the database.
3. Rest timer (FR-2.17): confirm a set, turn the screen off, and check that the notification comes on time. On Android 14 or newer, try it with and without "Alarms & reminders" allowed in the phone's settings.
4. NFR-2.3: restart the phone during a workout. Every confirmed set must still be there.
5. NFR-2.4: the screen must stay on during a workout, and the buttons must be easy to reach with one thumb.
6. Set the phone's text to the largest size and look at the workout screen, then try it with TalkBack.

The gym screens were looked at in a browser at 360 dp wide with made-up data (29 and 30 December 2026). Android uses other fonts and has a keyboard, so this doesn't replace the phone.
