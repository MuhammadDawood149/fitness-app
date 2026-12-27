# Fitness App — Phase 1 SRS: Food Logging

Nov 27, 2026

## 0. Changes after Phase 0 (read first)

Phase 0 is built and merged, so these rules from its build apply to Phase 1; where they differ from the sections below, this section wins.

| Topic            | Rule for Phase 1                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Route paths      | All routes live under `/api`, e.g. `GET /api/foods/search`, matching Phase 0.                                                                                            |
| Phone date       | Every request that reads or saves a day sends the phone’s local date; the backend accepts it only within one day of its own UTC date (Phase 0 D-35). `log_date` uses it. |
| Target for a day | The day view uses the `daily_targets` row with the latest `valid_from` on or before that date. Targets are always 1,200–5,000 kcal.                                      |
| Database access  | New tables get RLS plus explicit GRANTs to signed-in users only, nothing to `anon` (Phase 0 D-30).                                                                       |
| Direct writes    | As in Phase 0, a technical user could write their own log entries directly with wrong numbers. It only affects their own data; record it as a known limitation.          |
| Offline          | The day view reuses Phase 0’s encrypted on-phone cache. The offline entry queue (NFR-1.5) stays a Should.                                                                |
| Admin            | System foods can only be changed by accounts marked `admin` by hand in the Supabase dashboard.                                                                           |
| Tests            | Same three CI jobs as Phase 0 (code, database, API); any new job becomes a required check.                                                                               |
| Decisions        | Recorded in `docs/srs/phase-1-decisions.md`, numbered P1-D-1 onwards.                                                                                                    |

## 1. Introduction

Phase 1 lets a signed-in user search for foods, log them to meals, and see their daily calories and macros against the target set in Phase 0.

**Purpose.** This SRS defines what Phase 1 must do so it can be built and tested without guessing. It is the contract between the plan and the code.

**Scope.** In scope: a food database with Pakistani foods built in, food search, serving sizes, logging foods to four meals per day, custom foods, recent and favourite foods, a daily summary, editing and deleting entries, and moving between days. Out of scope items are listed in section 9.

**Depends on Phase 0.** Phase 1 assumes these already exist: sign-up and sign-in, the user profile, the goal, and the calculated daily targets (calories, protein, carbs, fat). Phase 1 reads those targets; it does not change them.

**Definitions**

| Term        | Meaning                                                                             |
| ----------- | ----------------------------------------------------------------------------------- |
| Food        | One item in the database, such as "Chapati (whole wheat)", with nutrients per 100 g |
| Serving     | A named portion of a food with its weight in grams, such as "1 medium roti = 40 g"  |
| Log entry   | One food a user ate, at a quantity, in one meal, on one date                        |
| Meal        | Breakfast, Lunch, Dinner or Snacks                                                  |
| Macros      | Protein, carbohydrates and fat, in grams                                            |
| System food | A food added by the app team, visible to everyone                                   |
| Custom food | A food a user creates, visible only to that user                                    |
| Day         | The user's local calendar date (Asia/Karachi for most users), not the server's date |

**Priority labels.** Must = Phase 1 is not done without it. Should = build it if time allows. Could = nice to have, can move to a later phase.

## 2. Overall description

Phase 1 is the daily habit the whole app is built on: if logging a meal takes more than about 20 seconds, users stop, and the AI coach in later phases has no data.

**Product perspective.** A free Android app (React Native + Expo + TypeScript). Data lives in PostgreSQL on Supabase. Business logic runs in the app's own backend, written with Hono on Supabase Edge Functions. The app never talks to the database tables directly for writes; it calls the backend.

**Users**

| User type            | What they need from Phase 1                                                           |
| -------------------- | ------------------------------------------------------------------------------------- |
| Beginner (main user) | Find common Pakistani foods fast, log with familiar portions (1 roti, 1 plate, 1 cup) |
| Regular gym-goer     | Accurate protein numbers, quick re-logging of the same meals                          |
| App team (admin)     | Add and correct system foods without an app update                                    |

**Assumptions**

- Most users eat home-cooked Pakistani food, so a home-style plate of daal or salan matters more than packaged barcodes.
- Nutrient values for home dishes are estimates; the app says so where it shows them.
- Users have a phone with Android 8 or newer and a patchy mobile connection at times.

**Constraints**

- Zero budget: everything must fit the Supabase free tier (500 MB database, 5 GB bandwidth a month).
- English-only text in Phase 1, but every string goes through the translation system set up in Phase 0, so Urdu can be added in Phase 7.
- No barcode scanning and no paid food APIs in Phase 1.

## 3. Functional requirements

Phase 1 has 30 requirements in 8 areas; 24 are Must and 6 are Should.

**3.1 Food database**

| ID     | Requirement                                                                                                                                                                              | Priority |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-1.1 | The system shall ship with at least 300 system foods, of which at least 150 are Pakistani dishes and staples (roti, paratha, daal, biryani, nihari, haleem, chana, karahi, lassi, chai). | Must     |
| FR-1.2 | Each food shall store calories, protein, carbs and fat per 100 g; fibre, sugar and sodium are optional.                                                                                  | Must     |
| FR-1.3 | Each food shall have one or more servings with a name and a weight in grams (e.g. "1 medium roti = 40 g", "1 plate = 300 g").                                                            | Must     |
| FR-1.4 | Each system food shall record its data source (e.g. USDA, label, team estimate). Foods marked as estimates shall show an "estimated" tag.                                                | Must     |
| FR-1.5 | Each food may store alternate names for search, such as "chapati", "phulka" and "roti" for one item.                                                                                     | Should   |
| FR-1.6 | Admins shall add, edit and hide system foods without releasing a new app version.                                                                                                        | Should   |

**3.2 Search**

| ID      | Requirement                                                                                                            | Priority |
| ------- | ---------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-1.7  | The user shall search foods by name; results shall appear as they type, after 2 or more characters.                    | Must     |
| FR-1.8  | Search shall ignore case and tolerate small spelling differences ("biryani", "biriyani", "bryani").                    | Must     |
| FR-1.9  | Results shall show name, default serving and calories for that serving, with the user's own custom foods listed first. | Must     |
| FR-1.10 | When nothing matches, the app shall offer "Create custom food" with the search text filled in as the name.             | Must     |

**3.3 Logging**

| ID      | Requirement                                                                                                                          | Priority |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| FR-1.11 | The user shall add a food to one meal (Breakfast, Lunch, Dinner, Snacks) on the selected day.                                        | Must     |
| FR-1.12 | The user shall pick a serving and a quantity (0.25 to 20, in steps of 0.25), or enter grams directly.                                | Must     |
| FR-1.13 | Before saving, the app shall show the calories and macros for the chosen amount.                                                     | Must     |
| FR-1.14 | Each log entry shall store a copy of the nutrient values at the time of logging, so later edits to the food do not change past days. | Must     |
| FR-1.15 | The user shall add several foods to a meal without leaving the search screen.                                                        | Should   |

**3.4 Custom foods**

| ID      | Requirement                                                                                                  | Priority |
| ------- | ------------------------------------------------------------------------------------------------------------ | -------- |
| FR-1.16 | The user shall create a custom food with a name, at least one serving, and calories, protein, carbs and fat. | Must     |
| FR-1.17 | The app shall warn, not block, when calories differ by more than 15% from protein × 4 + carbs × 4 + fat × 9. | Should   |
| FR-1.18 | The user shall edit and delete their own custom foods. Deleting one shall not remove past log entries.       | Must     |
| FR-1.19 | Custom foods shall be visible only to the user who created them.                                             | Must     |

**3.5 Recent and favourite foods**

| ID      | Requirement                                                                                                                        | Priority |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-1.20 | The add-food screen shall show the user's 20 most recently logged foods before they type, with the last serving and quantity used. | Must     |
| FR-1.21 | The user shall mark a food as a favourite and see favourites in their own tab.                                                     | Should   |
| FR-1.22 | The user shall copy all entries of a meal from a previous day to the selected day.                                                 | Should   |

**3.6 Daily summary**

| ID      | Requirement                                                                                                | Priority |
| ------- | ---------------------------------------------------------------------------------------------------------- | -------- |
| FR-1.23 | The home screen shall show calories eaten, the target, and calories left for the selected day.             | Must     |
| FR-1.24 | It shall show protein, carbs and fat eaten against their targets as progress bars.                         | Must     |
| FR-1.25 | It shall show each meal's entries and calorie subtotal.                                                    | Must     |
| FR-1.26 | Going over the target shall show the amount over in a neutral colour, with no warning or shaming language. | Must     |

**3.7 Edit and delete**

| ID      | Requirement                                                                | Priority |
| ------- | -------------------------------------------------------------------------- | -------- |
| FR-1.27 | The user shall change an entry's serving, quantity or meal.                | Must     |
| FR-1.28 | The user shall delete an entry, with an "Undo" option shown for 5 seconds. | Must     |

**3.8 Day navigation**

| ID      | Requirement                                                                              | Priority |
| ------- | ---------------------------------------------------------------------------------------- | -------- |
| FR-1.29 | The user shall move to the previous or next day and jump to any date with a date picker. | Must     |
| FR-1.30 | The user shall log for past days but not for days more than 1 day in the future.         | Must     |

## 4. Data requirements

Phase 1 adds 4 PostgreSQL tables and 1 enum; every user-owned row is protected by row-level security (RLS) so a user can only read and write their own data.

| Table              | Key fields                                                                                                                                                                                                                        | Notes                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `foods`            | id (uuid), name, aliases (text\[\]), owner\_id (null = system food), kcal\_100g, protein\_100g, carbs\_100g, fat\_100g, fibre\_100g?, sugar\_100g?, sodium\_mg\_100g?, source, is\_estimate, is\_hidden, created\_at, updated\_at | System foods readable by all signed-in users; custom foods readable only by their owner |
| `food_servings`    | id, food\_id → foods, name ("1 medium roti"), grams, is\_default                                                                                                                                                                  | At least one serving per food; exactly one default                                      |
| `log_entries`      | id, user\_id, food\_id → foods (nullable after delete), log\_date (date), meal (enum), serving\_id?, quantity, grams, kcal, protein\_g, carbs\_g, fat\_g, food\_name\_snapshot, created\_at, updated\_at                          | Nutrients copied at logging time (FR-1.14); index on (user\_id, log\_date)              |
| `favourite_foods`  | user\_id, food\_id, created\_at                                                                                                                                                                                                   | Primary key (user\_id, food\_id)                                                        |
| `meal_type` (enum) | breakfast, lunch, dinner, snacks                                                                                                                                                                                                  | Used by `log_entries.meal`                                                              |

**Rules the database itself enforces**

- `grams` > 0 and ≤ 5,000; `quantity` between 0.25 and 20.
- Nutrient values ≥ 0; `kcal_100g` ≤ 900 (pure fat is about 884 kcal per 100 g).
- `log_date` is a plain date sent by the app in the user's local time zone, never computed from the server clock.
- Fuzzy search (FR-1.8) uses the `pg_trgm` extension with a trigram index on `name` and `aliases`.

**Recent foods** (FR-1.20) need no table of their own: they come from a query on `log_entries`, newest first, one row per food.

**Seed data.** System foods are loaded from a versioned SQL seed file in `supabase/migrations`, so the food list is reviewable in Git like code.

## 5. API endpoints

The app calls the 15 routes below on the Hono backend; every one requires the user's Supabase sign-in token and returns JSON.

| Method       | Path                        | Does                                                    | Covers          |
| ------------ | --------------------------- | ------------------------------------------------------- | --------------- |
| GET          | `/foods/search?q=&limit=20` | Fuzzy search, user's custom foods first                 | FR-1.7 to 1.9   |
| GET          | `/foods/:id`                | One food with all its servings                          | FR-1.3          |
| POST         | `/foods`                    | Create a custom food with servings                      | FR-1.16, 1.17   |
| PATCH        | `/foods/:id`                | Edit own custom food                                    | FR-1.18         |
| DELETE       | `/foods/:id`                | Delete own custom food (past entries kept)              | FR-1.18         |
| GET          | `/foods/recent?limit=20`    | Recently logged foods with last serving and quantity    | FR-1.20         |
| GET          | `/favourites`               | List favourite foods                                    | FR-1.21         |
| PUT / DELETE | `/favourites/:foodId`       | Add or remove a favourite                               | FR-1.21         |
| GET          | `/days/:date`               | Entries for a date grouped by meal, totals, and targets | FR-1.23 to 1.25 |
| POST         | `/entries`                  | Log a food; server computes and stores the nutrients    | FR-1.11 to 1.14 |
| PATCH        | `/entries/:id`              | Change serving, quantity or meal                        | FR-1.27         |
| DELETE       | `/entries/:id`              | Delete an entry                                         | FR-1.28         |
| POST         | `/entries/:id/restore`      | Undo a delete within 5 seconds                          | FR-1.28         |
| POST         | `/days/:date/copy-meal`     | Copy a meal from another date                           | FR-1.22         |
| POST / PATCH | `/admin/foods`              | Add or edit system foods (admin role only)              | FR-1.6          |

**Rules for every endpoint**

- The server, not the app, calculates nutrients for a log entry from the food and grams, so a modified app cannot send fake numbers.
- Request bodies are checked with a schema library (Zod); invalid input returns 400 with the field that failed.
- Errors use one shape: `{ "error": { "code": "FOOD_NOT_FOUND", "message": "..." } }`.
- Dates are `YYYY-MM-DD`; a date more than 1 day ahead of the user's local date returns 422 (FR-1.30).

## 6. Non-functional requirements

The target that matters most: a returning user logs a recent food in 3 taps and under 10 seconds.

| ID       | Area          | Requirement                                                                                                                    | Priority |
| -------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------- |
| NFR-1.1  | Speed         | Search results appear within 500 ms of the user stopping typing on a 4G connection.                                            | Must     |
| NFR-1.2  | Speed         | The day screen loads within 1 second when its data is already cached.                                                          | Must     |
| NFR-1.3  | Speed         | Logging a recent food takes 3 taps or fewer from the home screen.                                                              | Must     |
| NFR-1.4  | Offline       | The current and previous 7 days are readable offline from a local cache.                                                       | Must     |
| NFR-1.5  | Offline       | Entries added offline are queued and sent when the connection returns, without duplicates.                                     | Should   |
| NFR-1.6  | Security      | RLS is on for every user table; one user can never read another user's entries or custom foods.                                | Must     |
| NFR-1.7  | Security      | No secret keys are stored in the app; only the public Supabase key ships in the build.                                         | Must     |
| NFR-1.8  | Security      | All traffic uses HTTPS.                                                                                                        | Must     |
| NFR-1.9  | Cost          | Phase 1 stays inside the Supabase free tier for at least 1,000 active users.                                                   | Must     |
| NFR-1.10 | Accessibility | Tap targets are at least 48 × 48 dp; text scales with the phone's font size setting; all icons have labels for screen readers. | Must     |
| NFR-1.11 | Translation   | No text is written directly in screens; all of it comes from the English translation file.                                     | Must     |
| NFR-1.12 | Numbers       | Calories show as whole numbers; macros to 1 decimal place; totals add up exactly to the sum of the entries shown.              | Must     |
| NFR-1.13 | Wellbeing     | No screen uses words like "bad", "cheat" or "failed" about food or totals.                                                     | Must     |
| NFR-1.14 | Quality       | Backend logic for nutrient maths and date rules has unit tests; tests run on every push with GitHub Actions.                   | Must     |

## 7. Screens and user flows

Phase 1 needs 5 screens, and the home screen is where every flow starts and ends.

| Screen                    | What it shows                                                                                 | Main actions                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Home (day view)           | Date bar, calories eaten / target / left, macro bars, 4 meal cards with entries and subtotals | Change day, "+ Add" on a meal, tap an entry to edit, copy a meal |
| Add food                  | Tabs: Recent, Favourites, My foods; search box on top                                         | Search, tap a result, "Create custom food"                       |
| Food detail               | Name, "estimated" tag if any, serving picker, quantity, live calories and macros              | Save to meal, favourite                                          |
| Create / edit custom food | Name, servings with grams, calories and macros, the 15% check warning                         | Save, delete                                                     |
| Edit entry                | Same as food detail, plus meal picker                                                         | Save changes, delete (with Undo)                                 |

_Diagram: Every food log starts and ends on Home (food logging flow · 5 screens, 1 decision)_

Home · Tap + Add on a meal\
Add food · Recent, favourites, search\
Found it?\
Food detail · Serving and quantity\
Create custom food · Name, servings, macros\
Save to meal · Server stores nutrients\
yes\
no\
back to Home, totals updated

A food that is not found becomes a custom food and goes through the same detail screen, so every entry is saved one way. Editing an entry starts from a tap on Home and returns there too.

## 8. Acceptance criteria and test cases

Phase 1 is done when every Must requirement passes and all 14 tests below pass on a real Android phone.

| Test | Steps                                                                     | Expected result                                                       | Checks            |
| ---- | ------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------- |
| T-1  | Search "roti"                                                             | "Chapati (whole wheat)" appears with its default serving and calories | FR-1.7, 1.9       |
| T-2  | Search "biriyani" and "bryani"                                            | Chicken biryani appears in the top 3 both times                       | FR-1.8            |
| T-3  | Search "xyzfood"                                                          | "Create custom food" offered with "xyzfood" filled in                 | FR-1.10           |
| T-4  | Log 2 × "1 medium roti (40 g)" to Lunch                                   | Entry stores 80 g; calories = food kcal\_100g × 0.8, rounded          | FR-1.12 to 1.14   |
| T-5  | Edit a system food's calories after T-4                                   | Yesterday's Lunch total does not change                               | FR-1.14           |
| T-6  | Create a custom food with 100 kcal but 20 g protein, 20 g carbs, 10 g fat | A warning shows (macros add up to 250 kcal); saving still works       | FR-1.17           |
| T-7  | Sign in as user B and search user A's custom food name                    | Not found; a direct call to `/foods/:id` returns 404                  | FR-1.19, NFR-1.6  |
| T-8  | Log foods totalling 2,300 kcal against a 2,000 target                     | Shows "300 over" in a neutral colour, no warning words                | FR-1.26, NFR-1.13 |
| T-9  | Delete an entry, tap Undo within 5 s                                      | Entry is back with the same values                                    | FR-1.28           |
| T-10 | Try to log for 3 days from now                                            | Blocked with a clear message; API returns 422                         | FR-1.30           |
| T-11 | Open the add-food screen after logging 3 foods                            | Those 3 appear first under Recent with their last quantity            | FR-1.20           |
| T-12 | Turn on airplane mode, open yesterday                                     | Yesterday's entries show from the cache                               | NFR-1.4           |
| T-13 | Send `POST /entries` with kcal set to 10 by hand                          | Server ignores it and stores the calculated value                     | Section 5 rules   |
| T-14 | Time logging a recent food from Home                                      | 3 taps or fewer, under 10 seconds                                     | NFR-1.3           |

## 9. Out of scope and open questions

**Not in Phase 1**

| Feature                                       | Moves to                              |
| --------------------------------------------- | ------------------------------------- |
| Barcode scanning and photo-based food logging | Later, if a free data source is found |
| Recipes built from several foods              | Phase 1.5 or later                    |
| Water tracking                                | Phase 3 (Journey)                     |
| Daily check-in (energy, bloating, sleep)      | Phase 3                               |
| Any AI feature                                | Phases 4 and 5                        |
| Reminders and notifications                   | Phase 6                               |
| Urdu text and Roman Urdu search               | Phase 7                               |

**Open questions**

- [ ] Where do the nutrient values for the 150 Pakistani foods come from: USDA close matches, published Pakistani food composition tables, or team estimates from recipes?
- [ ] Who checks the seed food list for accuracy before launch, and how many foods per week can that person review?
- [ ] What are the standard serving weights for a plate, a bowl and a cup in Pakistani homes? Weigh a few at home to set them.
- [ ] Should the default meals stay fixed at 4, or can users rename them (e.g. "Sehri" and "Iftar" in Ramadan)?
- [ ] Which offline library: the React Query cache only, or a local database (expo-sqlite) for NFR-1.5?
