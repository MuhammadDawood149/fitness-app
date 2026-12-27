# EasyFit — Phase 2 SRS: Gym

Dec 28, 2026 · @saim

## 1. Introduction

Phase 2 gives every user who trains a weekly workout plan, either picked from a template or suggested from their Phase 0 answers, and lets them log every set in under 5 seconds.

**Purpose.** This SRS defines the gym section so it can be built and tested milestone by milestone, the same way as Phase 0.

**Scope.** In scope: an exercise library, workout templates, the rule-based “Suggest one for me” plan, a weekly schedule, logging workouts set by set, a rest timer, editing a plan, simple progression hints and personal records. AI-written plans are Phase 5.

**Depends on.** Phase 0: `gym_preferences` (trains, days per week, experience, equipment, plan\_choice, limits note), units, the phone-date rule and the encrypted on-phone cache. Phase 1: the Home day view, which gains a “Today’s workout” card.

**Definitions**

| Term                 | Meaning                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------ |
| Exercise             | One movement in the library, such as “Barbell bench press”, with its muscles and equipment |
| Template             | A ready-made weekly plan, such as Push/Pull/Legs, made by the app team                     |
| Plan                 | The user’s own copy of a template, which they can change                                   |
| Workout day          | One day of a plan, such as “Push”, with its exercises in order                             |
| Prescription         | Sets and a rep range for one exercise, such as 3 × 8–12                                    |
| Session              | One logged workout: when it started and finished, and its sets                             |
| Set                  | One logged set: weight and reps (or seconds for timed holds)                               |
| Personal record (PR) | The user’s best estimated one-rep max, heaviest weight or most reps for an exercise        |

**Priority labels.** Must = Phase 2 is not done without it. Should = build if time allows. Could = can move later.

## 2. Functional requirements

Phase 2 has 26 requirements in 6 areas: 19 Must, 6 Should and 1 Could.

**2.1 Exercise library**

| ID     | Requirement                                                                                                                                                                                                                                                                                                              | Priority |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| FR-2.1 | The system shall ship with at least 80 exercises. Each has a name, primary and secondary muscles, the equipment levels it fits (full gym, home dumbbells, bodyweight), a type (weight × reps, bodyweight reps, or timed), 3–5 short how-to steps, and joint tags (knee, lower back, shoulder, elbow, wrist) for Phase 5. | Must     |
| FR-2.2 | The user shall search the library by name and filter it by muscle and equipment.                                                                                                                                                                                                                                         | Must     |
| FR-2.3 | The user shall create custom exercises (name, muscle, equipment, type), visible only to them.                                                                                                                                                                                                                            | Should   |

**2.2 Templates and plans**

| ID     | Requirement                                                                                                                                                                                           | Priority |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-2.4 | The system shall ship with templates covering 2 to 6 days a week for all three equipment levels (list in section 3). Each has beginner and intermediate-plus versions.                                | Must     |
| FR-2.5 | If the user chose “I’ll pick a template” in Phase 0, they shall browse templates filtered to their equipment and days, see every day’s exercises, and pick one.                                       | Must     |
| FR-2.6 | If they chose “Suggest one for me”, the app shall pick a template using the rules in section 3 and show why (“3 days, beginner, full gym → Full body A/B”). The user can accept it or browse others.  | Must     |
| FR-2.7 | Picking a template shall create the user’s own plan as a copy; later changes to the template never change it.                                                                                         | Must     |
| FR-2.8 | The user shall edit their plan: rename and reorder days, add, remove or swap exercises, and change sets and rep ranges. Swap suggestions show exercises for the same muscle that fit their equipment. | Must     |
| FR-2.9 | Only one plan is active at a time; earlier plans are archived with their history kept.                                                                                                                | Should   |

**2.3 Weekly schedule**

| ID      | Requirement                                                                                                 | Priority |
| ------- | ----------------------------------------------------------------------------------------------------------- | -------- |
| FR-2.10 | The user shall assign plan days to weekdays. The app proposes a spread first (e.g. 3 days → Mon, Wed, Fri). | Must     |
| FR-2.11 | Home shall show a “Today’s workout” card, or “Rest day”, with one tap to start.                             | Must     |
| FR-2.12 | The user shall start any workout day on any date, e.g. to make up a missed day.                             | Must     |

**2.4 Logging a workout**

| ID      | Requirement                                                                                                                                | Priority |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| FR-2.13 | Starting a session shall show each exercise with its prescription and the numbers from the last time it was done.                          | Must     |
| FR-2.14 | Each set shall be logged as weight and reps, in kg or lb per the user’s units, pre-filled from last time, and confirmed with one tap.      | Must     |
| FR-2.15 | Bodyweight exercises log reps with optional added weight; timed exercises log seconds.                                                     | Must     |
| FR-2.16 | During a session the user shall add, skip or remove sets and exercises, and swap an exercise.                                              | Must     |
| FR-2.17 | A rest timer shall start after each set (default 90 s, adjustable per exercise) and alert the user when it ends, even with the screen off. | Should   |
| FR-2.18 | Finishing shall show a summary: duration, sets, total volume and any new records.                                                          | Must     |
| FR-2.19 | Each set is saved as soon as it is confirmed; closing the app mid-workout and reopening it resumes the session.                            | Must     |
| FR-2.20 | The user shall edit or delete past sessions.                                                                                               | Must     |
| FR-2.21 | The user may add a note and a “how did it feel” rating (1–5) to a session.                                                                 | Should   |

**2.5 Progression and records**

| ID      | Requirement                                                                                                                  | Priority |
| ------- | ---------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-2.22 | The next session shall show a progression hint following the rule in section 3.                                              | Must     |
| FR-2.23 | The app shall detect personal records (estimated one-rep max, heaviest weight, most reps at a weight) and mark them quietly. | Should   |
| FR-2.24 | Each exercise shall have a history screen with past sessions and a chart of estimated one-rep max over time.                 | Should   |

**2.6 Settings**

| ID      | Requirement                                                                                                                      | Priority |
| ------- | -------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-2.25 | A user who answered “Not yet” in Phase 0 shall be able to start training from the gym tab, which asks the Phase 0 gym questions. | Must     |
| FR-2.26 | The injuries/limits note from Phase 0 is shown on the plan screen as a reminder. Phase 2 does not filter exercises by it.        | Could    |

## 3. Rules

Every rule here is fixed code with tests, not AI: the suggested plan comes from a lookup table, and progression hints come from the user’s last two sessions.

**3.1 Templates shipped**

| Template                     | Days a week | Equipment      |
| ---------------------------- | ----------- | -------------- |
| Full body A/B                | 2 or 3      | Full gym       |
| Upper/Lower                  | 4           | Full gym       |
| Upper/Lower + Push/Pull/Legs | 5           | Full gym       |
| Push/Pull/Legs               | 3 or 6      | Full gym       |
| Dumbbell full body           | 2 or 3      | Home dumbbells |
| Dumbbell upper/lower         | 4           | Home dumbbells |
| Bodyweight full body         | 2 or 3      | Bodyweight     |
| Bodyweight upper/lower       | 4           | Bodyweight     |

Beginner versions use 3 sets per exercise; intermediate-plus versions use 3–4. Main lifts use 6–10 reps, smaller exercises 10–15.

**3.2 “Suggest one for me”** (reads `gym_preferences`)

| Days chosen | Full gym                                           | Home dumbbells               | Bodyweight                     |
| ----------- | -------------------------------------------------- | ---------------------------- | ------------------------------ |
| 2–3         | Full body A/B                                      | Dumbbell full body           | Bodyweight full body           |
| 4           | Upper/Lower                                        | Dumbbell upper/lower         | Bodyweight upper/lower         |
| 5           | Upper/Lower + PPL (beginner: Upper/Lower, 4 days)  | Dumbbell upper/lower, 4 days | Bodyweight upper/lower, 4 days |
| 6           | Push/Pull/Legs × 2 (beginner: Upper/Lower, 4 days) | Dumbbell upper/lower, 4 days | Bodyweight upper/lower, 4 days |

When the plan has fewer days than the user chose, the app says why in one line (“Starting with 4 days gives your body time to recover; you can add a day later”).

**3.3 Default weekdays**

| Days | Proposed weekdays       |
| ---- | ----------------------- |
| 2    | Mon, Thu                |
| 3    | Mon, Wed, Fri           |
| 4    | Mon, Tue, Thu, Fri      |
| 5    | Mon, Tue, Wed, Fri, Sat |
| 6    | Mon to Sat              |

**3.4 Progression hint** (per exercise, shown at the next session; never changes the plan by itself)

- Every set reached the top of the rep range at the same weight last time → “Try +2.5 kg” (barbell and machines), the next dumbbell pair, or for bodyweight “try 2 more reps or the harder version”.
- Any set fell below the bottom of the range in each of the last 2 sessions → “Stay at this weight, or drop about 10%”.
- Otherwise → “Same weight, aim for 1 more rep”.
- In lb, steps are 5 lb.

**3.5 Records and calories**

- Estimated one-rep max uses the Epley formula, weight × (1 + reps ÷ 30), and only for sets of 12 reps or fewer.
- Workouts never add calories to the food target: the Phase 0 activity level already counts training, so adding them again would double-count.

## 4. Data and API

Phase 2 adds 9 tables and 17 routes; system exercises and templates are readable by every signed-in user, and everything else is protected by RLS to its owner.

**Tables**

| Table                | Key fields                                                                                                                                          | Notes                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `exercises`          | id, name, owner\_id (null = system), primary\_muscle, secondary\_muscles\[\], equipment\_levels\[\], type, how\_to\[\], joint\_tags\[\], is\_hidden | Custom exercises have an owner\_id              |
| `workout_templates`  | id, name, days\_per\_week, equipment, level, description                                                                                            | System only                                     |
| `template_days`      | id, template\_id, position, name                                                                                                                    |                                                 |
| `template_exercises` | id, template\_day\_id, position, exercise\_id, sets, rep\_min, rep\_max, rest\_seconds                                                              |                                                 |
| `plans`              | id, user\_id, source\_template\_id, name, is\_active, created\_at, archived\_at                                                                     | At most one active plan per user                |
| `plan_days`          | id, plan\_id, position, name, weekday?                                                                                                              | A weekday holds at most one plan day            |
| `plan_exercises`     | id, plan\_day\_id, position, exercise\_id, sets, rep\_min, rep\_max, rest\_seconds                                                                  |                                                 |
| `workout_sessions`   | id, user\_id, plan\_day\_id?, session\_date, started\_at, finished\_at?, note?, feel?                                                               | session\_date uses the phone-date rule          |
| `session_sets`       | id (made on the phone), session\_id, exercise\_id, set\_number, weight\_kg?, reps?, seconds?, completed\_at                                         | Ids from the phone make a retried save harmless |

**Rules the database enforces:** weight 0–500 kg, reps 0–100, seconds 0–3,600, sets 1–10, rep\_min ≤ rep\_max, feel 1–5. Explicit GRANTs to signed-in users only.

**Routes** (all under `/api`, sign-in required)

| Method         | Path                        | Does                                                          | Covers          |
| -------------- | --------------------------- | ------------------------------------------------------------- | --------------- |
| GET            | `/exercises`                | Search and filter the library                                 | FR-2.2          |
| POST           | `/exercises`                | Create a custom exercise                                      | FR-2.3          |
| GET            | `/exercises/:id/history`    | Past sets and one-rep-max trend                               | FR-2.24         |
| GET            | `/templates`                | Templates filtered by days and equipment                      | FR-2.5          |
| GET            | `/templates/:id`            | One template with its days and exercises                      | FR-2.5          |
| GET            | `/plans/suggestion`         | The section 3 pick and its reason                             | FR-2.6          |
| POST           | `/plans`                    | Copy a template into a new active plan                        | FR-2.7, 2.9     |
| GET            | `/plans/active`             | The active plan with its schedule                             | FR-2.10         |
| PATCH          | `/plans/:id`                | Edit days, exercises, prescriptions and weekdays              | FR-2.8, 2.10    |
| POST           | `/sessions`                 | Start a session for a plan day and date                       | FR-2.12, 2.13   |
| GET            | `/sessions/:id`             | A session with its sets and last-time numbers                 | FR-2.13, 2.19   |
| PUT            | `/sessions/:id/sets/:setId` | Save or update one set                                        | FR-2.14 to 2.16 |
| DELETE         | `/sessions/:id/sets/:setId` | Remove a set                                                  | FR-2.16         |
| POST           | `/sessions/:id/finish`      | Finish and return the summary and records                     | FR-2.18, 2.23   |
| PATCH / DELETE | `/sessions/:id`             | Edit note, rating or date; delete                             | FR-2.20, 2.21   |
| GET            | `/sessions`                 | Sessions in a date range                                      | FR-2.20         |
| GET            | `/days/:date`               | Phase 1 route, now also returning today’s workout or rest day | FR-2.11         |

All inputs are checked with Zod schemas in `packages/shared`, and errors use the Phase 0 error shape.

## 5. Non-functional requirements

The gym is used with sweaty hands and weak signal, so logging must work with one thumb and without internet.

| ID       | Area        | Requirement                                                                                                                                  | Priority |
| -------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| NFR-2.1  | Speed       | Confirming a pre-filled set takes 1 tap and under 5 seconds.                                                                                 | Must     |
| NFR-2.2  | Offline     | A whole session can be started, logged and finished offline; sets sync when the connection returns, with no duplicates.                      | Must     |
| NFR-2.3  | Reliability | No confirmed set is ever lost, including when the app is closed or the phone restarts mid-workout.                                           | Must     |
| NFR-2.4  | Usability   | Logging buttons are at least 56 × 56 dp and reachable with one thumb; the screen stays awake during a session.                               | Must     |
| NFR-2.5  | Accuracy    | Volume, one-rep max and records match the section 3 formulas exactly, with unit tests. kg and lb convert without drift when switching units. | Must     |
| NFR-2.6  | Security    | RLS and explicit GRANTs on every new table; database tests prove user B cannot see user A’s plans or sessions.                               | Must     |
| NFR-2.7  | Content     | Every exercise’s how-to text is reviewed by the team before release; no medical claims.                                                      | Must     |
| NFR-2.8  | Translation | All text through translation keys, including exercise names and how-to steps (ready for Urdu in Phase 7).                                    | Must     |
| NFR-2.9  | Wellbeing   | No shaming words for missed workouts; a missed day just shows as missed.                                                                     | Must     |
| NFR-2.10 | Cost        | Stays within the Supabase free tier at 1,000 active users logging 4 sessions a week.                                                         | Must     |

## 6. Screens

Phase 2 adds a Gym tab with 7 screens, plus a “Today’s workout” card on Home.

| Screen                  | Shows                                                                             | Main actions                                         | Covers                |
| ----------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------- | --------------------- |
| Gym tab (plan overview) | Active plan, this week’s schedule with done / missed / upcoming days, limits note | Start a day, edit plan, change plan                  | FR-2.10, 2.12, 2.26   |
| Choose a plan           | Suggested plan with its reason, or templates filtered by days and equipment       | Preview, pick                                        | FR-2.5, 2.6           |
| Template preview        | Every day and its exercises with sets and reps                                    | Use this plan                                        | FR-2.5                |
| Edit plan               | Days, exercises, prescriptions, weekdays                                          | Reorder, swap, add, remove                           | FR-2.8, 2.10          |
| Active session          | Current exercise, sets pre-filled from last time, progression hint, rest timer    | Confirm set, edit numbers, add or skip, swap, finish | FR-2.13 to 2.17, 2.22 |
| Session summary         | Duration, sets, volume, new records, note and rating                              | Save, edit                                           | FR-2.18, 2.21, 2.23   |
| Exercise detail         | How-to steps, muscles, history and one-rep-max chart                              | Close                                                | FR-2.1, 2.24          |

A user with no training set up sees a single card on the Gym tab: “Start training”, which opens the Phase 0 gym questions (FR-2.25).

## 7. Acceptance tests

Phase 2 is done when every Must requirement passes and all 15 tests pass in CI and on a real Android phone.

| Test  | Steps                                                                 | Expected result                                                           | Checks           |
| ----- | --------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------- |
| T2-1  | “Suggest” with 3 days, beginner, full gym                             | Full body A/B, with the reason shown                                      | FR-2.6           |
| T2-2  | “Suggest” with 6 days, beginner, full gym                             | Upper/Lower on 4 days, with the one-line explanation                      | FR-2.6           |
| T2-3  | “Suggest” with 5 days, intermediate, home dumbbells                   | Dumbbell upper/lower on 4 days                                            | FR-2.6           |
| T2-4  | Pick a template, then an admin edits that template                    | The user’s plan is unchanged                                              | FR-2.7           |
| T2-5  | Accept the default 3-day schedule                                     | Mon, Wed, Fri; Home shows the workout on Monday and “Rest day” on Tuesday | FR-2.10, 2.11    |
| T2-6  | Log a set that was done last session                                  | Pre-filled with last time’s numbers; 1 tap; under 5 seconds               | FR-2.14, NFR-2.1 |
| T2-7  | Do a whole session in airplane mode, then reconnect                   | Every set syncs once, with no duplicates                                  | NFR-2.2          |
| T2-8  | Force-close the app mid-session and reopen                            | The session resumes with every confirmed set                              | FR-2.19, NFR-2.3 |
| T2-9  | Last session: 3 × 12 at 40 kg on an 8–12 range                        | Hint “Try +2.5 kg”; the same case in lb says +5 lb                        | FR-2.22          |
| T2-10 | Fall below the rep range in 2 sessions in a row                       | Hint “Stay at this weight, or drop about 10%”                             | FR-2.22          |
| T2-11 | Log 60 kg × 5 when the best estimate was lower                        | Estimated one-rep max 70.0 kg, marked as a record                         | FR-2.23, NFR-2.5 |
| T2-12 | As user B, request user A’s sessions through the API and the database | Nothing returned either way                                               | NFR-2.6          |
| T2-13 | Swap bench press for a home-dumbbell user                             | Only chest exercises that fit dumbbells or bodyweight are offered         | FR-2.8           |
| T2-14 | A “Not yet” user taps “Start training”                                | Gym questions, then a plan, without redoing onboarding                    | FR-2.25          |
| T2-15 | Switch units kg → lb → kg with 100 kg logged                          | Shows 220.5 lb, then 100 kg again                                         | NFR-2.5          |

## 8. Out of scope and open questions

**Not in Phase 2**

| Feature                                      | Moves to                                     |
| -------------------------------------------- | -------------------------------------------- |
| Exercise videos or animations                | Later, if a free licensed source is found    |
| Cardio tracking (runs, steps, heart rate)    | Later; possibly through Health Connect       |
| Calories burned by workouts                  | Never added to the food target (section 3.5) |
| AI-written plans and exercise swaps for pain | Phase 5                                      |
| Workout reminders as push notifications      | Phase 6                                      |
| Sharing workouts with friends                | Not planned                                  |

**Open questions**

- [ ] Who writes and checks the 80 exercises’ how-to steps and joint tags, and from which source?
- [ ] Should Friday be avoided in the default schedule because of Jummah, or left for users to change?
- [ ] Is a 90-second default rest right for everyone, or should main lifts default to 2–3 minutes?
- [ ] Should the app keep a screen-on lock during sessions, or let users turn it off to save battery?
- [ ] Should beginners see a short first-week guide (“start light, learn the movement”)?
