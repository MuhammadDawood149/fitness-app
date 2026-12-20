// Where email links (confirm sign-up, reset password) send the user back to (D-38, D-41).
// In a real build this is "easyfit://auth-callback"; in Expo Go it is an exp:// address.
// Both are on the Supabase redirect allow-list in supabase/config.jsonc.
import * as Linking from 'expo-linking';

export function authRedirectUrl(): string {
  return Linking.createURL('auth-callback');
}
