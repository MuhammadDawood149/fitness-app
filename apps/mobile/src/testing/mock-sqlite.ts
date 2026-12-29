// Stands in for expo-sqlite in tests: Node's own SQLite, so the real SQL runs. It can't encrypt,
// so it only says whether encryption is there. Use it with
// jest.mock('expo-sqlite', () => jest.requireActual('@/testing/mock-sqlite')).
type Statement = {
  run(...values: unknown[]): void;
  get(...values: unknown[]): unknown;
  all(...values: unknown[]): unknown[];
};
type Database = { exec(sql: string): void; prepare(sql: string): Statement; close(): void };
const { DatabaseSync } = jest.requireActual<{ DatabaseSync: new (path: string) => Database }>(
  'node:sqlite',
);

/** What the phone has: a cipher, and maybe a file that was made with another key. */
export const phone = { cipher: '4.10.0', wrongKey: false, sql: [] as string[] };
export const deleteDatabaseAsync = jest.fn(async () => void (phone.wrongKey = false));

export async function openDatabaseAsync() {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => {
      phone.sql.push(sql);
      if (sql.includes('CREATE') && phone.wrongKey) throw new Error('file is not a database');
      db.exec(sql);
    },
    getFirstAsync: async (sql: string, ...values: unknown[]) =>
      sql === 'PRAGMA cipher_version'
        ? phone.cipher && { cipher_version: phone.cipher }
        : (db.prepare(sql).get(...values) ?? null),
    getAllAsync: async (sql: string, ...values: unknown[]) => db.prepare(sql).all(...values),
    runAsync: async (sql: string, ...values: unknown[]) => db.prepare(sql).run(...values),
    closeAsync: async () => db.close(),
  };
}
