import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { DatabaseService } from '../database/database.service.js';

export type QuotaKind = 'ai' | 'tts';
export interface QuotaState {
  used: number;
  limit: number;
}

const GLOBAL = '__global__';

/** Per-device and global daily limits so AI/Speech cost can never run away. */
@Injectable()
export class QuotaService {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig, private readonly database: DatabaseService) {}

  private today() {
    return new Date().toISOString().slice(0, 10);
  }

  private limitFor(kind: QuotaKind) {
    return kind === 'ai' ? this.config.dailyAiLimitPerDevice : this.config.dailyTtsLimitPerDevice;
  }

  get(deviceId: string, kind: QuotaKind): QuotaState {
    const row = this.database.db.prepare('SELECT count FROM usage WHERE scope = ? AND day = ? AND kind = ?').get(deviceId, this.today(), kind) as { count: number } | undefined;
    return { used: row?.count ?? 0, limit: this.limitFor(kind) };
  }

  /** Atomically consumes one unit or throws 429. */
  consume(deviceId: string, kind: QuotaKind): QuotaState {
    const day = this.today();
    const limit = this.limitFor(kind);
    const db = this.database.db;
    const tx = db.transaction(() => {
      const current = this.get(deviceId, kind);
      if (current.used >= limit) return { ok: false, state: current };
      if (kind === 'ai') {
        const g = db.prepare('SELECT count FROM usage WHERE scope = ? AND day = ? AND kind = ?').get(GLOBAL, day, kind) as { count: number } | undefined;
        if ((g?.count ?? 0) >= this.config.dailyAiLimitGlobal) return { ok: false, state: current };
        db.prepare('INSERT INTO usage (scope, day, kind, count) VALUES (?, ?, ?, 1) ON CONFLICT(scope, day, kind) DO UPDATE SET count = count + 1').run(GLOBAL, day, kind);
      }
      db.prepare('INSERT INTO usage (scope, day, kind, count) VALUES (?, ?, ?, 1) ON CONFLICT(scope, day, kind) DO UPDATE SET count = count + 1').run(deviceId, day, kind);
      return { ok: true, state: { used: current.used + 1, limit } };
    });
    const result = tx();
    if (!result.ok) {
      throw new HttpException({ message: 'Daily limit reached. Simple sentences still work.', quota: result.state }, HttpStatus.TOO_MANY_REQUESTS);
    }
    return result.state;
  }
}
