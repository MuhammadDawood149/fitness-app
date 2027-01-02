# EasyFit Phase 6 – acceptance report

Checked on 2 January 2027 against [phase-6.md](phase-6.md) and the Phase 6 part of [later-phases-decisions.md](later-phases-decisions.md).

**Result: everything that code can do is built. Phase 6 is not accepted yet, because the app is not on Google Play.**

What is missing needs accounts that only the owner can make: a production project, Sentry, Brevo, Vercel and Google Play. The steps are in [the launch guide](../launch/guide.md).

**How to read this:**

- **App** means `apps/mobile/src/__tests__/launch.test.tsx` and `crash-reports.test.tsx`.
- **API** means `supabase/functions/api/src/routes/launch.test.ts` and `account-website.test.ts`.
- **API (real stack)** means `supabase/functions/api/integration/api.itest.ts`, against a local Supabase stack in CI.
- **DB** means `supabase/tests/database/`, against the real migrations.
- **Build check** means `apps/mobile/scripts/check-build.test.mjs`. The same check runs before every real build.
- **Automated** means the tests pass, but the step on a phone with the production build is still open.

## Acceptance tests (section 7)

| Test  | What it proves                                | Result    | Evidence or what is missing                                                                                       |
| ----- | --------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------- |
| T6-1  | The production build uses the production data | Waiting   | Needs the production project.                                                                                     |
| T6-2  | Test and production settings never mix        | Automated | Build check: "T6-2".                                                                                              |
| T6-3  | The sign-up email arrives and opens the app   | Waiting   | Needs Brevo. The link itself works with the test project.                                                         |
| T6-4  | The reset link opens the app                  | Waiting   | Needs Brevo.                                                                                                      |
| T6-5  | Google sign-in on the production build        | Waiting   | Needs the production project and Google Play's signing key.                                                       |
| T6-6  | Quiet hours, and never more than 3 a day      | Automated | App: both "T6-6" tests.                                                                                           |
| T6-7  | Nothing about health on the lock screen       | Automated | App: "FR-6.8", which checks the text of the reminder.                                                             |
| T6-8  | The website is fast and the Play button works | Waiting   | Built, needs Vercel. The button says "Coming soon" until the app is on Google Play.                               |
| T6-9  | Delete an account on the website              | Automated | API: `account-website.test.ts`. Website: "FR-6.14". Not tried in a browser against a real backend.                |
| T6-10 | The export has everything, and only your own  | Automated | DB: "T6-10" (it fails when a new table is forgotten). API (real stack): "T6-10". App: "export".                   |
| T6-11 | A crash report has no personal data           | Automated | App: "T6-11". Sending one needs Sentry: then "Crash the app" on the 3D body test screen of a test build sends it. |
| T6-12 | An old version asks to update                 | Automated | App: "T6-12".                                                                                                     |
| T6-13 | 12 testers for 14 days                        | Waiting   | Needs Google Play and testers.                                                                                    |
| T6-14 | Live on Google Play                           | Waiting   | Needs T6-13.                                                                                                      |

## Functional requirements (section 2)

| ID      | Result        | Evidence                                                                                               |
| ------- | ------------- | ------------------------------------------------------------------------------------------------------ |
| FR-6.1  | Prepared      | `.github/workflows/production.yml` starts to work when the production project exists (P6-D-14).        |
| FR-6.2  | Pass          | T6-2.                                                                                                  |
| FR-6.3  | Prepared      | `eas.json`: the store build is signed by Expo and raises its number each time. No such build made yet. |
| FR-6.4  | Prepared      | `docs/launch/backup.yml`, for a private repository (P6-D-11). Never run.                               |
| FR-6.5  | Prepared      | `supabase/templates`. Needs Brevo (P6-D-15).                                                           |
| FR-6.6  | Waiting       | T6-3, T6-4.                                                                                            |
| FR-6.7  | Waiting       | T6-5.                                                                                                  |
| FR-6.8  | Pass          | App: "FR-6.8".                                                                                         |
| FR-6.9  | Pass          | T6-6.                                                                                                  |
| FR-6.10 | **Not built** | Could. It would need a server that sends messages (P6-D-4).                                            |
| FR-6.11 | Prepared      | `apps/web`. Needs Vercel.                                                                              |
| FR-6.12 | Prepared      | The same. Website: "FR-6.12".                                                                          |
| FR-6.13 | Pass          | T6-10.                                                                                                 |
| FR-6.14 | Pass          | T6-9.                                                                                                  |
| FR-6.15 | Prepared      | T6-11. Needs Sentry (P6-D-12).                                                                         |
| FR-6.16 | Pass          | App and API: "FR-6.16".                                                                                |
| FR-6.17 | Pass          | T6-12. API: "FR-6.17".                                                                                 |
| FR-6.18 | **Not built** | Could. Google Play shows installs and active users (P6-D-16).                                          |

## Non-functional requirements (section 5)

| ID      | Result    | Evidence                                                                                       |
| ------- | --------- | ---------------------------------------------------------------------------------------------- |
| NFR-6.1 | Waiting   | Measured during the closed test.                                                               |
| NFR-6.2 | Pass      | T6-2.                                                                                          |
| NFR-6.3 | Automated | T6-7, T6-11.                                                                                   |
| NFR-6.4 | Waiting   | Needs Brevo.                                                                                   |
| NFR-6.5 | Waiting   | Measured when the website is online. It is only plain files, without a server.                 |
| NFR-6.6 | Pass      | T6-6.                                                                                          |
| NFR-6.7 | Open      | The free limits of each service must be checked on the day its account is made.                |
| NFR-6.8 | Prepared  | Steps in the launch guide, section 4.                                                          |
| NFR-6.9 | Automated | `docs/launch/store-listing.md` makes no medical claims. Someone else should read it once more. |

## Left for a person

1. Everything marked "Waiting", with the launch guide.
2. Try the swipe buttons, reminders, export and feedback on a real phone.
3. Read the store text and the answers for Google's forms. They describe the app of today.
