# Phase 1 – decisions

Decisions made after reviewing the Phase 1 SRS (`docs/srs/phase-1.md`). Where this file and the
SRS disagree, this file wins. Phase 0's decisions (`phase-0-decisions.md`) still apply.

## Database

- P1-D-1 (FR-1.14, FR-1.27): A log entry also stores the food's values per 100 g. Without them, changing the amount of an old entry would have to use the food's newer numbers, or fail if the food was deleted. Changing an entry's amount always uses its own stored copy.
- P1-D-2 (FR-1.28): A deleted entry is marked with `deleted_at` and hidden everywhere, so it can be restored. The app offers Undo for 5 seconds; the backend accepts it for 10 minutes, so a slow connection doesn't lose the entry. Entries deleted more than a day ago are removed for good the next time the user deletes something.
- P1-D-3 (FR-1.8): Search uses `pg_trgm`'s word similarity, but without the trigram index the SRS suggests. A search only looks at the system foods and the user's own foods (a few hundred rows, found by an index on the owner), so a trigram index would cost space and never be used.
- P1-D-4 (FR-1.3, FR-1.16, D-36): A food and its servings are saved together by one database function, `save_food`, so a food can never be left without a serving. It runs as the signed-in user, so RLS still applies.
- P1-D-5 (FR-1.12): Quantity is empty when the user types grams directly. The total weight of an entry is at most 5,000 g, also when it comes from a serving × a quantity.
- P1-D-6 (NFR-1.6): Users may delete rows in the food tables (their own foods, entries and favourites). Phase 0's tables still can't be deleted from.
- P1-D-7 (FR-1.6): An admin is a user whose `app_metadata` has `"role": "admin"`, set by hand in the Supabase dashboard. A user can't change `app_metadata`. The database checks it too, not only the backend. The role is in the sign-in token, so it takes effect after signing in again.

## Numbers and dates

- P1-D-8 (NFR-1.12): Each entry is rounded when it is saved (whole kcal, macros to 0.1 g), and totals add the rounded entries. So the numbers on the screen always add up.
- P1-D-9 (FR-1.13): The nutrient maths is one function in `packages/shared`. The app uses it for the preview and the backend for the saved values, so they can't differ. The backend never accepts nutrient values from the app (T-13).
- P1-D-10 (section 0, FR-1.23): A day before the user's first target shows that first target, instead of nothing.
- P1-D-11 (FR-1.30): "Tomorrow" is the latest day that can be logged. A later date gets 422 `DATE_TOO_FAR`. There is no limit on past days.

## API

- P1-D-12 (NFR-1.5): The phone makes the id of a new entry. Sending the same entry twice then saves it once, which the offline queue needs.
- P1-D-13 (FR-1.22): Copying a meal copies the stored values of the entries, so it also works for foods that were deleted since.
- P1-D-14 (FR-1.6): The admin routes are `POST /admin/foods` and `PATCH /admin/foods/:id`. The SRS left out the `:id`.
- P1-D-15 (FR-1.17): The 15% check is in `packages/shared` and is only shown by the app. The backend never refuses a food because of it.
- P1-D-16 (FR-1.16): Nutrients are stored and sent per 100 g. The app lets the user type them for one serving and converts them.
- P1-D-17 (NFR-1.9): Supabase's free plan includes 500,000 backend calls a month, which is about 16 a day for 1,000 daily users. So the app waits for the user to stop typing before it searches, and keeps answers in its cache.

## Content and offline

- P1-D-18 (FR-1.1, FR-1.4): Single ingredients use values from USDA FoodData Central (public domain), with its food number as the source. Pakistani dishes are calculated from a written home recipe and those ingredient values, and are always marked as estimates.
- P1-D-19 (FR-1.3): Serving weights for a plate, bowl and cup are team estimates until someone weighs them at home.
- P1-D-20 (NFR-1.4, NFR-1.5): SecureStore holds small values only. Eight days of food, and later whole workouts, go in an encrypted on-phone database (`expo-sqlite` with SQLCipher, its key in SecureStore). It needs a real build, not Expo Go, and the app must refuse to save there if the encryption is missing.
- P1-D-21 (section 9): The four meals have fixed names in Phase 1.

## Known limitation

- P1-D-22 (T-13, D-29): A technical user could write their own log entries straight to the database with wrong numbers. It only affects their own data.

## Added while building

- P1-D-23 (section 7): The "My foods" tab needs a list of the user's own foods, which no route gave. `GET /foods/mine` was added.
- P1-D-24 (NFR-1.9): Food entries will fill most of the free 500 MB. At about 12 entries a day, 1,000 daily users write around 4 million rows a year, which may not fit. The size is checked before launch and again each month after it.
- P1-D-25 (FR-1.1, section 7): The food list and the recipes are in `supabase/food-list/foods.txt`, one line per food. `build.mjs` calculates the numbers and writes the migration. After the migration has run, changes go through the admin routes or a new migration.
- P1-D-26 (FR-1.4): Where USDA has no such food (paneer, gur, tinda, methi leaves), the closest one is used and the food is marked as an estimate.
- P1-D-27 (FR-1.4): The recipes are the team's own and nobody has checked them yet. Before launch, someone who cooks these dishes should read `foods.txt` (the SRS's open question 2).
- P1-D-28 (NFR-1.3, FR-1.15): In the lists, "+" logs the amount shown in the row at once and the screen stays open for the next food. A tap on the row opens the food, to choose another amount.
- P1-D-29 (FR-1.29): The calendar is the app's own code, so no new package and no new test build are needed.
- P1-D-30 (P1-D-17): After adding, changing or deleting an entry, the app updates the day it already has instead of loading it again.
- P1-D-31 (FR-1.18, FR-1.27): If the food of an entry was deleted, the entry can still be changed, in grams.
- P1-D-32 (NFR-1.5): Adding food works without internet. So does changing or deleting a food that is still waiting to be sent. Everything else (custom foods, favourites, copying a meal, changing older entries) needs internet.
- P1-D-33 (NFR-1.4): Today and the 7 days before it are loaded once and kept on the phone, with the recent, favourite and own foods. Older copies are deleted.
- P1-D-34 (NFR-1.5): On sign-out the saved days are deleted, but foods that weren't sent yet stay encrypted on the phone until the same user signs in again. Deleting the account deletes both.
- P1-D-35 (NFR-1.5): If the backend refuses a waiting food, for example because the food was deleted, Home says so. It is never dropped silently.
- P1-D-36 (NFR-1.5): A request without an answer counts as offline after 15 seconds, or 6 seconds when adding food.
- P1-D-37 (P1-D-20): If the encrypted database can't be opened with the key on the phone, it is replaced by an empty one, because nobody can read it any more.
- P1-D-38 (NFR-1.1, NFR-1.9, FR-1.7 to FR-1.9): The app keeps the system food list on the phone and searches it there, together with the user's own foods. It shows results with each letter, also without internet. The rules are the same as in `search_foods`, and an API test compares the two. The backend searches only while the phone has no list yet, for example right after installing.
- P1-D-39 (FR-1.6): `GET /foods/system?version=` was added. It sends the whole list with a version, or only the version if the phone already has it. The app asks once a day, so a system food that an admin changes or hides can stay as it was on a phone for a day. It also keeps this list encrypted with the other saved foods, and deletes it on sign-out.
