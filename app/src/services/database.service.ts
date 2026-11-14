import * as SQLite from 'expo-sqlite';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Opens (once) and migrates the on-device database — the source of truth when offline. */
export function db(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const database = await SQLite.openDatabaseAsync('autispeak.db');
      await database.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS kv (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS custom_cards (
          id TEXT PRIMARY KEY NOT NULL,
          label TEXT NOT NULL,
          category TEXT NOT NULL,
          photo_uri TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS phrases (
          id TEXT PRIMARY KEY NOT NULL,
          remote_id TEXT,
          text TEXT NOT NULL,
          language TEXT NOT NULL,
          created_at TEXT NOT NULL,
          synced INTEGER NOT NULL DEFAULT 0,
          deleted INTEGER NOT NULL DEFAULT 0
        );
      `);
      return database;
    })();
  }
  return dbPromise;
}

export const databaseService = {
  async getValue<T>(key: string): Promise<T | null> {
    const row = await (await db()).getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
    if (!row) return null;
    try {
      return JSON.parse(row.value) as T;
    } catch {
      return null;
    }
  },

  async setValue(key: string, value: unknown) {
    await (await db()).runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, JSON.stringify(value));
  },

  async removeValue(key: string) {
    await (await db()).runAsync('DELETE FROM kv WHERE key = ?', key);
  },

  /** Removes every row from every table ("Delete all my data"). */
  async wipe() {
    await (await db()).execAsync('DELETE FROM kv; DELETE FROM custom_cards; DELETE FROM phrases;');
  },
};

/** Small, dependency-free unique id for local rows. */
export function localId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
