# apps/mobile

The EasyFit Android app (React Native, Expo SDK 58, Expo Router, i18next).

## Run it on your phone (Expo Go)

1. Install **Expo Go** from the Play Store.
2. Create `apps/mobile/.env` with the mobile block from the root `.env.example`, filled in with
   the dev project's URL and public (anon) key. Never commit this file.
3. From the repo root, run `npm run start --workspace=apps/mobile`, then scan the QR code with
   Expo Go. Your phone and laptop must be on the same Wi-Fi.
4. For email links (confirm sign-up, reset password), start it with a name instead (D-54). Under
   the QR code, Expo prints `Metro: exp://<IP>:8081`. Stop it (Ctrl+C) and, in `apps/mobile`,
   start it again with that IP plus `.nip.io`, for example in PowerShell:

   ```powershell
   $env:REACT_NATIVE_PACKAGER_HOSTNAME = '10.100.21.188.nip.io'; npx expo start
   ```

   Then open the email **on the phone**. Opened on a computer, the link still confirms the
   email; tap "I've confirmed my email" in the app to carry on.

Email sign-up, sign-in and password reset all work in Expo Go. Google sign-in needs the EasyFit
development build instead (D-18); until then its button explains that.

Offline use (saved days and foods waiting to be sent) needs a build too, because Expo Go can't encrypt
the database on the phone (P1-D-20). Without it, the app works with internet only.

Supabase's free email service sends only a few emails per hour (D-17), so test sign-ups sparingly.

## Run it with Google sign-in (development build)

1. Install the latest development build from the project's Builds page on expo.dev. Make a new one
   only when a native package or `app.json` changes: in `apps/mobile`, run
   `npx eas-cli@latest build --profile development --platform android`.
2. In `apps/mobile`, run `npx expo start --dev-client` and scan the QR code. The `.nip.io` name
   above works here too.

Google sign-in needs the two Google OAuth clients described in D-55.

## Standalone build (no laptop needed)

In `apps/mobile`, run `npx eas-cli@latest build --profile preview --platform android`. This is the
app as users get it, so use it to time the start (T-14, NFR-0.2). It can't read `.env`; its public
settings are stored on Expo. After changing `.env`, run
`npx eas-cli@latest env:push --environment preview --path .env` before building (D-56).

It replaces the development build on the phone, because both are the same app to Android.

## Folders

| Folder           | Holds                                                                  |
| ---------------- | ---------------------------------------------------------------------- |
| `src/app`        | Screens. Each file is a route (Expo Router); only screens belong here. |
| `src/auth`       | Sign-in state (`AuthProvider`) and Google sign-in                      |
| `src/components` | Shared pieces: button, text field, checkbox, message box, screen frame |
| `src/food`       | The food diary: its parts, data and offline use                        |
| `src/lib`        | Supabase client, secure session storage, error messages, checks        |
| `src/i18n`       | Translations. All screen text comes from `en.json` (FR-0.25, NFR-0.8)  |
| `src/__tests__`  | Jest tests, which run the real screens with a fake Supabase            |
| `src/testing`    | The fake Supabase and the helper that starts the app in a test         |

## Rules

- No text typed directly in a screen: add a key to `src/i18n/en.json` and use `t('...')`.
  ESLint fails the build otherwise.
- `t()` keys are type-checked: a misspelt key fails `npm run typecheck`.
