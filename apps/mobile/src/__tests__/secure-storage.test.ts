// The session is kept in encrypted storage, cut into pieces (FR-0.4, NFR-0.4, D-16).
import * as SecureStore from 'expo-secure-store';
import { CHUNK_SIZE, secureStorage } from '@/lib/secure-storage';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItemAsync: jest.fn((k: string) => Promise.resolve(store.get(k) ?? null)),
    setItemAsync: jest.fn((k: string, v: string) => {
      store.set(k, v);
      return Promise.resolve();
    }),
    deleteItemAsync: jest.fn((k: string) => {
      store.delete(k);
      return Promise.resolve();
    }),
  };
});

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const KEY = 'sb-project-auth-token';

beforeEach(() => store.clear());

describe('secureStorage', () => {
  it('gives back exactly what was saved, even when it is much bigger than one piece', async () => {
    const session = JSON.stringify({ access_token: 'a'.repeat(5000), user: { id: 'u1' } });
    await secureStorage.setItem(KEY, session);

    expect(await secureStorage.getItem(KEY)).toBe(session);
    expect(store.get(`${KEY}.count`)).toBe(String(Math.ceil(session.length / CHUNK_SIZE)));
  });

  it('keeps every piece under the size SecureStore handles well', async () => {
    await secureStorage.setItem(KEY, 'x'.repeat(CHUNK_SIZE * 3 + 7));
    for (const [key, value] of store) {
      if (key !== `${KEY}.count`) expect(value.length).toBeLessThanOrEqual(CHUNK_SIZE);
    }
  });

  it('stores a short value in one piece', async () => {
    await secureStorage.setItem(KEY, 'short');
    expect(store.get(`${KEY}.count`)).toBe('1');
    expect(await secureStorage.getItem(KEY)).toBe('short');
  });

  it('removes leftover pieces when a shorter value replaces a longer one', async () => {
    await secureStorage.setItem(KEY, 'x'.repeat(CHUNK_SIZE * 4));
    await secureStorage.setItem(KEY, 'short');
    expect(await secureStorage.getItem(KEY)).toBe('short');
    expect([...store.keys()].sort()).toEqual([`${KEY}.0`, `${KEY}.count`]);
  });

  it('returns null when nothing was saved', async () => {
    expect(await secureStorage.getItem(KEY)).toBeNull();
  });

  it('returns null instead of a broken value when a piece is missing', async () => {
    await secureStorage.setItem(KEY, 'x'.repeat(CHUNK_SIZE * 2));
    store.delete(`${KEY}.1`);
    expect(await secureStorage.getItem(KEY)).toBeNull();
  });

  it('removes every piece on sign-out', async () => {
    await secureStorage.setItem(KEY, 'x'.repeat(CHUNK_SIZE * 3));
    await secureStorage.removeItem(KEY);
    expect(store.size).toBe(0);
    expect(await secureStorage.getItem(KEY)).toBeNull();
  });
});
