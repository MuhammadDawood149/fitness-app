# EasyFit Phase 5 – acceptance report

Checked on 30 December 2026 against [phase-5.md](phase-5.md) and the Phase 5 part of [later-phases-decisions.md](later-phases-decisions.md).

**Result: the part of Phase 5 without AI is built but not accepted yet.**

- 13 of the 17 functional requirements are built and covered by automated tests that run in CI. The other four (FR-5.11 to FR-5.14) need the AI coach of Phase 4 (P5-D-5). So does one of the 5 proposal types of FR-5.4, "change sets or reps".
- None of it has been tried on a phone, or with weeks of real data. The list is at the end.

**How to read this:**

- **App** means `apps/mobile/src/__tests__/suggestions.test.tsx`. It runs the real screens, with the backend replaced by a stand-in.
- **Engine** means `supabase/functions/api/src/suggestions/engine.test.ts`, with fixed example data.
- **API** means `supabase/functions/api/src/routes/suggestions.test.ts`. It runs the real routes against an in-memory store.
- **API (real stack)** means `supabase/functions/api/integration/api.itest.ts`. It runs the real routes against a local Supabase stack in CI.
- **DB** means `supabase/tests/database/11_suggestions.test.sql`, against the real migrations.
- **Automated** means the tests pass, but the step on a phone is still open.

## Acceptance tests (section 8)

| Test  | What it proves                                         | Result        | Evidence                                                   |
| ----- | ------------------------------------------------------ | ------------- | ---------------------------------------------------------- |
| T5-1  | The chana example is found, as a possible link         | Automated     | Engine, API and App: "T5-1".                               |
| T5-2  | Roti on 26 of 28 days can't be compared                | Automated     | Engine: "T5-2". App: "T5-1, T5-2, T5-5".                   |
| T5-3  | A food on only 3 days is no pattern                    | Automated     | Engine: "T5-3".                                            |
| T5-4  | Knee pain after squats proposes another leg exercise   | Automated     | Engine and API: "T5-4".                                    |
| T5-5  | Strong pain gives advice, not a proposal               | Automated     | Engine and API: "T5-5". App: "T5-1, T5-2, T5-5".           |
| T5-6  | Approve a swap, then undo it                           | Automated     | API and DB: "T5-6". App: "FR-5.5, T5-6" and "FR-5.10".     |
| T5-7  | A calorie change that is no longer safe is withdrawn   | Automated     | API: "T5-7, NFR-5.2". DB and App: "T5-7".                  |
| T5-8  | A proposal card in the chat                            | **Not built** | Needs Phase 4. P5-D-5.                                     |
| T5-9  | A made-up exercise from the model is rejected          | **Not built** | Needs Phase 4. P5-D-5.                                     |
| T5-10 | A failure halfway changes nothing                      | Automated     | DB: "T5-10".                                               |
| T5-11 | 1 new proposal a day, never more than 3 open           | Automated     | API: "T5-11" and "does not add a fourth".                  |
| T5-12 | Off means no run and no proposals                      | Automated     | API: "T5-12, FR-5.17". DB: "T5-12". App: "T5-12, FR-5.17". |
| T5-13 | A flat trend lowers by 100 kcal, but not at 60% logged | Automated     | Engine and API: "T5-13".                                   |
| T5-14 | A bad AI plan falls back to the rule-based one         | **Not built** | Needs Phase 4. P5-D-5.                                     |
| T5-15 | User B can't reach user A's proposals and patterns     | Automated     | DB and API (real stack): "T5-15".                          |

## Functional requirements (section 2)

"Pass" means the automated tests pass.

| ID      | Result        | Evidence                                                                                             |
| ------- | ------------- | ---------------------------------------------------------------------------------------------------- |
| FR-5.1  | Pass          | DB: "FR-5.1". The app asks when Home opens; the rest of Home doesn't wait for it.                    |
| FR-5.2  | Pass          | T5-1. Possible links are a part of the Suggestions screen, not a screen of their own (P5-D-14).      |
| FR-5.3  | Pass          | API and DB: "FR-5.3". App: "Not related" in "T5-1, T5-2, T5-5".                                      |
| FR-5.4  | Pass (4 of 5) | T5-4, T5-13. API: "starts a lighter week of 7 days, and a 7-day try". "Change sets or reps": P5-D-5. |
| FR-5.5  | Pass          | App: "FR-5.5, T5-6" and "only hides it".                                                             |
| FR-5.6  | Pass          | API: "NFR-5.1". App: "FR-5.5, T5-6".                                                                 |
| FR-5.7  | Pass          | T5-7. API and DB: "FR-5.7".                                                                          |
| FR-5.8  | Pass          | API and DB: "FR-5.8".                                                                                |
| FR-5.9  | Pass          | T5-11.                                                                                               |
| FR-5.10 | Pass          | T5-6. API: "refuses to undo what was changed again, or after 30 days". App: "FR-5.10".               |
| FR-5.11 | **Not built** | Needs Phase 4. P5-D-5.                                                                               |
| FR-5.12 | **Not built** | Needs Phase 4. P5-D-5.                                                                               |
| FR-5.13 | **Not built** | Needs Phase 4. P5-D-5.                                                                               |
| FR-5.14 | **Not built** | Needs Phase 4. P5-D-5.                                                                               |
| FR-5.15 | Pass          | Engine, API and App: "FR-5.15".                                                                      |
| FR-5.16 | Pass          | Engine: "FR-5.16". The advice is shown on the Suggestions screen, because there is no coach yet.     |
| FR-5.17 | Pass          | T5-12.                                                                                               |

## Non-functional requirements (section 6)

| ID       | Result           | Evidence                                                                              |
| -------- | ---------------- | ------------------------------------------------------------------------------------- |
| NFR-5.1  | Pass             | API: "NFR-5.1: changes nothing by itself".                                            |
| NFR-5.2  | Pass             | T5-7. API: "NFR-5.2: undo does not bring back a target that is no longer safe".       |
| NFR-5.3  | Pass             | T5-1, T5-2 and T5-3.                                                                  |
| NFR-5.4  | Pass             | The texts were read for this. App: the counts are in the texts of "T5-1, T5-2, T5-5". |
| NFR-5.5  | Pass             | T5-10.                                                                                |
| NFR-5.6  | Pass             | DB: "NFR-5.6", for the plan and for the target.                                       |
| NFR-5.7  | Pass             | T5-11. Home shows one card at a time.                                                 |
| NFR-5.8  | **Not measured** | The run doesn't block the app. Its time with 28 days of real data is not known.       |
| NFR-5.9  | Pass             | The engine is plain code and calls no other service.                                  |
| NFR-5.10 | Pass             | T5-15. DB `01_privileges.test.sql` checks RLS and grants on all 5 tables.             |

## Still to do on a phone

1. Log food and check in for at least 2 weeks. Then see if the suggestions make sense.
2. When a card appears on Home: tap "Later", and look for it again after 3 days.
3. Approve a card, look at what changed (the plan, the target or the note at the food), then undo it in Body, Suggestions.
4. Turn one kind off in Suggestion settings, close the app and open it again. It must still be off.
5. Turn on airplane mode and open the app. Home must open as before, without a card.
6. Set the phone's text to the largest size and look at a card, then try it with TalkBack.
