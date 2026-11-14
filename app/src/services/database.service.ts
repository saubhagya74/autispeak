import * as SQLite from 'expo-sqlite';

import { createLogger } from '../core/logger';

const log = createLogger('db');

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Opens (once) and migrates the on-device database — the source of truth when offline. */
export function db(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const started = Date.now();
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
      log.info('database opened and migrated', { ms: Date.now() - started });
      return database;
    })().catch((error) => {
      log.error('database open/migration failed', error);
      // Let the next call try again instead of caching the failure forever.
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

export const databaseService = {
  async getValue<T>(key: string): Promise<T | null> {
    const row = await (await db()).getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
    if (!row) return null;
    try {
      return JSON.parse(row.value) as T;
    } catch (error) {
      log.warn('corrupt kv value ignored', { key, error });
      return null;
    }
  },

  async setValue(key: string, value: unknown) {
    const json = JSON.stringify(value);
    await (await db()).runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, json);
    log.debug('kv write', { key, bytes: json.length });
  },

  async removeValue(key: string) {
    await (await db()).runAsync('DELETE FROM kv WHERE key = ?', key);
    log.debug('kv remove', { key });
  },

  /** Removes every row from every table ("Delete all my data"). */
  async wipe() {
    log.warn('wiping all local data');
    await (await db()).execAsync('DELETE FROM kv; DELETE FROM custom_cards; DELETE FROM phrases;');
    log.info('local data wiped');
  },
};

/** Small, dependency-free unique id for local rows. */
export function localId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
