import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import Database from 'better-sqlite3';
import { APP_CONFIG, type AppConfig } from '../config/config.js';

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS devices (
     id TEXT PRIMARY KEY,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE IF NOT EXISTS profiles (
     device_id TEXT PRIMARY KEY REFERENCES devices(id) ON DELETE CASCADE,
     data TEXT NOT NULL,
     updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE IF NOT EXISTS phrases (
     id TEXT PRIMARY KEY,
     device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
     text TEXT NOT NULL,
     language TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX IF NOT EXISTS phrases_device ON phrases(device_id);
   CREATE TABLE IF NOT EXISTS usage (
     scope TEXT NOT NULL,
     day TEXT NOT NULL,
     kind TEXT NOT NULL,
     count INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (scope, day, kind)
   );
   CREATE TABLE IF NOT EXISTS guardian_links (
     device_id TEXT PRIMARY KEY REFERENCES devices(id) ON DELETE CASCADE,
     code TEXT NOT NULL UNIQUE,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE IF NOT EXISTS guardian_updates (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
     text TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX IF NOT EXISTS guardian_updates_device ON guardian_updates(device_id);`,
  // 2: monthly AI/TTS spend for the budget cap (BudgetService).
  `CREATE TABLE IF NOT EXISTS spend (
     month TEXT PRIMARY KEY,
     micro_usd INTEGER NOT NULL DEFAULT 0,
     ai_calls INTEGER NOT NULL DEFAULT 0,
     tts_calls INTEGER NOT NULL DEFAULT 0
   );`,
];

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly db: Database.Database;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.db = new Database(config.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.migrate();
  }

  private migrate() {
    const version = this.db.pragma('user_version', { simple: true }) as number;
    for (let i = version; i < MIGRATIONS.length; i++) {
      this.db.transaction(() => {
        this.db.exec(MIGRATIONS[i]);
        this.db.pragma(`user_version = ${i + 1}`);
      })();
    }
  }

  /** Removes old guardian updates and usage counters (privacy: keep data minimal). */
  prune() {
    this.db.prepare(`DELETE FROM guardian_updates WHERE created_at < datetime('now','-7 days')`).run();
    this.db.prepare(`DELETE FROM usage WHERE day < date('now','-30 days')`).run();
    this.db.prepare(`DELETE FROM spend WHERE month < strftime('%Y-%m', 'now', '-13 months')`).run();
  }

  onModuleDestroy() {
    this.db.close();
  }
}
