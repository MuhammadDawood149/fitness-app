# EasyFit — Phase 8 SRS: iOS and desktop

Dec 28, 2026 · @saim

## 1. Introduction

Phase 8 brings EasyFit to iPhone, the web and desktop computers from the same codebase. The backend, database and rules stay exactly as they are; only new app builds and a few platform rules are added.

**Purpose.** This SRS defines what each new platform needs, Apple’s App Store rules for sign-in, and how to build for iPhone without owning a Mac.

**Scope.** In scope: an iOS app on the App Store with Sign in with Apple; a web version of the app; a desktop app for Windows and macOS; and layouts for larger screens. Out of scope: Apple Watch and Apple Health integration.

**Depends on.** Phases 0–7. Phase 0 kept the business logic separate from the screens, so the same React Native code runs on iPhone, and on the web through React Native for Web.

**Correction to the earlier plan.** The earlier phase list said iOS needs a Mac. It doesn’t: Expo’s cloud build service compiles and signs iOS apps on its own Macs. A real iPhone is still needed for proper testing (section 3).

**Costs in this phase.** The Apple Developer Program costs US$99 a year (section 3). The web and desktop versions can stay free, apart from optional code signing (section 4).

**Priority labels.** Must = this phase is not done without it. Should = build if time allows. Could = can move later.

## 2. Functional requirements

Phase 8 has 13 requirements in 4 areas: 8 Must, 4 Should and 1 Could.

**2.1 iPhone**

| ID     | Requirement                                                                                                              | Priority |
| ------ | ------------------------------------------------------------------------------------------------------------------------ | -------- |
| FR-8.1 | The iOS app shall have every feature from Phases 0–7, including Urdu right-to-left.                                      | Must     |
| FR-8.2 | Sign in with Apple shall be offered next to Google and email, and work with Apple’s “Hide My Email” relay addresses.     | Must     |
| FR-8.3 | Deleting the account on iOS also revokes the user’s Sign in with Apple link.                                             | Must     |
| FR-8.4 | Notification permission is asked at first use, the same as on Android.                                                   | Must     |
| FR-8.5 | App Store Connect’s privacy section and the app’s privacy manifest list the same data as Google Play’s Data safety form. | Must     |
| FR-8.6 | Before release, the app is tested through TestFlight by at least 5 testers.                                              | Should   |

**2.2 Web**

| ID     | Requirement                                                                                                                    | Priority |
| ------ | ------------------------------------------------------------------------------------------------------------------------------ | -------- |
| FR-8.7 | A web version of the app, built from the same code, shall run on the free Vercel hosting with Google, email and Apple sign-in. | Must     |
| FR-8.8 | On screens 1,024 px or wider, layouts use two columns (for example, the day view next to Add food).                            | Should   |
| FR-8.9 | Every action can be done with the keyboard; Enter confirms a set or a food.                                                    | Could    |

**2.3 Desktop**

| ID      | Requirement                                                                                                                                   | Priority |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-8.10 | A desktop app for Windows and macOS shall wrap the web version (section 4), with its own window and icon, and handle sign-in links correctly. | Should   |
| FR-8.11 | Web and desktop show which features are phone-only (progress photos, reminders) with a short note.                                            | Must     |

**2.4 Sync**

| ID      | Requirement                                                                                                                        | Priority |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-8.12 | The same account shows the same data on every device, refreshed within 10 seconds of a change when the app comes back into focus.  | Must     |
| FR-8.13 | Offline, web and desktop show the last loaded data read-only; saving needs a connection (only the phone apps queue offline edits). | Should   |

## 3. Apple requirements and building without a Mac

The iOS app can be built, signed and submitted from a Windows laptop through Expo’s cloud service; the US$99 yearly Apple membership and a real iPhone for testing are the two things that can’t be avoided.

| Topic                          | What it means for EasyFit                                                                                                                                                            | Source                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Apple Developer Program        | US$99 per membership year, shown in local currency at enrolment. Enrolling needs an Apple Account with two-factor sign-in and the legal age of majority.                             | [Apple enrolment](https://developer.apple.com/programs/enroll/), [Account help](https://developer.apple.com/support/enrollment/) |
| Login services (guideline 4.8) | An app that offers Google sign-in must also offer an equivalent private sign-in option. Apple’s reviewers state that Sign in with Apple meets the rule, so EasyFit adds it (FR-8.2). | [Developer forum, App Review reply](https://developer.apple.com/forums/thread/765145)                                            |
| Building without a Mac         | Expo’s cloud build compiles and signs the iOS app on Expo’s Macs, so `eas build --platform ios` works from Windows.                                                                  | [Expo: work without a Mac](https://docs.expo.dev/eas/simulators/how-to/work-without-a-mac/)                                      |
| Testing without a Mac          | The iOS Simulator only runs on macOS. Without a Mac, test on a real iPhone through TestFlight, or with Expo’s cloud simulator where available.                                       | [Expo: test an iOS app without a Mac](https://expo.dev/articles/testing-and-previewing/test-ios-app-without-mac)                 |
| Free build limits              | Expo’s free plan includes a limited number of iOS builds each month, so iOS builds should be saved for real releases.                                                                | [Expo pricing](https://expo.dev/pricing)                                                                                         |

Checked on 28 Dec 2026. Apple’s guidelines change, so read guideline 4.8 and the enrolment page again before submitting.

**Order of work for iOS**

1. Enrol in the Apple Developer Program (US$99).
2. Add Sign in with Apple to Supabase Auth and the app.
3. Build with Expo’s cloud service and upload to TestFlight.
4. Test on real iPhones (FR-8.6), borrowing them from friends if needed.
5. Fill in App Store Connect: listing, screenshots, privacy section, age rating.
6. Submit for review, answer any reviewer questions, then release.

## 4. Desktop approach

Start with an installable web app (a PWA), which costs nothing and needs no extra code; add a packaged desktop app with Tauri only if users ask for one.

| Option                        | How it works                                                                                  | Good                                   | Bad                                                                     |
| ----------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------- |
| **Installable web app (PWA)** | The web version (FR-8.7) can be installed from Chrome or Edge and opens in its own window     | Free, no extra code, updates instantly | No store listing; Safari support on macOS is more limited               |
| **Tauri wrapper**             | Packages the web version into a small Windows and macOS app using the system’s own web engine | Small download, feels like a real app  | Needs the Rust toolchain to build; unsigned apps show security warnings |
| Electron wrapper              | Packages the web version with its own copy of Chrome                                          | Familiar JavaScript tooling            | Very large download for what it adds                                    |

**Plan**

1. Ship the web version (FR-8.7) and make it installable as a PWA. This covers desktop use for most people.
2. If users ask for a downloadable app, wrap the same web build with Tauri for Windows and macOS (FR-8.10).
3. Code signing: on macOS, apps are signed and notarised with the Apple membership from section 3. On Windows, an unsigned app shows a SmartScreen warning; signing needs a paid certificate, so it stays an open question.

Phone-only features (progress photos, reminders) are hidden on web and desktop, with a note (FR-8.11).

## 5. Data and API

Phase 8 adds no tables and no routes; the backend already serves any app that signs in, so the work is sign-in setup and platform checks.

| Change                            | Where                                                                                         | Why                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Apple added as a sign-in provider | Supabase Auth settings, plus the Apple service ID and key as secrets                          | FR-8.2                                                                  |
| Revoke Apple link on deletion     | `DELETE /api/account` calls Apple’s revoke step when the user signed in with Apple            | FR-8.3                                                                  |
| Allowed return addresses          | The web app’s address and the desktop app’s link scheme added to Supabase Auth’s allowed list | FR-8.7, 8.10                                                            |
| Platform flag in requests         | The app sends `ios`, `android`, `web` or `desktop` with each request                          | Error reports and minimum-version checks per platform (Phase 6 FR-6.17) |
| Push tokens                       | `push_tokens.platform` accepts `ios`                                                          | FR-8.4                                                                  |
| Web security                      | Allow web requests to the API only from EasyFit’s own web address                             | FR-8.7                                                                  |

The Apple key and IDs are stored only as secrets, never in the app or in Git.

## 6. Non-functional requirements

Every platform must behave like the Android app people already trust: same numbers, same safety rules, same privacy.

| ID      | Area          | Requirement                                                                                                         | Priority |
| ------- | ------------- | ------------------------------------------------------------------------------------------------------------------- | -------- |
| NFR-8.1 | Consistency   | The same account shows identical targets, totals and summaries on Android, iOS, web and desktop.                    | Must     |
| NFR-8.2 | Code sharing  | At least 90% of app code is shared; platform-specific code lives in clearly marked files.                           | Should   |
| NFR-8.3 | Safety        | The Phase 4 evaluation set and every safety rule behave the same on every platform (the logic is in the backend).   | Must     |
| NFR-8.4 | Web speed     | The web app’s first screen loads in under 3 seconds on 4G.                                                          | Must     |
| NFR-8.5 | Accessibility | iOS VoiceOver and web screen readers can use every screen; the web app passes a basic accessibility check.          | Must     |
| NFR-8.6 | Security      | On the web, sign-in tokens are stored the way Supabase recommends for browsers; no secret key is in any build.      | Must     |
| NFR-8.7 | Cost          | Only the US$99 Apple membership is added; web and desktop stay free unless a Windows signing certificate is bought. | Must     |
| NFR-8.8 | Layout        | Screens work from a 4.7-inch iPhone to a 27-inch desktop monitor, including Urdu right-to-left.                     | Must     |

## 7. Acceptance tests

Phase 8 is done when the iOS app is live on the App Store, the web app is live, and all 12 tests pass.

| Test  | Steps                                      | Expected result                                                   | Checks            |
| ----- | ------------------------------------------ | ----------------------------------------------------------------- | ----------------- |
| T8-1  | Sign in with Apple using “Hide My Email”   | Account created; the verification email reaches the relay address | FR-8.2            |
| T8-2  | Delete an account created with Apple       | All data deleted and the Apple link revoked                       | FR-8.3            |
| T8-3  | Log food on Android, then open iOS and web | Same entries and totals within 10 seconds of opening              | FR-8.12, NFR-8.1  |
| T8-4  | Run every Phase 0–7 acceptance test on iOS | All pass                                                          | FR-8.1            |
| T8-5  | Use the app in Urdu on iOS and web         | Right-to-left layout, nothing cut off                             | FR-8.1, NFR-8.8   |
| T8-6  | Install the web app from Chrome on Windows | Opens in its own window; sign-in works                            | FR-8.7, section 4 |
| T8-7  | Open the web app at 1,440 px width         | Two-column layouts                                                | FR-8.8            |
| T8-8  | Open Progress photos on the web            | The phone-only note is shown                                      | FR-8.11           |
| T8-9  | Go offline in the web app                  | Last data shown read-only; saving says a connection is needed     | FR-8.13           |
| T8-10 | Load the web app on 4G                     | First screen in under 3 seconds                                   | NFR-8.4           |
| T8-11 | Use VoiceOver on the iOS Home screen       | Every item is read in a sensible order                            | NFR-8.5           |
| T8-12 | Submit to App Store review                 | Approved, with no guideline 4.8 rejection                         | Section 3         |

## 8. Out of scope, open questions and sources

**Not in Phase 8**

| Feature                                             | Status                         |
| --------------------------------------------------- | ------------------------------ |
| Apple Watch app                                     | Not planned                    |
| Apple Health or Health Connect sync (steps, sleep)  | Later, as its own phase        |
| iPad-specific layouts beyond the wide-screen layout | Later                          |
| Linux desktop app                                   | Later; the web app works there |

**Open questions**

- [ ] Is there an iPhone available for testing, or who can lend one regularly?
- [ ] Is the US$99 yearly Apple fee worth it before there are enough iPhone users in Pakistan? The web app may cover them first.
- [ ] Should the Windows desktop app be signed (paid certificate), or ship unsigned with clear install instructions?
- [ ] Should the web app live on a custom domain, which costs money each year, or on the free Vercel address?

**Sources** (checked 28 Dec 2026)

- [Apple Developer Program: become a member](https://developer.apple.com/programs/enroll/)
- [Apple Account help: enrolment](https://developer.apple.com/support/enrollment/)
- [Apple Developer Forums: App Review on guideline 4.8](https://developer.apple.com/forums/thread/765145)
- [Expo: work without a Mac](https://docs.expo.dev/eas/simulators/how-to/work-without-a-mac/)
- [Expo: test an iOS app without a Mac or an iPhone](https://expo.dev/articles/testing-and-previewing/test-ios-app-without-mac)
- [Expo pricing](https://expo.dev/pricing)
