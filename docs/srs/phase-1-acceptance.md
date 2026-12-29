# EasyFit Phase 1 – acceptance report

Checked on 29 December 2026 against [phase-1.md](phase-1.md) and [phase-1-decisions.md](phase-1-decisions.md).

**Result: Phase 1 is built but not accepted yet.**

- All 30 functional requirements are built and covered by automated tests that run in CI.
- Search was too slow at first (NFR-1.1). It now runs on the phone and is fast in tests, but has not been timed on a real phone.
- One Must requirement is not proven: staying inside the free plan with 1,000 users (NFR-1.9).
- The SRS says all 14 tests must pass on a real Android phone (section 8). None has been done on a phone yet. The list is at the end.

**How to read this:**

- **App** means Jest tests in `apps/mobile/src/__tests__/`. They run the real screens and navigation, with Supabase and the backend replaced by stand-ins.
- **API** means Vitest tests in `supabase/functions/api/src/routes/`. They run the real routes against an in-memory store.
- **API (real stack)** means `supabase/functions/api/integration/api.itest.ts`. It runs the real routes against a local Supabase stack in CI.
- **DB** means pgTAP tests in `supabase/tests/database/`. They run against the real migrations, including the real food list.
- **Shared** means Vitest tests in `packages/shared/src/`.
- **Automated** means the tests pass, but the step on a phone is still open.

## Acceptance tests (section 8)

| Test | What it proves                                               | Result                | Evidence                                                                                                                                 |
| ---- | ------------------------------------------------------------ | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| T-1  | "roti" finds the chapati                                     | Automated             | DB `06_system_foods.test.sql`: "T-1: roti". API (real stack): "Phase 1 T-1, T-2, T-3" checks the serving and calories in the answer.     |
| T-2  | "biriyani" and "bryani" find chicken biryani in the top 3    | Automated             | DB `06_system_foods.test.sql`: "T-2: biriyani" and "T-2: bryani", with the real food list.                                               |
| T-3  | An unknown food can be created, with its name filled in      | Automated             | App `food.test.tsx`: "T-3: offers to create a food that was not found".                                                                  |
| T-4  | 2 rotis of 40 g are 80 g, with the right calories            | Automated             | Shared `nutrition.test.ts`: "T-4". API (real stack) stores 80 g and 238 kcal.                                                            |
| T-5  | Changing a food doesn't change past days                     | Automated             | API (real stack): "Phase 1 T-5". API `entries.test.ts`: "T-5".                                                                           |
| T-6  | A custom food with odd calories gets a remark but is saved   | Automated             | App `food.test.tsx`: "T-6". API `foods.test.ts`: "T-6".                                                                                  |
| T-7  | User B can't find or open user A's food                      | Automated             | API (real stack): "Phase 1 T-7". API `foods.test.ts`: "T-7". DB `05_food.test.sql`.                                                      |
| T-8  | Going over shows a plain number                              | Automated             | App `food.test.tsx`: "T-8" shows 300 over, with no alert.                                                                                |
| T-9  | Undo brings a deleted entry back                             | Automated             | App `food.test.tsx`: "T-9". API `entries.test.ts`: "T-9". API (real stack): "Phase 1 T-9, T-11".                                         |
| T-10 | Food can't be logged for 3 days from now                     | Automated             | App: "T-10", where the next-day button stops at tomorrow. The calendar does too, seen in a browser. API `entries.test.ts`: "T-10" (422). |
| T-11 | Recent foods show the last amount                            | Automated             | API `entries.test.ts`: "T-11". API (real stack): "Phase 1 T-9, T-11". App: "T-11, T-14".                                                 |
| T-12 | Yesterday can be read in airplane mode                       | Automated             | App `offline.test.tsx`: "T-12". The test database is real SQLite but without encryption.                                                 |
| T-13 | The backend ignores calories sent by hand                    | Automated             | API `entries.test.ts`: "T-13: ignores nutrients sent by the app".                                                                        |
| T-14 | A recent food is logged in 3 taps or fewer, under 10 seconds | Automated (taps only) | App `food.test.tsx`: "T-11, T-14" needs 2 taps. The time has not been measured.                                                          |

## Functional requirements (section 3)

"Pass" means the automated tests pass.

| ID      | Result | Evidence                                                                                                                                                                               |
| ------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-1.1  | Pass   | The list has 436 foods, 232 of them Pakistani. DB `06_system_foods.test.sql` checks the total of at least 300. Nobody has checked the recipes yet (P1-D-27).                           |
| FR-1.2  | Pass   | DB `05_food.test.sql` (limits on the values). API `foods.test.ts`: "sends every field the shared schema promises".                                                                     |
| FR-1.3  | Pass   | DB `06_system_foods.test.sql`: every food has exactly one default serving. The weights are estimates (P1-D-19).                                                                        |
| FR-1.4  | Pass   | DB `06_system_foods.test.sql`: a food without a USDA number is marked as an estimate. App: the search test sees the "Estimated" tag.                                                   |
| FR-1.5  | Pass   | DB `05_food.test.sql`: "search uses other names"; `06_system_foods.test.sql`: "anda" and "kela".                                                                                       |
| FR-1.6  | Pass   | API (real stack): "only an admin can add a system food". DB: only admins change or hide system foods. There is no admin screen; the routes are used directly.                          |
| FR-1.7  | Pass   | App `offline.test.tsx`: "finds foods at once, without asking the backend". App `food.test.tsx`: "searches once the user stops typing, from 2 letters" (before the phone has the list). |
| FR-1.8  | Pass   | T-2. App `food-search.test.ts` repeats the database's search tests on the phone's search. API (real stack): "searches on the phone like the database does" compares both for 33 texts. |
| FR-1.9  | Pass   | App `offline.test.tsx`: "puts the user's own foods first". DB `05_food.test.sql`: "the user's own food comes first". App: rows show the serving and its calories.                      |
| FR-1.10 | Pass   | T-3.                                                                                                                                                                                   |
| FR-1.11 | Pass   | App `food.test.tsx`: foods are added to Lunch and Dinner of the chosen day.                                                                                                            |
| FR-1.12 | Pass   | Shared `food.test.ts` (0.25 to 20 in steps of 0.25, or grams). App: "does not accept … plates".                                                                                        |
| FR-1.13 | Pass   | App: "shows the numbers for the chosen amount before saving".                                                                                                                          |
| FR-1.14 | Pass   | T-5.                                                                                                                                                                                   |
| FR-1.15 | Pass   | App: "T-11, T-14" stays on the add-food screen after adding.                                                                                                                           |
| FR-1.16 | Pass   | App: "T-6" and "says what is missing or impossible". API (real stack): "custom foods: create, change, favourite, copy a meal".                                                         |
| FR-1.17 | Pass   | T-6. Shared `nutrition.test.ts`.                                                                                                                                                       |
| FR-1.18 | Pass   | App: "edits and deletes your own food" and "keeps the amount of an entry whose food was deleted". API `entries.test.ts`: "still works after the food was deleted".                     |
| FR-1.19 | Pass   | T-7.                                                                                                                                                                                   |
| FR-1.20 | Pass   | T-11. The route returns 20 foods unless asked for another number.                                                                                                                      |
| FR-1.21 | Pass   | App: "adds and removes a favourite" and "has tabs for favourites and my foods". API `foods.test.ts`: "adds once, lists and removes".                                                   |
| FR-1.22 | Pass   | App: "copies a meal from the day before". API `entries.test.ts`: "copies one meal from another day".                                                                                   |
| FR-1.23 | Pass   | App: "shows eaten, target and left" and "uses the target of that day for a past day".                                                                                                  |
| FR-1.24 | Pass   | Same test: "Protein: 26.6 of 112 grams". The bars were looked at in a browser.                                                                                                         |
| FR-1.25 | Pass   | Same test. API `entries.test.ts`: "groups entries by meal, with subtotals, totals and the target".                                                                                     |
| FR-1.26 | Pass   | T-8. The colour was looked at in a browser: the same green and black as below the target.                                                                                              |
| FR-1.27 | Pass   | App and API: "changes the amount and the meal".                                                                                                                                        |
| FR-1.28 | Pass   | T-9. App: "offers Undo for 5 seconds".                                                                                                                                                 |
| FR-1.29 | Pass   | App: "T-10" (arrows) and "jumps to any date with the calendar".                                                                                                                        |
| FR-1.30 | Pass   | T-10.                                                                                                                                                                                  |

## Non-functional requirements (section 6)

| ID       | Result         | Evidence                                                                                                                                                                                                                                                             |
| -------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-1.1  | Automated      | See "Search speed" below. Not timed on a phone.                                                                                                                                                                                                                      |
| NFR-1.2  | Automated      | App `offline.test.tsx`: "shows the saved day before the backend answers". Not timed on a phone.                                                                                                                                                                      |
| NFR-1.3  | Pass           | T-14: 2 taps.                                                                                                                                                                                                                                                        |
| NFR-1.4  | Automated      | T-12. The encryption needs a new build on a phone.                                                                                                                                                                                                                   |
| NFR-1.5  | Automated      | App `offline.test.tsx`, "adding": sent once after reconnecting, kept when the app is closed, never sent for another user. API: "saves an entry once when it is sent twice".                                                                                          |
| NFR-1.6  | Pass           | T-7. DB `05_food.test.sql`: user B can't read or change user A's foods, entries and favourites.                                                                                                                                                                      |
| NFR-1.7  | Pass           | App `phase-0-rules.test.tsx`: "the app code never mentions the service-role key".                                                                                                                                                                                    |
| NFR-1.8  | Pass           | The app has two addresses, Supabase and the backend, and both start with https.                                                                                                                                                                                      |
| NFR-1.9  | **Not proven** | See "The free plan" below.                                                                                                                                                                                                                                           |
| NFR-1.10 | Automated      | Buttons use the 48 dp size, and calendar days are 48 dp high and about 49 dp wide on a 360 dp screen. Icon buttons can't be made without a label. App `phase-0-rules.test.tsx` checks the labels of text fields. Large text and a screen reader have not been tried. |
| NFR-1.11 | Pass           | The lint rule against typed-in text covers `src/app` and `src/food`, and runs in CI.                                                                                                                                                                                 |
| NFR-1.12 | Pass           | Shared `nutrition.test.ts`: "adds the rounded numbers exactly". P1-D-8.                                                                                                                                                                                              |
| NFR-1.13 | Pass           | App `phase-0-rules.test.tsx`: no screen text uses words like "bad", "cheat" or "failed".                                                                                                                                                                             |
| NFR-1.14 | Pass           | Shared `nutrition.test.ts` and `food.test.ts`; API `entries.test.ts` and `today.test.ts`. All run on every push.                                                                                                                                                     |

## Open problems

### Search speed (NFR-1.1)

The limit is 500 ms after the user stops typing. The first version asked the backend for every search. Measured from a laptop against the live dev backend, the wait after typing (300 ms) and the sign-in check (220 to 520 ms) already took longer than that.

Now the phone keeps the list of 436 foods and searches it itself (P1-D-38). On a laptop, one search takes about 1 ms, and the slowest of 100 took 22 ms. A cheap phone is slower, but there is a lot of room. It must still be checked on a phone.

Right after installing, the phone gets the list first. Until it has arrived, searches go to the backend and can take longer than 500 ms.

### The free plan (NFR-1.9)

Nothing has been measured with real users. These are estimates:

- **Backend calls:** a user who logs 12 foods a day makes about 25 calls: 12 to save them, and the rest for opening the app, the lists and searches. With 1,000 such users a day that is about 750,000 a month, and the free plan includes 500,000. It would be enough for roughly 650 daily users. Users who log less, or not every day, count for less.
- **Database size:** the 500 MB may not hold a full year of entries for 1,000 daily users (P1-D-24).

Searching on the phone removes nearly all search calls and adds one call a day to check the list. That doesn't solve it: saving 12 foods a day for 1,000 users is already 360,000 calls a month. The numbers must be checked before launch and each month after it.

### Before launch

- Someone who cooks these dishes should read the recipes in `supabase/food-list/foods.txt` (P1-D-27).
- A plate, bowl and cup should be weighed at home (P1-D-19).

## Still to do on a phone

This needs a new build, because the encrypted database was added after the last one.

1. Do T-1 to T-4, T-6, T-8 to T-12 and T-14 as written in section 8. For T-14, use a stopwatch.
2. T-5, T-7 and T-13 check the backend and are covered by the tests on the real stack. For the phone part of T-7, sign in as a second user and search for the first user's custom food.
3. Offline adding (NFR-1.5): in airplane mode add a food, close the app, open it again and turn airplane mode off. The food must appear once, without "Waiting for internet".
4. Search speed (NFR-1.1): results must show with each letter, on mobile data and in airplane mode.
5. Accessibility (NFR-1.10): set the phone's text to the largest size and look at every food screen, then try Home with TalkBack.

The food screens were looked at in a browser at 360 x 740 with made-up data (29 December 2026). Android uses other fonts and has a keyboard, so this doesn't replace the phone.
