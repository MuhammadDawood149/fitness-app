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
