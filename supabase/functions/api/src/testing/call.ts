// Sends one request to the app in a test and returns the status and parsed JSON body.
import type { createApp } from '../app.ts';

type App = ReturnType<typeof createApp>;

export async function call(
  app: App,
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
  // Tests read many different response shapes; `any` keeps them short. Never used outside tests.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<{ status: number; body: any }> {
  const headers: Record<string, string> = {};
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await app.request(`/api${path}`, {
    method,
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  return { status: res.status, body: await res.json() };
}
