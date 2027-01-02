# How EasyFit goes live

The steps only the owner can do, in order. Never send a password or secret key to anyone, and never put one in a file of this repo.

## 1. Free accounts

1. **Supabase:** make a second project called `easyfit-prod` (the free plan allows two). Save the database password in a password manager. Send Claude only the project's short name from its address, such as `abcdefghijkl`.
2. **Sentry** (crash reports): make a free account and a React Native project. Copy the DSN.
3. **Brevo** (emails): make a free account and confirm your own address as the sender.
4. **Vercel** (website): sign in with GitHub, import this repository, and choose `apps/web` as the root folder.

## 2. Settings

| Where                                     | Name                                                                                                                                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub → Settings → Variables             | `PRODUCTION_PROJECT`: the short name of the production project                                                                                                                         |
| GitHub → Settings → Secrets               | `SUPABASE_ACCESS_TOKEN`, `PRODUCTION_DB_PASSWORD`                                                                                                                                      |
| Expo → Environment variables → production | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_SENTRY_DSN`                                       |
| Supabase production → Auth → Email → SMTP | The server, name and password that Brevo shows                                                                                                                                         |
| Supabase production → Auth → URL settings | Site URL: the website. Redirect URL: `easyfit://**`, and the website's `/delete-account`                                                                                               |
| Supabase production → Auth → Google       | The same web client ID and secret as the test project                                                                                                                                  |
| Google Cloud → OAuth                      | The address `https://<production>.supabase.co/auth/v1/callback`, and an Android client for `com.easyfitapp.mobile` with the SHA-1 that Play Console shows under App integrity (FR-6.7) |
| Vercel → Environment variables            | The names in `apps/web/.env.example`                                                                                                                                                   |

Claude writes the project's short name into `apps/mobile/backends.json`. Until then a production build stops on purpose.

## 3. Google Play

1. Look for the final name on Google Play. Several apps are already called EasyFit.
2. Make a Play Console account (US$25 once, with ID).
3. Fill in the listing and the forms from `store-listing.md` and `play-forms.md`.
4. Upload the production build to the **internal test** and try it on your own phone.
5. Start the **closed test** with at least 15 testers. At least 12 must stay in for 14 days in a row. They join with the Play link, not with an APK.
6. Apply for production access and say what the testers found and what was fixed.
7. Release to 20% of users first, then to everyone.

## 4. If a release is bad

1. In Play Console, stop the rollout. Phones that don't have it yet won't get it.
2. Fix it, raise `version` in `apps/mobile/app.json`, and release again.
3. If old versions can't work any more, set the Edge Function's secret `MINIMUM_APP_VERSION`. The app then asks to update. `MAINTENANCE=on` shows a notice instead.
