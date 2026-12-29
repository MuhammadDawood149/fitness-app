# Phase 2 – decisions

Decisions for the Phase 2 SRS (`docs/srs/phase-2.md`). Where this file and the SRS disagree, this
file wins. P2-D-1 to P2-D-11 were made earlier and are in
[later-phases-decisions.md](later-phases-decisions.md). The numbering continues here.

## Milestones

1. Database: tables, access rules, and saving a plan
2. Rules: suggested plan, weekdays, hints, records and weights
3. Content: the exercise library and the templates
4. Backend routes
5. Screens for choosing, showing and editing a plan
6. Logging a workout, also without internet, with the rest timer
7. History, records and the acceptance report

## Database

- P2-D-12 (section 3.2): `workout_templates` gets a `split` (full_body, upper_lower, upper_lower_ppl, push_pull_legs). There is one template for each split, number of days, equipment and level, so the suggestion can find it without comparing names.
- P2-D-13 (FR-2.15): For timed exercises, the rep range of a plan or template means seconds. The SRS gave them no target.
- P2-D-14 (FR-2.9, FR-2.20): A session keeps its own copy of the day's name. Its link to the plan day becomes empty when that day is deleted, and the history still shows "Push".
- P2-D-15 (FR-2.7, FR-2.8): Two database functions, `create_plan` and `save_plan`, change a plan with all its days at once or not at all (LP-D-1). They run as the signed-in user.
- P2-D-16 (section 4): "Sets 1–10" is the limit for a plan. During a workout the user may add more, up to 30 for one exercise.
- P2-D-17 (T2-4): System exercises and templates can only be changed through migrations. The SRS has no admin route for them.
- P2-D-18 (FR-2.3): A custom exercise can be created but not deleted, because past workouts point to it. The database also refuses to delete an exercise that is in use, except when the whole account is deleted.
- P2-D-19 (NFR-2.10): 1,000 users with 4 workouts of about 20 sets a week write around 4 million sets a year. That does not fit in the free 500 MB together with the food entries (P1-D-24). The size is checked before launch and each month after it.

## Rules

- P2-D-20 (section 3.4): "Every set" means at least as many sets as the plan asks for. One good set out of three doesn't lead to "add weight".
- P2-D-21 (section 3.4): "Drop about 10%" and "1 more rep" don't suit every exercise. Bodyweight and timed exercises get "stay here, or try an easier version", and timed exercises count seconds instead of reps.
- P2-D-22 (FR-2.23): The first time an exercise is done, nothing is marked as a record, because there is nothing to beat. "Most reps at a weight" needs an earlier set with exactly that weight.
- P2-D-23 (FR-2.18): Volume is weight × reps. For bodyweight exercises only the added weight counts.
- P2-D-24 (T2-15): Weights in the gym show up to 1 decimal in lb and 2 in kg (for 1.25 kg plates). Body weight stays in whole pounds.

## Content

- P2-D-25 (FR-2.1, NFR-2.7): The exercises and templates are in `supabase/exercise-list/`, as text that is easy to read and check. `build.mjs` writes the migration. The how-to texts, joint tags and templates are the team's own and nobody has checked them yet. Someone who knows training must read them before launch (the SRS's first open question).
- P2-D-26 (FR-2.1): Every exercise is marked with all equipment levels it fits. "Bodyweight" means no equipment at all, so pull-ups need the gym level. "Home dumbbells" means dumbbells without a bench.
- P2-D-27 (section 3.1): In the intermediate versions, main lifts have 4 sets and smaller exercises 3, and some days have one or two more exercises. Beginners get easier versions of some exercises, such as the leg press instead of the barbell squat.
- P2-D-28 (section 3.1): Timed exercises in templates are 3 × 20–40 seconds.
- P2-D-29 (FR-2.3): Where both sides are trained one after the other, the user logs the reps of one side. The how-to steps say so.

## API

- P2-D-30 (NFR-2.2, NFR-2.3, NFR-2.10, section 4): A workout is sent as a whole with `PUT /sessions/:id`, instead of one request to start it, one for each set and one to finish it. One request per set would be around 340,000 a month for 1,000 users, and the free plan has 500,000 for everything. "Saved as soon as it is confirmed" (FR-2.19) means saved in the phone's encrypted database. Sending a workout again changes it, so this route also edits past workouts. If a phone breaks during a workout, that workout can be lost.
- P2-D-31 (FR-2.2): `GET /exercises` sends the whole library. The phone keeps it and searches and filters it itself, like the food list (P1-D-38).
- P2-D-32 (FR-2.13, FR-2.22): `GET /exercises/progress` was added. It sends the last two times and the bests of every exercise, so hints and records work without internet. Only finished workouts count.
- P2-D-33 (FR-2.18): `GET /sessions/:id` also sends the numbers from before that workout. The summary and records are worked out from them by the shared rules, not sent by the backend.
- P2-D-34 (FR-2.11): `GET /days/:date` stays as it is. Home shows today's workout from the plan that is on the phone, which needs no extra request and works offline.
- P2-D-35 (FR-2.8): `PATCH /plans/:id` takes the whole plan as it should be, not single changes. Only the active plan can be changed.

## Plan screens

- P2-D-36 (FR-2.11, NFR-2.10): The active plan and the exercise library are kept in the phone's encrypted database. The app asks for them again once a day, and for the plan also when the Gym screen is opened and it is older than 5 minutes. A plan changed on another phone can therefore show on Home a day later.
- P2-D-37 (section 6): "Gym tab" is a bar with Home and Gym at the bottom of these two screens. Other screens open on top, without the bar.
- P2-D-38 (FR-2.11, FR-2.12, section 6): The button to start a workout and "done / missed / upcoming" come with milestone 6, when workouts can be logged. Until then the card on Home opens the Gym screen.
- P2-D-39 (FR-2.8): Changes to a plan are collected on the phone and saved together with one button, which needs internet. The app asks before it throws unsaved changes away.
- P2-D-40 (FR-2.10): A weekday holds one workout. Choosing a weekday that is taken swaps the two days, so there is never an error to solve. When editing, a day can also have no weekday.
- P2-D-41 (section 6): Four screens were added to the seven of the SRS: the gym questions (FR-2.25), editing one day, the exercise library (FR-2.2) and creating an exercise (FR-2.3).
- P2-D-42 (FR-2.3): For a custom exercise the app asks what is needed (nothing, dumbbells or a gym) and, if it has a weight, what kind. The hints need the kind (P2-D-5).
- P2-D-43 (FR-2.8): An added exercise starts with 3 × 10–15 reps and 90 seconds of rest, or 3 × 20–40 seconds. A swapped one keeps the numbers of the old one, unless one counts reps and the other seconds.

## Logging a workout

- P2-D-44 (FR-2.19, NFR-2.3): The workout that is going on is written to the phone's encrypted database after every change. Only one workout can go on at a time. If the phone can't write, the app says so during the workout.
- P2-D-45 (NFR-2.2): A finished workout stays on the phone until the backend has it, and is sent again every 20 seconds and when the app is opened. If the backend refuses it, the Gym screen shows it with "Try again" and "Delete". Signing out keeps workouts that aren't sent yet; deleting the account removes them.
- P2-D-46 (FR-2.13, FR-2.22, FR-2.23): Finished workouts count for "last time", hints and records at once, also before they are sent.
- P2-D-47 (FR-2.14): The numbers are filled in from the same set of last time. Changing a weight also changes the next sets that had the same weight. A new exercise has an empty weight, and its reps start at the lowest number of the range.
- P2-D-48 (FR-2.16): Swapping an exercise keeps the sets that are done under the old one. The plan itself doesn't change.
- P2-D-49 (FR-2.18): Sets that aren't done are not saved. A workout without any set done isn't saved at all. A workout that was forgotten for more than an hour ends at its last set.
- P2-D-50 (FR-2.17): While the app is open, the phone vibrates at the end of the rest. Otherwise the phone shows a notification. From Android 14 a new app may not set exact alarms unless the user allows it in the phone's settings, so the notification can then be late. This must be tried on a real phone.
- P2-D-51 (FR-2.10, NFR-2.9): A day counts as done if it was done on any day of this week, from Monday. "Missed" is a grey word, and is never used for days from before the plan was made. `GET /plans/active` therefore also sends when the plan was made.
- P2-D-52 (FR-2.20): Editing and deleting past workouts comes with milestone 7, together with the history.

## History

- P2-D-53 (FR-2.20): Past workouts are shown one month at a time. Three screens were added: the list, one workout, and editing it.
- P2-D-54 (FR-2.20): Changing or deleting a past workout needs internet, like changing the plan (P2-D-39). Afterwards the app asks for the hints and records again, because an old workout can change them.
- P2-D-55 (FR-2.20): The date, sets, rating and note can be changed. An exercise goes away with its last set, but a new exercise can't be added afterwards. A workout can't be moved to the future, and always keeps at least one set.
- P2-D-56 (FR-2.24): The chart shows the best estimated one-rep max of each workout, from the second workout with an estimate on. The history holds the last 100 workouts with the exercise. A workout that isn't sent yet is in the list of workouts, but not in the exercise's history.
- P2-D-57 (FR-2.24): The chart is drawn with plain views, without a chart package. Screen readers hear the first, last and highest value.
- P2-D-58 (NFR-2.8): All texts of the app itself go through translation keys. Exercise names and steps come from the database in English; how to store the Urdu ones is decided in Phase 7.
