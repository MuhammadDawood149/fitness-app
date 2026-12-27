# EasyFit — Phase 6 SRS: Launch on Google Play

Dec 28, 2026 · @saim

## 1. Introduction

Phase 6 takes EasyFit from a test build on one phone to a public, free app on Google Play, with a production backend, working emails, reminders and an info website.

**Purpose.** This SRS lists everything that must be true before and at launch, including Google Play’s rules for new developer accounts, health apps and account deletion.

**Scope.** In scope: a separate production Supabase project, an email-sending service, the final sign-in return address, push reminders, the Next.js info website (download button, privacy policy, terms, account-deletion page), data export, crash reporting, in-app feedback, the Play Store listing and its forms, the closed test, and the production release. Out of scope: Urdu (Phase 7), iOS and desktop (Phase 8).

**Depends on.** Phases 0–5 built and passing their tests. The privacy policy and terms from Phase 0 (`docs/legal/`), updated for the AI coach in Phase 4.

**Costs in this phase.** Google Play’s one-time US$25 registration fee is the only payment. Everything else stays on free tiers.

**Priority labels.** Must = launch is blocked without it. Should = build if time allows. Could = can move later.

## 2. Functional requirements

Phase 6 has 18 requirements in 6 areas: 12 Must, 4 Should and 2 Could.

**2.1 Production setup**

| ID     | Requirement                                                                                                                             | Priority |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-6.1 | A separate production Supabase project (`easyfit-prod`) shall exist; migrations reach it only from `main`, after every CI check passes. | Must     |
| FR-6.2 | Production builds talk only to prod and development builds only to dev, through separate build profiles.                                | Must     |
| FR-6.3 | Release builds are signed, and every release increases the version number.                                                              | Must     |
| FR-6.4 | A weekly encrypted export of the production database is kept somewhere private (see open questions).                                    | Should   |

**2.2 Sign-in and email**

| ID     | Requirement                                                                                                                                                 | Priority |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-6.5 | Verification and password-reset emails are sent through a free-tier email service with EasyFit-branded wording, instead of Supabase’s built-in test mailer. | Must     |
| FR-6.6 | Email links and Google sign-in return to the app through the final app link, tested on a fresh install.                                                     | Must     |
| FR-6.7 | Google sign-in is set up for the production package name and signing key.                                                                                   | Must     |

**2.3 Reminders**

| ID      | Requirement                                                                                                                                                                                                     | Priority |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-6.8  | The app shall offer push reminders, asking permission at first use rather than at install: log meals, workout-day morning, evening check-in, and Monday summary. Each can be switched off and its time changed. | Must     |
| FR-6.9  | Reminders respect quiet hours (default 22:00–07:00) and never exceed 3 a day.                                                                                                                                   | Must     |
| FR-6.10 | A notification for new Phase 5 proposals, off by default.                                                                                                                                                       | Could    |

**2.4 Website**

| ID      | Requirement                                                                                                                      | Priority |
| ------- | -------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-6.11 | A Next.js website on Vercel’s free tier shall have a home page with the promise, features, screenshots and a Google Play button. | Must     |
| FR-6.12 | The website shall have privacy policy, terms, account deletion and contact pages.                                                | Must     |

**2.5 User data**

| ID      | Requirement                                                                                                                                   | Priority |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-6.13 | “Export my data” on the profile screen downloads all the user’s data as JSON and CSV files.                                                   | Should   |
| FR-6.14 | The website’s account-deletion page lets someone who no longer has the app sign in and delete their account, using the existing delete route. | Must     |

**2.6 Quality**

| ID      | Requirement                                                                                                             | Priority |
| ------- | ----------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-6.15 | Crashes and errors are reported to a free-tier crash-reporting service, with no personal or health data in the reports. | Must     |
| FR-6.16 | “Send feedback” in the app saves a short message for the team.                                                          | Should   |
| FR-6.17 | If the installed version is older than the minimum the backend supports, the app asks the user to update.               | Should   |
| FR-6.18 | Simple usage counts (daily users, features used) with no personal data, which users can turn off.                       | Could    |

## 3. Google Play requirements

A new personal developer account can’t publish straight to production: it must first run a closed test with at least 12 testers for 14 days in a row, and fill in the health, data safety and account-deletion forms.

| Requirement                 | What EasyFit must do                                                                                                                                                                                                                                           | Source                                                                                                                                                                                            |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registration                | Pay the one-time US$25 fee and verify identity; a government ID and a card in the developer’s own name may be asked for.                                                                                                                                       | [Play Console help](https://support.google.com/googleplay/android-developer/answer/6112435)                                                                                                       |
| Closed test                 | Personal accounts created after 13 Nov 2023 must run a closed test with at least 12 testers opted in continuously for the 14 days before applying for production access. It must be a closed test; developers report that internal and open tests don’t count. | [App testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)                                                                                               |
| Health apps declaration     | Every app on Play, including closed testing, completes the Health apps form under Policy → App content. EasyFit declares “Activity and fitness” and “Nutrition and weight management”.                                                                         | [Health apps declaration](https://support.google.com/googleplay/android-developer/answer/14738291), [Health apps policy](https://support.google.com/googleplay/android-developer/answer/13996823) |
| Privacy policy              | A privacy policy link in Play Console and inside the app (already in the sign-up screen and profile).                                                                                                                                                          | [Health apps policy](https://support.google.com/googleplay/android-developer/answer/13996823)                                                                                                     |
| Data safety form            | Lists what is collected (email, health and fitness data, app activity), that it is encrypted in transit, that it is not sold, and that the AI provider receives limited data.                                                                                  | [Account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)                                                                                          |
| Account deletion            | An in-app way to delete the account and its data (done in Phase 0), plus a web link where users can request deletion without reinstalling (FR-6.14).                                                                                                           | [Account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)                                                                                          |
| No misleading health claims | Store text and the app never claim to diagnose or treat anything; the “general guidance, not medical advice” notice stays.                                                                                                                                     | [Health apps policy](https://support.google.com/googleplay/android-developer/answer/13996823)                                                                                                     |

Checked against Play’s help pages on 28 Dec 2026. Play changes these rules often, so check each page again on the day the Play Console account is created.

**Tips for the closed test** (the first is from Play’s help page; the others are common advice from developers who went through it)

- Ask testers to stay opted in for the whole 14 days, because the count must not drop below 12.
- Testers must join through the Play testing link, not by installing an APK.
- Keep the 14-day build stable, then answer Play’s production-access questions with real detail about what testing found.

## 4. Data and API

Phase 6 adds 3 small tables and 5 routes; most of the work is configuration, not new data.

**Tables**

| Table               | Key fields                                                                                                                                | Notes                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `reminder_settings` | user\_id (key), meals\_on, meal\_times\[\], workout\_on, workout\_time, checkin\_on, checkin\_time, summary\_on, quiet\_start, quiet\_end | Times in the user’s local time                          |
| `push_tokens`       | id, user\_id, token, platform, updated\_at                                                                                                | Removed on sign-out and account deletion                |
| `feedback`          | id, user\_id, message, app\_version, created\_at                                                                                          | Message up to 1,000 characters; readable by admins only |

The app keeps the minimum supported version in a public config route, not in a table.

**Routes** (under `/api`)

| Method       | Path                   | Does                                               | Covers      |
| ------------ | ---------------------- | -------------------------------------------------- | ----------- |
| GET / PUT    | `/reminders/settings`  | Read or change reminder choices                    | FR-6.8, 6.9 |
| PUT / DELETE | `/push-tokens`         | Register or remove this phone’s push token         | FR-6.8      |
| GET          | `/export`              | All the user’s data as a ZIP of JSON and CSV files | FR-6.13     |
| POST         | `/feedback`            | Save feedback                                      | FR-6.16     |
| GET          | `/config` (no sign-in) | Minimum app version and maintenance notice         | FR-6.17     |

**Sending reminders.** Reminder times are worked out on the phone and scheduled as local notifications, so no server job needs to read every user’s data. Server push is only used for the Could item FR-6.10.

## 5. Non-functional requirements

At launch, strangers depend on the app, so stability, privacy and honest store text matter as much as features.

| ID      | Area       | Requirement                                                                                                                                                    | Priority |
| ------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| NFR-6.1 | Stability  | At least 99% of sessions in the closed test have no crash, as shown by the crash reports.                                                                      | Must     |
| NFR-6.2 | Separation | No production key or address exists in development builds, and no development key in production builds; a CI check scans the built config.                     | Must     |
| NFR-6.3 | Privacy    | Crash reports, usage counts and notifications never contain names, emails, weights, food or symptoms. Notification text is generic (“Time for your check-in”). | Must     |
| NFR-6.4 | Email      | Verification and reset emails arrive within 2 minutes and don’t land in spam in a Gmail test.                                                                  | Must     |
| NFR-6.5 | Website    | Every website page loads in under 2 seconds on 4G, works on a phone screen, and passes a basic accessibility check.                                            | Must     |
| NFR-6.6 | Calm       | No more than 3 reminders a day, none in quiet hours (FR-6.9).                                                                                                  | Must     |
| NFR-6.7 | Cost       | Everything except the US$25 Play fee stays on free tiers at 1,000 active users.                                                                                | Must     |
| NFR-6.8 | Rollback   | A bad release can be stopped with Play’s staged rollout and fixed with a new version within 48 hours.                                                          | Should   |
| NFR-6.9 | Store text | The listing makes no medical claims, and its screenshots show real app screens.                                                                                | Must     |

## 6. Launch steps in order

The closed test adds at least 14 days, so the Play account and testers should be lined up while the last features are still being built.

1. **Build** the Phase 6 features: production project, email service, app links, reminders, website, export, crash reporting.
2. **Update and publish** the privacy policy and terms on the website, covering the AI coach and reminders.
3. **Pick the final app name**, after checking Google Play for clashes (“EasyFit” is already used by several apps).
4. **Create the Play Console account**: pay US$25 and verify identity.
5. **Set up the app in Play Console**: store listing (short and full description, icon, feature graphic, phone screenshots), content rating, target audience (16 and over), Health apps declaration, Data safety form, privacy policy link, account-deletion link.
6. **Internal test** on your own phone and 2–3 friends to catch obvious problems quickly.
7. **Closed test**: invite at least 15 testers (a buffer above 12), for example from GDGoC and classmates, keep them opted in for 14 days, and collect their feedback.
8. **Apply for production access**, describing what the closed test found and fixed.
9. **Release to production** with a staged rollout (for example 20% of users first, then everyone).
10. **Watch closely for 2 weeks**: crashes daily, feedback, and the numbers for your resume (installs, weekly active users, how many users are still active after 4 weeks).

## 7. Acceptance tests

Phase 6 is done when the app is live on Google Play in production and all 14 tests below pass on the production build.

| Test  | Steps                                                 | Expected result                                                                       | Checks               |
| ----- | ----------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------- |
| T6-1  | Install the production build and sign up              | The account appears in the prod project, not dev                                      | FR-6.1, 6.2          |
| T6-2  | Scan the development and production builds’ config    | No cross-over of keys or addresses                                                    | NFR-6.2              |
| T6-3  | Sign up with a new Gmail address                      | Verification email arrives within 2 minutes, in the inbox, and its link opens the app | FR-6.5, 6.6, NFR-6.4 |
| T6-4  | Reset a password from a fresh install                 | The reset link opens the app and works                                                | FR-6.6               |
| T6-5  | Sign in with Google on the production build           | Works and returns to the app                                                          | FR-6.7               |
| T6-6  | Turn on all reminders with one set inside quiet hours | No reminder in quiet hours; never more than 3 a day                                   | FR-6.9, NFR-6.6      |
| T6-7  | Look at a reminder on the lock screen                 | Generic text with no health details                                                   | NFR-6.3              |
| T6-8  | Open every website page on a phone                    | Each loads in under 2 seconds and the Play button works                               | FR-6.11, NFR-6.5     |
| T6-9  | Without the app, request deletion through the website | The account and all data are deleted                                                  | FR-6.14              |
| T6-10 | Export my data                                        | The ZIP holds every table’s rows for that user and nobody else’s                      | FR-6.13              |
| T6-11 | Force a crash in a test build                         | The report arrives with no personal or health data                                    | FR-6.15, NFR-6.3     |
| T6-12 | Set the minimum version above the installed one       | The app asks to update                                                                | FR-6.17              |
| T6-13 | Complete the closed test                              | 12 or more testers opted in for 14 days; production access granted                    | Section 3            |
| T6-14 | Release to production                                 | Live on Play with a staged rollout; crash-free sessions at 99% or more in week 1      | NFR-6.1, 6.8         |

## 8. Out of scope, open questions and sources

**Not in Phase 6**

| Feature                                           | Moves to                     |
| ------------------------------------------------- | ---------------------------- |
| Urdu app and store listing                        | Phase 7                      |
| iOS and desktop apps                              | Phase 8                      |
| A custom domain for the website (e.g. easyfit.pk) | Later; costs money each year |
| Paid features or ads                              | Not planned                  |

**Open questions**

- [ ] Final app name and icon, after the Play name check.
- [ ] Which free email service and which free crash-reporting service? Compare their current free limits when Phase 6 starts.
- [ ] Where should the weekly encrypted backup live (FR-6.4) without paying and without putting health data somewhere unsafe?
- [ ] Should the website offer a direct APK download as well as the Play link? It is simpler for some users but bypasses Play’s updates.
- [ ] Who are the 15 closed-test testers, and who reminds them to stay opted in?

**Sources** (checked 28 Dec 2026)

- [App testing requirements for new personal developer accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Provide information for the Health apps declaration form](https://support.google.com/googleplay/android-developer/answer/14738291)
- [Health apps policy and categories](https://support.google.com/googleplay/android-developer/answer/13996823)
- [Understanding Google Play’s app account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)
- [Create and set up your Play Console developer account](https://support.google.com/googleplay/android-developer/answer/6112435)
