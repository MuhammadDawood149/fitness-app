# EasyFit — Phase 3 SRS: Progress and daily check-in

Dec 28, 2026 · @saim

## 1. Introduction

Phase 3 shows users how their journey is going (weight trend, measurements, streaks, a weekly summary) and adds a 15-second daily check-in that the AI coach in Phases 4–5 needs to find patterns.

**Purpose.** This SRS defines the progress features and the check-in data, so the AI phases start with clean, consistent data.

**Scope.** In scope: a weight chart with a smoothed trend, body measurements, optional private progress photos, the daily check-in (energy, sleep, digestion, pain, mood, note), water tracking, streaks, and a weekly summary. Push reminders come in Phase 6.

**Depends on.** Phase 0: `weight_entries`, targets, units, the phone-date rule. Phase 1: food logs for calorie and protein averages. Phase 2: sessions for workout counts and pain linked to exercises.

**Definitions**

| Term           | Meaning                                                                    |
| -------------- | -------------------------------------------------------------------------- |
| Trend weight   | A smoothed weight that removes day-to-day water swings (rule in section 3) |
| Measurement    | A body circumference in cm, such as waist or arm                           |
| Check-in       | One short daily record of how the user felt, filled in once per day        |
| Symptom        | A check-in item linked to digestion or pain, such as bloating or knee pain |
| Streak         | Consecutive days a habit was done (food logged, check-in done)             |
| Weekly summary | A Monday-to-Sunday card of averages and changes                            |

**Priority labels.** Must = Phase 3 is not done without it. Should = build if time allows. Could = can move later.

## 2. Functional requirements

Phase 3 has 18 requirements in 6 areas: 11 Must, 6 Should and 1 Could.

**2.1 Weight**

| ID     | Requirement                                                                                                                         | Priority |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-3.1 | The user shall log weight from Home or the Progress tab in 2 taps, using the Phase 0 weight route (one entry per day, latest wins). | Must     |
| FR-3.2 | A weight chart shall show 4 weeks, 3 months, 1 year or all time, with each day’s weight as a dot and the trend weight as a line.    | Must     |
| FR-3.3 | The app shall show the trend change for the last 7 days (“−0.3 kg this week”) and progress toward the target weight, if one is set. | Must     |
| FR-3.4 | The user may hide weight numbers on Home, showing only the trend direction or nothing.                                              | Should   |

**2.2 Measurements and photos**

| ID     | Requirement                                                                                                                                                                                                                        | Priority |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-3.5 | The user shall log any of waist, hips, chest, neck, upper arm and thigh, in cm or inches, for a date.                                                                                                                              | Must     |
| FR-3.6 | Each measurement shall have its own chart over time.                                                                                                                                                                               | Should   |
| FR-3.7 | The user may take front, side and back progress photos, kept only on their phone (never uploaded), and compare two dates side by side. Photos are never sent to the AI, and are lost if the app is removed, which the screen says. | Could    |

**2.3 Daily check-in**

| ID      | Requirement                                                                                                                                                   | Priority |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-3.8  | Once a day the user shall record energy (1–5), sleep hours (0–14, half-hour steps), sleep quality (1–5) and mood (1–5), in under 15 seconds.                  | Must     |
| FR-3.9  | The check-in shall record digestion: any of bloating, acidity/heartburn, constipation, loose stools, nausea, or none, each mild, moderate or strong.          | Must     |
| FR-3.10 | The check-in shall record pain: body part (knee, lower back, shoulder, elbow, wrist, neck, other), side, level 1–10, and whether it started during a workout. | Must     |
| FR-3.11 | The user may add a note of up to 500 characters.                                                                                                              | Should   |
| FR-3.12 | The user shall add or edit check-ins for today and the previous 7 days.                                                                                       | Must     |
| FR-3.13 | Home shall show a check-in card until today’s check-in is done; it can be dismissed for the day.                                                              | Must     |
| FR-3.14 | Pain at level 7 or more, or pain in the same body part on 3 check-ins in a row, shall show a short suggestion to see a doctor or physiotherapist.             | Must     |

**2.4 Water**

| ID      | Requirement                                                                                               | Priority |
| ------- | --------------------------------------------------------------------------------------------------------- | -------- |
| FR-3.15 | The user shall add water one glass (250 ml) at a time against a daily goal (default 8 glasses, editable). | Should   |

**2.5 Streaks**

| ID      | Requirement                                                                                                                       | Priority |
| ------- | --------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-3.16 | The app shall show streaks for “food logged” and “check-in done” using the section 3 rules, including one free rest day per week. | Should   |

**2.6 Weekly summary**

| ID      | Requirement                                                                                                                                                                                                          | Priority |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-3.17 | Every Monday the app shall show last week’s summary: average calories vs target, average protein, days logged, workouts done vs planned, trend weight change, average energy and sleep, and the most common symptom. | Must     |
| FR-3.18 | The user shall browse past weekly summaries.                                                                                                                                                                         | Should   |

## 3. Rules

All progress numbers come from fixed formulas with unit tests, so the charts, the weekly summary and the AI in Phase 4 always agree.

**3.1 Trend weight**

```latex
T_{\text{today}} = T_{\text{yesterday}} + 0.1 \times (W_{\text{today}} - T_{\text{yesterday}})
```

- The first trend value is the first weight logged. On a day with no weigh-in, the trend stays the same.
- Weekly change = trend today − trend 7 days ago. It shows only after 7 days of data; before that the app says “Log a few more weigh-ins to see your trend”.

**3.2 Weekly summary** (Monday to Sunday, using the phone’s local dates)

| Number                       | How it’s worked out                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| Average calories and protein | Over days with at least one food entry; days with nothing logged are left out, not counted as zero |
| Days logged                  | Days with at least one food entry, out of 7                                                        |
| Workouts                     | Finished sessions vs plan days scheduled that week                                                 |
| Weight change                | Trend weight on Sunday − trend weight the Sunday before                                            |
| Energy and sleep             | Averages over days with a check-in                                                                 |
| Most common symptom          | The symptom on the most check-in days; a tie goes to the most recent                               |

**3.3 Streaks**

- A day counts for “food logged” if it has at least one food entry, and for “check-in done” if the check-in exists.
- One missed day per Monday-to-Sunday week keeps the streak; a second missed day in the same week ends it.
- Today never breaks a streak until the day is over.
- The longest streak is kept and shown next to the current one.

**3.4 Language**

No screen uses words like “failed”, “bad” or “lost your streak”; an ended streak just shows “New streak starts today”.

## 4. Data and API

Phase 3 adds 5 tables (progress photos stay on the phone); streaks and weekly summaries are calculated when asked, not stored.

**Tables**

| Table               | Key fields                                                                                     | Notes                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `measurements`      | id, user\_id, measured\_on, waist\_cm?, hips\_cm?, chest\_cm?, neck\_cm?, arm\_cm?, thigh\_cm? | One row per user per day; each value 10–250 cm              |
| `progress_photos`   | id, user\_id, taken\_on, pose (front, side, back), storage\_path                               | Not a server table: kept in the app’s on-phone storage only |
| `check_ins`         | user\_id, check\_date (together the key), energy, sleep\_hours, sleep\_quality, mood, note?    | One per user per day                                        |
| `check_in_symptoms` | id, user\_id, check\_date, symptom, severity                                                   | symptom and severity are enums                              |
| `check_in_pain`     | id, user\_id, check\_date, body\_part, side, level, during\_workout, session\_id?              | level 1–10; links to a Phase 2 session when known           |
| `water_logs`        | user\_id, log\_date (together the key), glasses, goal\_glasses                                 | glasses 0–30                                                |

The symptom, pain and check-in fields use fixed enums, never free text, so Phase 5 can count them reliably. Every table has RLS and explicit GRANTs to signed-in users only.

**Routes** (all under `/api`, sign-in required)

| Method       | Path                      | Does                                                        | Covers         |
| ------------ | ------------------------- | ----------------------------------------------------------- | -------------- |
| GET          | `/progress/weight?range=` | Daily weights, trend line and weekly change                 | FR-3.2, 3.3    |
| GET / POST   | `/measurements`           | List or save measurements for a date                        | FR-3.5, 3.6    |
| POST         | `/photos`                 | Not needed: photos never leave the phone                    | FR-3.7         |
| GET / DELETE | `/photos`, `/photos/:id`  | Not needed: photos never leave the phone                    | FR-3.7         |
| PUT          | `/check-ins/:date`        | Save or replace that day’s check-in, symptoms and pain      | FR-3.8 to 3.12 |
| GET          | `/check-ins?from=&to=`    | Check-ins in a range                                        | FR-3.12        |
| PUT          | `/water/:date`            | Set glasses and goal for a day                              | FR-3.15        |
| GET          | `/streaks`                | Current and longest streaks                                 | FR-3.16        |
| GET          | `/summaries/weekly?week=` | One week’s summary, or the list of past weeks               | FR-3.17, 3.18  |
| GET          | `/days/:date`             | Phase 1 route, now also returning check-in status and water | FR-3.13        |

`PUT /check-ins/:date` refuses dates more than 7 days back (FR-3.12) and applies the phone-date rule. It returns `seeDoctor: true` when the FR-3.14 rule is met.

## 5. Non-functional requirements

The check-in only helps the AI if people actually do it every day, so speed and kindness matter more than detail.

| ID       | Area          | Requirement                                                                                                                                                  | Priority |
| -------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| NFR-3.1  | Speed         | A “nothing unusual” check-in takes under 15 seconds and at most 5 taps.                                                                                      | Must     |
| NFR-3.2  | Speed         | The weight chart for 1 year draws in under 1 second on a mid-range phone.                                                                                    | Must     |
| NFR-3.3  | Offline       | Check-ins, weights, measurements and water can be saved offline and sync later without duplicates.                                                           | Must     |
| NFR-3.4  | Privacy       | Progress photos stay in the app’s private on-phone storage, are never uploaded or sent to the AI, and are deleted when the account is deleted on that phone. | Must     |
| NFR-3.5  | Accuracy      | Trend weight, weekly summary numbers and streaks match section 3 exactly, with unit tests on fixed example data.                                             | Must     |
| NFR-3.6  | Security      | RLS and explicit GRANTs on every new table; database tests prove user B cannot read user A’s check-ins or measurements.                                      | Must     |
| NFR-3.7  | Wellbeing     | No shaming language anywhere (section 3.4); weight can be hidden (FR-3.4).                                                                                   | Must     |
| NFR-3.8  | Health safety | The app never diagnoses; symptom and pain screens only record and, when FR-3.14 applies, suggest professional help.                                          | Must     |
| NFR-3.9  | Accessibility | Every rating has a text label, not only an emoji or colour; charts have a text summary for screen readers.                                                   | Must     |
| NFR-3.10 | Cost          | Phase 3 stays within the Supabase free tier at 1,000 active users doing a daily check-in; photos use no server storage.                                      | Should   |

## 6. Screens

Phase 3 adds a Progress tab with 6 screens and two new cards on Home.

| Screen          | Shows                                                                  | Main actions                                     | Covers               |
| --------------- | ---------------------------------------------------------------------- | ------------------------------------------------ | -------------------- |
| Home cards      | Check-in card until done; water glasses; trend arrow (or hidden)       | Open check-in, +1 glass, log weight              | FR-3.1, 3.13, 3.15   |
| Check-in        | Energy, sleep, mood, digestion chips, pain picker, note                | Save, “Nothing unusual” shortcut                 | FR-3.8 to 3.12, 3.14 |
| Progress tab    | Weight chart with range switch, weekly change, streaks, latest summary | Log weight, open measurements, photos, summaries | FR-3.2, 3.3, 3.16    |
| Measurements    | Latest values and a chart per measurement                              | Add, edit                                        | FR-3.5, 3.6          |
| Progress photos | Photos by date, side-by-side compare                                   | Take, delete, compare                            | FR-3.7               |
| Weekly summary  | Last week’s numbers, past weeks list                                   | Open a past week                                 | FR-3.17, 3.18        |

The check-in has a “Nothing unusual” button that saves the default answers (no symptoms, no pain) after the user sets energy, sleep and mood, so the usual day stays under 15 seconds (NFR-3.1).

## 7. Acceptance tests

Phase 3 is done when every Must requirement passes and all 14 tests pass in CI and on a real Android phone.

| Test  | Steps                                                                  | Expected result                                                                            | Checks          |
| ----- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------- |
| T3-1  | Weigh 80.0 kg on day 1, 81.0 on day 2, nothing on day 3, 79.0 on day 4 | Trend 80.0, 80.1, 80.1, 80.0 (79.99 rounded)                                               | NFR-3.5         |
| T3-2  | Open Progress after 4 days of weigh-ins                                | No weekly change shown; the “log a few more” message instead                               | FR-3.3          |
| T3-3  | Log food on 5 days averaging 1,800 kcal, nothing on 2 days             | Summary: 1,800 kcal average, 5 of 7 days logged                                            | FR-3.17         |
| T3-4  | Miss Tuesday, then also Thursday of the same week                      | Streak survives Tuesday, ends Thursday with “New streak starts today”; longest streak kept | FR-3.16         |
| T3-5  | Do a “Nothing unusual” check-in                                        | Under 15 seconds, at most 5 taps                                                           | NFR-3.1         |
| T3-6  | Record knee pain 8/10; separately, knee pain 3/10 on 3 days in a row   | Both show the see-a-professional suggestion                                                | FR-3.14         |
| T3-7  | Edit a check-in from 7 days ago, then try 8 days ago                   | First works; second is refused                                                             | FR-3.12         |
| T3-8  | Save a check-in in airplane mode, then reconnect                       | Syncs once, no duplicate                                                                   | NFR-3.3         |
| T3-9  | As user B, request user A’s check-ins through the API and the database | Nothing returned either way                                                                | NFR-3.6         |
| T3-10 | Take a progress photo while watching network traffic                   | No upload happens; the “kept on this phone only” note is shown                             | FR-3.7, NFR-3.4 |
| T3-11 | Turn on “hide weight”                                                  | Home shows only the trend direction                                                        | FR-3.4          |
| T3-12 | Enter waist 32 inches                                                  | Stored as 81.3 cm, shown back as 32.0 in                                                   | FR-3.5          |
| T3-13 | 3 workouts planned, 2 finished last week                               | Summary shows “2 of 3”                                                                     | FR-3.17         |
| T3-14 | Bloating on 2 days and acidity on 2 days, acidity most recent          | Most common symptom: acidity                                                               | FR-3.17         |

## 8. Out of scope and open questions

**Not in Phase 3**

| Feature                                                   | Moves to                              |
| --------------------------------------------------------- | ------------------------------------- |
| Finding links between foods and symptoms                  | Phase 5 (pattern engine)              |
| AI comments on progress                                   | Phase 4                               |
| Check-in and weigh-in reminders                           | Phase 6 (push notifications)          |
| Steps, sleep or heart rate from a watch or Health Connect | Later                                 |
| Body fat percentage estimates                             | Not planned (measurements are enough) |
| Export all my data                                        | Phase 6, before public launch         |

**Open questions**

- [ ] Are the 5 digestion symptoms the right list for Pakistani diets, or should “gas” be separate from bloating?
- [ ] Should women be offered optional cycle tracking, since it affects weight, energy and bloating? (Sensitive data; needs care.)
- [ ] Should the check-in also ask about stress, since it affects sleep and digestion?
- [ ] Should the weekly summary also show as a notification on Monday, once Phase 6 adds notifications?
