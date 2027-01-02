// Public settings read from apps/mobile/.env. Expo copies EXPO_PUBLIC_* values into the app when
// it is built, so they must be read exactly like this (process.env.EXPO_PUBLIC_NAME).
export const config = {
  /** The Hono backend, e.g. https://<project>.supabase.co/functions/v1/api */
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  /** The "Web client" ID from Google Cloud; empty until Google sign-in is set up (D-18). */
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  /** Where crash reports go (FR-6.15); empty: none are sent. */
  crashReportsUrl: process.env.EXPO_PUBLIC_SENTRY_DSN ?? '',
};
