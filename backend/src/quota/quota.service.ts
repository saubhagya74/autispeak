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

  async get(deviceId: string, kind: QuotaKind): Promise<QuotaState> {
    const row = (await this.database.query<{ count: number | string }>(
      'SELECT count FROM usage WHERE scope = ? AND day = ? AND kind = ?',
      [deviceId, this.today(), kind],
    )).rows[0];
    return { used: Number(row?.count ?? 0), limit: this.limitFor(kind) };
  }

  /** Atomically consumes one unit or throws 429. */
  async consume(deviceId: string, kind: QuotaKind): Promise<QuotaState> {
    const day = this.today();
    const limit = this.limitFor(kind);
    const result = await this.database.transaction(async (db) => {
      if (this.database.isPostgres) await db.query('SELECT pg_advisory_xact_lock(?)', [682194722]);
      const readCount = async (scope: string) => {
        const row = (await db.query<{ count: number | string }>(
          'SELECT count FROM usage WHERE scope = ? AND day = ? AND kind = ?',
          [scope, day, kind],
        )).rows[0];
        return Number(row?.count ?? 0);
      };
      const current = { used: await readCount(deviceId), limit };
      if (current.used >= limit) return { ok: false, state: current };
      if (kind === 'ai') {
        if ((await readCount(GLOBAL)) >= this.config.dailyAiLimitGlobal) return { ok: false, state: current };
        await db.query(
          'INSERT INTO usage (scope, day, kind, count) VALUES (?, ?, ?, 1) ON CONFLICT(scope, day, kind) DO UPDATE SET count = usage.count + excluded.count',
          [GLOBAL, day, kind],
        );
      }
      await db.query(
        'INSERT INTO usage (scope, day, kind, count) VALUES (?, ?, ?, 1) ON CONFLICT(scope, day, kind) DO UPDATE SET count = usage.count + excluded.count',
        [deviceId, day, kind],
      );
      return { ok: true, state: { used: current.used + 1, limit } };
    });
    if (!result.ok) {
      throw new HttpException({ message: 'Daily limit reached. Simple sentences still work.', quota: result.state }, HttpStatus.TOO_MANY_REQUESTS);
    }
    return result.state;
  }
}
