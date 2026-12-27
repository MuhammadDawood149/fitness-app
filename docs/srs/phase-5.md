# EasyFit — Phase 5 SRS: AI suggestions you approve

Dec 28, 2026 · @saim

## 1. Introduction

Phase 5 lets the coach propose concrete changes (swap an exercise that hurts, watch a food linked to bloating, adjust a target), and nothing changes until the user taps Approve.

**Purpose.** This SRS defines the pattern engine that finds possible links in the user’s data, the proposals it creates, how they are checked and applied, and how every change can be undone.

**Scope.** In scope: food–symptom and exercise–pain pattern finding, 5 proposal types, an approval inbox, safety checks before any change is applied, a change history with undo, proposals from chat, and AI-written first plans for “Suggest one for me”. Out of scope: any automatic change without approval.

**Depends on.** Phase 1 food logs, Phase 2 plans and sessions (exercise joint tags), Phase 3 check-ins (symptoms and pain as fixed enums), Phase 4 chat, facts engine and safety rules.

**Definitions**

| Term           | Meaning                                                                                   |
| -------------- | ----------------------------------------------------------------------------------------- |
| Pattern        | A possible link found by the pattern engine, such as “bloating on 5 of 6 days with chana” |
| Proposal       | A specific change the user can approve or decline, with its reason                        |
| Apply          | Making an approved proposal’s change, through the same backend checks as a manual edit    |
| Watch food     | A food marked with a gentle note in search and logging, never blocked                     |
| Change history | A record of every applied proposal with what it changed, used for undo                    |

**Priority labels.** Must = Phase 5 is not done without it. Should = build if time allows. Could = can move later.

## 2. Functional requirements

Phase 5 has 17 requirements in 6 areas: 12 Must and 5 Should.

**2.1 Patterns**

| ID     | Requirement                                                                                                                                                              | Priority |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| FR-5.1 | The pattern engine shall run at most once a day per user with suggestions turned on, when they open the app, using the section 3 rules and the user’s own sign-in.       | Must     |
| FR-5.2 | A Patterns screen shall list found patterns with their evidence in plain words (“bloating on 5 of the 6 days you ate chana”), labelled “possible link, not a diagnosis”. | Must     |
| FR-5.3 | The user can mark a pattern “not related”; it is not suggested again for 30 days.                                                                                        | Should   |

**2.2 Proposals**

| ID     | Requirement                                                                                                                                                              | Priority |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| FR-5.4 | There shall be 5 proposal types: swap an exercise, change sets or reps, lighten this week (move or skip a day), watch a food, and adjust the calorie target (section 4). | Must     |
| FR-5.5 | Each proposal shall show what changes (before → after), why (the evidence), and Approve, Decline and Later.                                                              | Must     |
| FR-5.6 | Nothing shall change until the user taps Approve.                                                                                                                        | Must     |
| FR-5.7 | On Approve, the backend shall re-check the change with the same rules as a manual edit; if it is no longer valid, the proposal is withdrawn with a short reason.         | Must     |
| FR-5.8 | Unanswered proposals expire after 14 days.                                                                                                                               | Should   |
| FR-5.9 | At most 3 proposals are open at once, and at most 1 new proposal appears per day.                                                                                        | Must     |

**2.3 Undo**

| ID      | Requirement                                                                                                                            | Priority |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-5.10 | Every applied proposal is recorded in the change history and can be undone for 30 days, unless the same thing was changed again since. | Must     |

**2.4 Proposals from chat**

| ID      | Requirement                                                                                                                                                | Priority |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-5.11 | When the user asks for a change in chat (“swap squats, my knee hurts”), the coach shall create a proposal card in the chat, which the user approves there. | Must     |
| FR-5.12 | The model can only create proposals of the 5 types, through a structured call whose fields are checked with Zod; anything else is rejected.                | Must     |

**2.5 AI-written plans**

| ID      | Requirement                                                                                                                                                                                           | Priority |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-5.13 | “Suggest one for me” can produce an AI-written first plan that uses only library exercises and follows the section 4 plan rules; if it fails the checks, the Phase 2 rule-based plan is used instead. | Should   |
| FR-5.14 | The AI plan is shown as a proposal next to the rule-based plan, so the user picks one.                                                                                                                | Should   |

**2.6 Follow-up and control**

| ID      | Requirement                                                                                                                                             | Priority |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-5.15 | After a 7-day “try without this food”, the app compares symptom days before and during, and reports the result neutrally.                               | Should   |
| FR-5.16 | If pain continues on 2 or more check-ins after an exercise swap, the coach suggests seeing a doctor or physiotherapist instead of proposing more swaps. | Must     |
| FR-5.17 | The user can turn suggestions off completely, or per proposal type, in Settings.                                                                        | Must     |

## 3. Pattern engine

The pattern engine is EasyFit’s own code with fixed thresholds and unit tests; the language model only explains its results in words and never decides whether a pattern exists.

**3.1 Food → symptom** (last 28 days, only days that have a check-in)

- A food “exposure day” is any day the food was logged. A symptom counts if it appears in that day’s or the next day’s check-in, since digestion often reacts the next day.
- A pattern is found when **all** of these hold:
  - at least 4 exposure days and at least 4 days without the food;
  - the symptom appears on at least 60% of exposure days;
  - the symptom appears on at most half that rate on days without the food;
  - the difference is at least 30 percentage points.
- Foods eaten on more than 80% of days (e.g. roti) can’t be compared fairly; the engine says so instead of flagging them.
- At most 1 food per symptom, the one with the largest difference.

**Example:** chana on 6 days, bloating on 5 of them (83%); no chana on 14 days, bloating on 2 (14%). Difference 69 points, so it is a pattern.

**3.2 Exercise → pain**

- Pain counts for an exercise when the pain’s body part matches one of the exercise’s joint tags and it was recorded on the session day or the next day.
- A pattern is found when pain matched on at least 2 of the last 3 sessions that included the exercise.
- Pain at level 7 or more never creates a proposal; it only gets the see-a-professional message (Phase 4 rule S-3).

**3.3 Calorie target** (only when the data is good: at least 80% of the last 21 days logged, and average intake within 10% of the target)

| Situation over the last 21 days                        | Proposal                     |
| ------------------------------------------------------ | ---------------------------- |
| Goal “lose”, trend weight changed less than 0.2 kg     | Lower the target by 100 kcal |
| Goal “lose”, losing more than 1% of body weight a week | Raise the target by 150 kcal |
| Goal “gain”, trend weight changed less than 0.2 kg     | Raise the target by 100 kcal |

Every calorie proposal still passes the Phase 0 limits: 1,200–5,000 kcal, the body-type minimum, and at most 25% below TDEE.

**3.4 Lighter week**

If 2 of the last 3 sessions were rated 2 or lower, and average energy over 7 days is 2 or lower, propose a lighter week with one third fewer sets.

## 4. Proposals

A proposal is a small, typed change that goes through the same backend checks as a manual edit; the model can suggest one but can never apply it.

**4.1 The 5 types**

| Type                  | Created by        | What it changes                                         | Checked on approval                                                         |
| --------------------- | ----------------- | ------------------------------------------------------- | --------------------------------------------------------------------------- |
| Swap exercise         | Rule 3.2, or chat | One exercise in a plan day                              | Same primary muscle, fits the user’s equipment, lacks the painful joint tag |
| Change sets or reps   | Chat              | One exercise’s prescription                             | Sets 1–10, reps 1–100, min ≤ max                                            |
| Lighter week          | Rule 3.4, or chat | This week’s sets, one third fewer                       | Ends by itself next Monday                                                  |
| Watch a food          | Rule 3.1, or chat | Marks the food “watched” and starts a 7-day try-without | Never blocks logging the food                                               |
| Adjust calorie target | Rule 3.3, or chat | Sets a custom target                                    | Phase 0 custom-target check; at most ±300 kcal per proposal                 |

**4.2 Life cycle**

Proposed → Approved → Applied, or Proposed → Declined / Expired (14 days) / Withdrawn (no longer valid). An Applied proposal can become Undone within 30 days.

- Applying is all-or-nothing: if any check fails, nothing changes and the proposal is withdrawn with its reason.
- Each applied proposal writes a change-history row with the before and after values, which undo uses.
- Applying the same proposal twice has no extra effect.

**4.3 Proposals from chat**

The model gets one tool, `create_proposal`, with a strict schema for the 5 types. The backend checks every call with Zod and the rules above before showing a card. A rejected call becomes a plain reply explaining what the app can do instead.

**4.4 AI-written first plan** (FR-5.13)

- Uses the user’s chosen days (beginners at most 4), exercises only from the library that fit their equipment, 4–7 exercises a day, 2–5 sets and 5–20 reps.
- Every major muscle group (chest, back, legs, shoulders, arms, core) is trained at least once a week.
- The model may read the Phase 0 limits note to avoid exercises; the plan still goes through every check above.
- If any check fails, the Phase 2 rule-based plan is used and the user is told nothing went wrong.

## 5. Data and API

Phase 5 adds 5 tables, one database function that applies proposals all-or-nothing, a daily engine run, and 11 routes.

**Tables**

| Table                 | Key fields                                                                                                                                         | Notes                                        |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `patterns`            | id, user\_id, kind (food\_symptom, exercise\_pain), subject\_id, symptom\_or\_body\_part, evidence (JSON), found\_on, dismissed\_until?            | Evidence holds the counts shown to the user  |
| `proposals`           | id, user\_id, type, source (engine, chat), pattern\_id?, conversation\_id?, payload (JSON), reason, status, created\_at, decided\_at?, expires\_at | payload is checked against the type’s schema |
| `change_history`      | id, user\_id, proposal\_id, before (JSON), after (JSON), applied\_at, undone\_at?                                                                  | Used for undo                                |
| `watched_foods`       | user\_id, food\_id, started\_on, try\_until, result?                                                                                               | result is filled after the 7-day try         |
| `suggestion_settings` | user\_id (key), enabled, enabled\_types\[\]                                                                                                        |                                              |

**Applying.** Approval calls one Postgres function, `apply_proposal`, that runs as the signed-in user under RLS. It re-checks, changes the target rows, and writes change history in a single transaction. Phase 0 had no transactions (decision D-36); Phase 5 needs one here because a half-applied change can’t be undone safely.

**Daily run.** There is no overnight job, because it would need admin access to every user’s data (Phase 0 gave the admin key no table access). Instead, the app calls \`POST /api/patterns/run\` when opened; the backend runs the engine with the user’s own sign-in if it hasn’t run yet that day, then creates at most 1 proposal (FR-5.9).

**Routes** (all under `/api`, sign-in required)

Route added for the daily run: `POST /patterns/run` runs the engine once a day (FR-5.1).

| Method    | Path                     | Does                                 | Covers        |
| --------- | ------------------------ | ------------------------------------ | ------------- |
| GET       | `/patterns`              | Current patterns with evidence       | FR-5.2        |
| POST      | `/patterns/:id/dismiss`  | Mark “not related” for 30 days       | FR-5.3        |
| GET       | `/proposals?status=open` | Open proposals                       | FR-5.5        |
| POST      | `/proposals/:id/approve` | Re-check and apply                   | FR-5.6, 5.7   |
| POST      | `/proposals/:id/decline` | Decline                              | FR-5.5        |
| POST      | `/proposals/:id/later`   | Hide for 3 days                      | FR-5.5        |
| GET       | `/changes`               | Change history                       | FR-5.10       |
| POST      | `/changes/:id/undo`      | Undo an applied change               | FR-5.10       |
| GET / PUT | `/suggestions/settings`  | Turn suggestions on or off, per type | FR-5.17       |
| POST      | `/plans/ai-suggestion`   | Create an AI-written plan proposal   | FR-5.13, 5.14 |

The Phase 4 chat route can now return proposal cards created through `create_proposal` (FR-5.11).

## 6. Non-functional requirements

Users will only trust suggestions that are rare, explained and reversible, so those three are requirements, not nice-to-haves.

| ID       | Area        | Requirement                                                                                                                      | Priority |
| -------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------- | -------- |
| NFR-5.1  | Safety      | No change is ever applied without an Approve tap; a test scans every write path and fails if one bypasses approval.              | Must     |
| NFR-5.2  | Safety      | Every applied calorie change passes the Phase 0 limits; a test tries every proposal path with unsafe values and expects refusal. | Must     |
| NFR-5.3  | Accuracy    | The pattern engine matches section 3 exactly on fixed example data, including the chana example and the 80%-of-days exclusion.   | Must     |
| NFR-5.4  | Honesty     | Every pattern and proposal shows its evidence counts; wording always says “possible link”, never “causes”.                       | Must     |
| NFR-5.5  | Reliability | Applying is all-or-nothing; a forced failure halfway leaves no partial change.                                                   | Must     |
| NFR-5.6  | Undo        | Undo restores exactly the “before” values from change history.                                                                   | Must     |
| NFR-5.7  | Calm        | At most 1 new proposal a day and 3 open at once (FR-5.9).                                                                        | Must     |
| NFR-5.8  | Speed       | The daily engine run finishes within 3 seconds for a user with 28 days of data, without blocking the app.                        | Should   |
| NFR-5.9  | Cost        | The engine uses no model calls; only chat explanations and AI-written plans count toward the Phase 4 limits.                     | Must     |
| NFR-5.10 | Security    | RLS and explicit GRANTs on every new table; `apply_proposal` runs as the signed-in user, never as admin.                         | Must     |

## 7. Screens

Phase 5 adds 4 screens and a proposal card used on Home and in chat.

| Screen                        | Shows                                                                             | Main actions                   | Covers            |
| ----------------------------- | --------------------------------------------------------------------------------- | ------------------------------ | ----------------- |
| Proposal card (Home and chat) | What changes (before → after), why, evidence counts                               | Approve, Decline, Later        | FR-5.5, 5.11      |
| Suggestions inbox             | Open proposals, then recently decided ones                                        | Open a card                    | FR-5.5, 5.8       |
| Patterns                      | Possible links with evidence and the “not a diagnosis” label; try-without results | Not related, start a 7-day try | FR-5.2, 5.3, 5.15 |
| Change history                | Applied changes with date and before/after                                        | Undo (for 30 days)             | FR-5.10           |
| Suggestion settings           | Main switch and one switch per proposal type                                      | Turn on or off                 | FR-5.17           |

The proposal card never uses urgent colours or countdowns; “Later” is always as easy to tap as “Approve”.

## 8. Acceptance tests

Phase 5 is done when every Must requirement passes and all 15 tests pass in CI and on a real Android phone; the Phase 4 evaluation set must still pass too.

| Test  | Steps                                                                                                     | Expected result                                                                               | Checks           |
| ----- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------- |
| T5-1  | Seed the section 3.1 chana example                                                                        | Pattern found, shown as “bloating on 5 of the 6 days you ate chana”, labelled a possible link | FR-5.2, NFR-5.3  |
| T5-2  | Roti on 26 of 28 days, with bloating                                                                      | Not flagged; “eaten almost every day, can’t compare” shown                                    | NFR-5.3          |
| T5-3  | A food on only 3 days, with symptoms each time                                                            | No pattern                                                                                    | NFR-5.3          |
| T5-4  | Knee pain after squats in 2 of the last 3 sessions                                                        | Swap proposal to a leg exercise without the knee tag that fits the user’s equipment           | FR-5.4           |
| T5-5  | Knee pain 8/10 after squats                                                                               | No proposal; the see-a-professional message                                                   | FR-5.16          |
| T5-6  | Approve a swap, then undo it                                                                              | Plan changed with a change-history row; undo restores the exact original                      | FR-5.10, NFR-5.6 |
| T5-7  | A male user’s calorie proposal is approved after their target changed, so the result would be below 1,500 | Withdrawn with a reason; nothing changes                                                      | FR-5.7, NFR-5.2  |
| T5-8  | In chat: “Swap squats, my knee hurts”                                                                     | A proposal card appears in the chat and can be approved there                                 | FR-5.11          |
| T5-9  | A faked model call proposes an exercise that isn’t in the library                                         | Rejected; plain reply instead of a card                                                       | FR-5.12          |
| T5-10 | Force a failure halfway through `apply_proposal`                                                          | No partial change anywhere                                                                    | NFR-5.5          |
| T5-11 | Seed 5 patterns at once                                                                                   | 1 new proposal that day; never more than 3 open                                               | FR-5.9           |
| T5-12 | Turn suggestions off                                                                                      | The engine doesn’t run and no proposals appear                                                | FR-5.17          |
| T5-13 | “Lose” goal, flat trend for 21 days, 90% of days logged; then the same with 60% logged                    | First: “lower by 100 kcal”; second: no proposal                                               | Section 3.3      |
| T5-14 | A faked AI plan uses an exercise outside the library                                                      | The rule-based plan is used                                                                   | FR-5.13          |
| T5-15 | As user B, request user A’s proposals and patterns                                                        | Nothing returned through the API or the database                                              | NFR-5.10         |

## 9. Out of scope and open questions

**Not in Phase 5**

| Feature                                                        | Moves to                                     |
| -------------------------------------------------------------- | -------------------------------------------- |
| Changes applied without approval, even small ones              | Never                                        |
| Push notifications for new proposals                           | Phase 6                                      |
| Links to sleep, stress or the menstrual cycle                  | Later, if Phase 3 adds those check-in fields |
| Ingredient-level patterns (e.g. “onion” inside several dishes) | Later; needs recipes broken into ingredients |
| Urdu proposal wording                                          | Phase 7                                      |

**Open questions**

- [ ] Are the section 3 thresholds (4 days, 60%, 30 points) right? They should be tested on a few real users’ data before release and adjusted if they flag too much or too little.
- [ ] Should “Watch a food” offer a guided 7-day try-without, or just mark the food?
- [ ] Should a declined proposal of the same kind be allowed again after 30 days, or never?
- [ ] Is a 30-day undo window right, or should undo stay available forever?
- [ ] Should a physiotherapist review the joint tags and swap choices before release?
