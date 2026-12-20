// Quick checks before anything is sent to Supabase, so the user sees the problem at once.
// Supabase checks again on the server.

export const MIN_PASSWORD_LENGTH = 8; // D-40; the same minimum is set in supabase/config.jsonc

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}
