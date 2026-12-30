# EasyFit Phase 3 – acceptance report

Checked on 30 December 2026 against [phase-3.md](phase-3.md) and the Phase 3 part of [later-phases-decisions.md](later-phases-decisions.md).

**Result: Phase 3 is built but not accepted yet.**

- 17 of the 18 functional requirements are built and covered by automated tests that run in CI. The one that is not built is progress photos (FR-3.7, Could).
- The SRS says all 14 tests must also pass on a real Android phone (section 7). None has been done on a phone yet. The list is at the end.

**How to read this:**

- **App** means `apps/mobile/src/__tests__/progress.test.tsx`. It runs the real screens, with the backend replaced by a stand-in.
- **API** means `supabase/functions/api/src/routes/progress.test.ts`. It runs the real routes against an in-memory store.
- **API (real stack)** means `supabase/functions/api/integration/api.itest.ts`. It runs the real routes against a local Supabase stack in CI.
- **DB** means `supabase/tests/database/10_progress.test.sql`, against the real migrations.
- **Shared** means `packages/shared/src/progress.test.ts`, with fixed example data.
- **Automated** means the tests pass, but the step on a phone is still open.

## Acceptance tests (section 7)

| Test  | What it proves                                        | Result                | Evidence                                                                          |
| ----- | ----------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------- |
| T3-1  | The trend is 80.0, 80.1, 80.1, 80.0                   | Automated             | Shared.                                                                           |
| T3-2  | No weekly change after 4 days                         | Automated             | Shared. App: "T3-2".                                                              |
| T3-3  | 1,800 kcal on average, 5 of 7 days logged             | Automated             | Shared. API: "T3-3, T3-13". App: "T3-3, T3-13, T3-14".                            |
| T3-4  | A streak survives one missed day a week, not two      | Automated             | Shared. App: "FR-3.16".                                                           |
| T3-5  | A usual check-in takes at most 5 taps                 | Automated (taps only) | App: "T3-5" uses exactly 5 taps from Home. The 15 seconds have not been measured. |
| T3-6  | Strong or repeated pain suggests a professional       | Automated             | Shared. API: "T3-6". App: "T3-6", without internet.                               |
| T3-7  | 7 days ago can be changed, 8 days ago is refused      | Automated             | API: "T3-7". App: "FR-3.12" and "P3-D-3".                                         |
| T3-8  | A check-in without internet is sent once              | Automated             | App: "T3-8". DB and API (real stack): saving twice gives one check-in.            |
| T3-9  | User B can't reach user A's check-ins                 | Automated             | DB, API and API (real stack): "T3-9".                                             |
| T3-10 | Photos are never uploaded                             | **Not built**         | P3-D-15.                                                                          |
| T3-11 | Home shows only the direction of the weight           | Automated             | App and API: "T3-11".                                                             |
| T3-12 | 32 inches are saved as 81.3 cm and shown as 32.0 in   | Automated             | Shared. App: "T3-12".                                                             |
| T3-13 | 2 of 3 workouts                                       | Automated             | API: "T3-3, T3-13". App: "T3-3, T3-13, T3-14".                                    |
| T3-14 | With a tie, the newest symptom is the most common one | Automated             | Shared.                                                                           |

## Functional requirements (section 2)

"Pass" means the automated tests pass.

| ID      | Result        | Evidence                                                                                 |
| ------- | ------------- | ---------------------------------------------------------------------------------------- |
| FR-3.1  | Pass          | App: "2 taps from Home save the weight", also from the Body tab.                         |
| FR-3.2  | Pass          | App: "the chart says in words what it shows". The picture was looked at in a browser.    |
| FR-3.3  | Pass          | App: "0.3 kg less this week" and "6.3 kg to go".                                         |
| FR-3.4  | Pass          | T3-11. App: "changes what Home shows".                                                   |
| FR-3.5  | Pass          | T3-12. API: "one row per day, newest first".                                             |
| FR-3.6  | Pass          | App: "shows the change, and a chart after a tap".                                        |
| FR-3.7  | **Not built** | Could. P3-D-15.                                                                          |
| FR-3.8  | Pass          | T3-5.                                                                                    |
| FR-3.9  | Pass          | App: "records digestion, pain and a note". DB: only the fixed symptoms.                  |
| FR-3.10 | Pass          | The same App test. DB: the pain is linked to the workout.                                |
| FR-3.11 | Pass          | The same App test.                                                                       |
| FR-3.12 | Pass          | T3-7.                                                                                    |
| FR-3.13 | Pass          | App: "T3-5" and "'Not today' hides the card until tomorrow".                             |
| FR-3.14 | Pass          | T3-6.                                                                                    |
| FR-3.15 | Pass          | App: "adds a glass at once, and changes the goal". API: "a new day starts at 0 glasses". |
| FR-3.16 | Pass          | T3-4.                                                                                    |
| FR-3.17 | Pass          | T3-3, T3-13 and T3-14. The row on Home on Mondays has no automated test.                 |
| FR-3.18 | Pass          | App: "shows last week, and an earlier one after a tap". API: "lists the past weeks".     |

## Non-functional requirements (section 5)

| ID       | Result           | Evidence                                                                                                  |
| -------- | ---------------- | --------------------------------------------------------------------------------------------------------- |
| NFR-3.1  | Automated        | T3-5: 5 taps. Not timed on a phone.                                                                       |
| NFR-3.2  | **Not measured** | All dots are drawn as one shape. The time on a phone is not known.                                        |
| NFR-3.3  | Automated        | T3-8. The other three use the same code (P3-D-13).                                                        |
| NFR-3.4  | Not needed yet   | There are no photos.                                                                                      |
| NFR-3.5  | Pass             | Shared.                                                                                                   |
| NFR-3.6  | Pass             | T3-9. DB `01_privileges.test.sql` checks RLS and grants on all 5 tables.                                  |
| NFR-3.7  | Pass             | The texts were read for this. App: "shows streaks without unkind words".                                  |
| NFR-3.8  | Pass             | The app records and, with the rule of FR-3.14, suggests a doctor or physiotherapist. It names no illness. |
| NFR-3.9  | Automated        | Every rating has a word, and the charts have a text. Not tried with TalkBack.                             |
| NFR-3.10 | **Not measured** | The tables are small and there is no file storage. Nothing was tested with 1,000 users.                   |

## Still to do on a phone

1. T3-5: do a usual check-in from Home and time it. It must take less than 15 seconds.
2. T3-8: turn on airplane mode, save a check-in, a weight, measurements and a glass of water. Close the app, turn the internet on and open it. Everything must be there once.
3. T3-1 to T3-4, T3-6, T3-7, T3-9 and T3-11 to T3-14: go through the steps in the SRS.
4. NFR-3.2: open the Body tab and choose "1 year". The chart must be there within a second.
5. Slide the ruler on "Weigh in" with a thumb, also while the page could scroll.
6. Set the phone's text to the largest size and look at the check-in, then try it with TalkBack.
