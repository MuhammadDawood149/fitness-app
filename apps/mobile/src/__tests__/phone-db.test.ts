// The encrypted database on the phone (P1-D-20): never without encryption.
import type * as PhoneDb from '@/lib/phone-db';
import type * as MockSqlite from '@/testing/mock-sqlite';

jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite'));
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn((k: string) => Promise.resolve(store.get(k) ?? null)),
    setItemAsync: jest.fn((k: string, v: string) => Promise.resolve(void store.set(k, v))),
  };
});

let phoneDb: typeof PhoneDb.phoneDb;
let sqlite: typeof MockSqlite;
let secureStore: { setItemAsync: jest.Mock };

beforeEach(() => {
  jest.resetModules(); // as if the app was just started
  sqlite = jest.requireMock('expo-sqlite');
  secureStore = jest.requireMock('expo-secure-store');
  phoneDb = jest.requireActual<typeof PhoneDb>('@/lib/phone-db').phoneDb;
});

it('opens with a random 256-bit key that is kept in SecureStore', async () => {
  expect(await phoneDb()).not.toBeNull();
  const [name, key] = secureStore.setItemAsync.mock.calls[0];
  expect(name).toBe('easyfit.db-key');
  expect(key).toMatch(/^[0-9a-f]{64}$/);
  expect(sqlite.phone.sql[0]).toBe(`PRAGMA key = "x'${key}'"`); // before anything else
});

it('refuses to save anything when the build has no encryption', async () => {
  sqlite.phone.cipher = '';
  expect(await phoneDb()).toBeNull();
  expect(sqlite.phone.sql).toEqual([]);
});

it('starts with an empty database when the file has another key', async () => {
  sqlite.phone.wrongKey = true;
  expect(await phoneDb()).not.toBeNull();
  expect(sqlite.deleteDatabaseAsync).toHaveBeenCalledTimes(1);
});

it('does not delete the file because of another problem', async () => {
  secureStore.setItemAsync.mockRejectedValue(new Error('busy'));
  expect(await phoneDb()).toBeNull();
  expect(sqlite.deleteDatabaseAsync).not.toHaveBeenCalled();
});
