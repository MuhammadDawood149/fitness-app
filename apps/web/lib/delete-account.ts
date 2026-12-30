// Asks the backend to delete the signed-in account: the same route as the app uses (FR-6.14).
export const CONFIRM_WORD = 'DELETE';

export async function deleteAccount(supabaseUrl: string, token: string): Promise<boolean> {
  const response = await fetch(`${supabaseUrl}/functions/v1/api/account`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirm: CONFIRM_WORD }),
  });
  return response.ok;
}
