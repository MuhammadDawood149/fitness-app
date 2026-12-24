// Where email links (confirm sign-up, reset password) send the user back to (D-38, D-41).
// In a real build this is "easyfit://auth-callback"; in Expo Go it is an exp:// address.
// Both are on the Supabase redirect allow-list in supabase/config.jsonc. Supabase refuses a raw
// IP address, so Expo Go must be started with a nip.io name to test email links (D-54).
import * as Linking from 'expo-linking';

export function authRedirectUrl(): string {
  return Linking.createURL('auth-callback');
}
