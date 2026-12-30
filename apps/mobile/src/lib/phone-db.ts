// The encrypted database on the phone (P1-D-20). It holds what the user ate, so nothing is ever
// saved without encryption: in Expo Go, or in a build without SQLCipher, there is no database and
// the app works from the internet only.
//
// The database's key is random, made on this phone, and kept in SecureStore.
import { requireOptionalNativeModule, uuid } from 'expo';
import * as SecureStore from 'expo-secure-store';
import type * as SQLiteModule from 'expo-sqlite';

const FILE = 'easyfit.db';
const KEY_NAME = 'easyfit.db-key';

const TABLES = `
  CREATE TABLE IF NOT EXISTS saved (
    user_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (user_id, key)
  );
  CREATE TABLE IF NOT EXISTS waiting (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS changes (
    user_id TEXT NOT NULL,
    id TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (user_id, id)
  );
  CREATE TABLE IF NOT EXISTS workouts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    value TEXT NOT NULL
  );
`;

async function readOrMakeKey(): Promise<string> {
  const saved = await SecureStore.getItemAsync(KEY_NAME);
  if (saved !== null) return saved;
  // Two random ids are the 64 hex digits of a 256-bit key.
  const key = `${uuid.v4()}${uuid.v4()}`.replaceAll('-', '');
  await SecureStore.setItemAsync(KEY_NAME, key);
  return key;
}

async function open(mayStartAgain = true): Promise<SQLiteModule.SQLiteDatabase | null> {
  // A build made before this package was added doesn't have it, and loading it would crash the app.
  if (!requireOptionalNativeModule('ExpoSQLite')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const SQLite = require('expo-sqlite') as typeof SQLiteModule;
  const db = await SQLite.openDatabaseAsync(FILE);
  const cipher = await db.getFirstAsync<{ cipher_version?: string }>('PRAGMA cipher_version');
  if (!cipher?.cipher_version) {
    await db.closeAsync();
    return null;
  }
  try {
    await db.execAsync(`PRAGMA key = "x'${await readOrMakeKey()}'"`);
    await db.execAsync(TABLES);
    return db;
  } catch (error) {
    await db.closeAsync();
    // The key and the file don't belong together, e.g. after moving to a new phone. The file can
    // never be read again, so start with an empty one. Any other problem leaves the file alone.
    if (!mayStartAgain || !String(error).includes('not a database')) throw error;
    await SQLite.deleteDatabaseAsync(FILE);
    return open(false);
  }
}

let opened: Promise<SQLiteModule.SQLiteDatabase | null> | null = null;

/** The database, or null if this phone or build can't encrypt it. */
export function phoneDb(): Promise<SQLiteModule.SQLiteDatabase | null> {
  opened ??= open().catch(() => null);
  return opened;
}
