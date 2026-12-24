// The last /me answer, kept on the phone so Home can show at once when the app opens (NFR-0.2,
// D-57). It holds health data, so it goes in the same encrypted storage as the sign-in and is
// deleted on sign-out. Losing it is harmless: the app then waits for the backend as usual.
import { meResponseSchema } from '@easyfit/shared';
import type { MeResponse } from '@easyfit/shared';
import { secureStorage } from './secure-storage';

const KEY = 'easyfit.me';

// Saves and deletes run one after another, so a sign-out can't be undone by a slower save.
let queue: Promise<void> = Promise.resolve();

function enqueue(job: () => Promise<void>): Promise<void> {
  queue = queue.then(job).catch(() => undefined);
  return queue;
}

export function saveMe(userId: string, me: MeResponse): Promise<void> {
  return enqueue(() => secureStorage.setItem(KEY, JSON.stringify({ userId, me })));
}

export function forgetSavedMe(): Promise<void> {
  return enqueue(() => secureStorage.removeItem(KEY));
}

/** The saved answer, or null if there is none, it is another user's, or it can't be read. */
export async function readSavedMe(userId: string): Promise<MeResponse | null> {
  try {
    const raw = await secureStorage.getItem(KEY);
    if (raw === null) return null;
    const saved = JSON.parse(raw) as { userId?: unknown; me?: unknown };
    if (saved.userId !== userId) return null;
    return meResponseSchema.parse(saved.me);
  } catch {
    return null;
  }
}
