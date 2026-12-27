/** Throws if Supabase reported an error, so the route answers 500 instead of carrying on. */
export function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(`Database error: ${result.error.message}`);
  return result.data;
}
