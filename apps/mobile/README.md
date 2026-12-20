# apps/mobile

The EasyFit Android app (React Native, Expo SDK 58, Expo Router, i18next).

## Run it on your phone (Expo Go)

1. Install **Expo Go** from the Play Store.
2. Create `apps/mobile/.env` with the mobile block from the root `.env.example`, filled in with
   the dev project's URL and public (anon) key. Never commit this file.
3. From the repo root, run `npm run start --workspace=apps/mobile`, then scan the QR code with
   Expo Go. Your phone and laptop must be on the same Wi-Fi.

Email sign-up, sign-in and password reset all work in Expo Go. Google sign-in needs the EasyFit
development build instead (D-18); until then its button explains that.

Supabase's free email service sends only a few emails per hour (D-17), so test sign-ups sparingly.

## Folders

| Folder           | Holds                                                                  |
| ---------------- | ---------------------------------------------------------------------- |
| `src/app`        | Screens. Each file is a route (Expo Router); only screens belong here. |
| `src/auth`       | Sign-in state (`AuthProvider`) and Google sign-in                      |
| `src/components` | Shared pieces: button, text field, checkbox, message box, screen frame |
| `src/lib`        | Supabase client, secure session storage, error messages, checks        |
| `src/i18n`       | Translations. All screen text comes from `en.json` (FR-0.25, NFR-0.8)  |
| `src/__tests__`  | Jest tests, which run the real screens with a fake Supabase            |
| `src/testing`    | The fake Supabase and the helper that starts the app in a test         |

## Rules

- No text typed directly in a screen: add a key to `src/i18n/en.json` and use `t('...')`.
  ESLint fails the build otherwise.
- `t()` keys are type-checked: a misspelt key fails `npm run typecheck`.
