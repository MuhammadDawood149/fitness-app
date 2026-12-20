// Where the Supabase session is kept on the phone (FR-0.4, NFR-0.4, D-16).
//
// Expo SecureStore encrypts each value with the Android Keystore, but one value should stay under
// about 2 KB, and a Supabase session is bigger than that. So a long value is cut into chunks:
//   "<key>.count" = how many chunks, "<key>.0", "<key>.1", ... = the pieces.
// Nothing is ever written to plain (unencrypted) storage.
import * as SecureStore from 'expo-secure-store';

export const CHUNK_SIZE = 1800;

const countKey = (key: string) => `${key}.count`;
const chunkKey = (key: string, index: number) => `${key}.${index}`;

async function readCount(key: string): Promise<number> {
  const raw = await SecureStore.getItemAsync(countKey(key));
  const count = raw === null ? 0 : Number(raw);
  return Number.isInteger(count) && count > 0 ? count : 0;
}

async function removeChunks(key: string, from: number, to: number): Promise<void> {
  for (let i = from; i < to; i++) {
    await SecureStore.deleteItemAsync(chunkKey(key, i));
  }
}

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = await readCount(key);
    if (count === 0) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(chunkKey(key, i));
      // A missing piece means the value is damaged: treat it as signed out rather than crash.
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    const oldCount = await readCount(key);
    const newCount = Math.max(1, Math.ceil(value.length / CHUNK_SIZE));
    for (let i = 0; i < newCount; i++) {
      await SecureStore.setItemAsync(
        chunkKey(key, i),
        value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
      );
    }
    await SecureStore.setItemAsync(countKey(key), String(newCount));
    // A shorter value than before leaves old pieces behind: delete them.
    await removeChunks(key, newCount, oldCount);
  },

  async removeItem(key: string): Promise<void> {
    const count = await readCount(key);
    await SecureStore.deleteItemAsync(countKey(key));
    await removeChunks(key, 0, count);
  },
};
