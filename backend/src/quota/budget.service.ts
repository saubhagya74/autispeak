import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { DatabaseService } from '../database/database.service.js';

export interface BudgetState {
  month: string;
  limitUsd: number;
  spentUsd: number;
  aiCalls: number;
  ttsCalls: number;
  exhausted: boolean;
}

/**
 * Monthly money cap (MONTHLY_BUDGET_USD, default $10). Every AI and TTS call adds its estimated
 * cost; once the month's spend reaches the cap, AI falls back to template sentences and TTS to the
 * phone voice until the next calendar month (UTC). Also set the same hard limit at your provider.
 */
@Injectable()
export class BudgetService {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig, private readonly database: DatabaseService) {}

  private month() {
    return new Date().toISOString().slice(0, 7);
  }

  async get(): Promise<BudgetState> {
    const month = this.month();
    const row = (await this.database.query<{ micro_usd: number | string; ai_calls: number; tts_calls: number }>(
      'SELECT micro_usd, ai_calls, tts_calls FROM spend WHERE month = ?',
      [month],
    )).rows[0];
    const spentUsd = Number(row?.micro_usd ?? 0) / 1e6;
    const limitUsd = this.config.monthlyBudgetUsd;
    return { month, limitUsd, spentUsd: Math.round(spentUsd * 10000) / 10000, aiCalls: row?.ai_calls ?? 0, ttsCalls: row?.tts_calls ?? 0, exhausted: limitUsd > 0 && spentUsd >= limitUsd };
  }

  aiCost(inputTokens: number, outputTokens: number) {
    return (inputTokens * this.config.aiPriceInputPerMillion + outputTokens * this.config.aiPriceOutputPerMillion) / 1e6;
  }

  ttsCost(chars: number) {
    return (chars / 1000) * this.config.ttsPricePerThousandChars;
  }

  async record(kind: 'ai' | 'tts', usd: number) {
    const micro = Math.max(0, Math.round(usd * 1e6));
    await this.database.query(
      `INSERT INTO spend (month, micro_usd, ai_calls, tts_calls) VALUES (?, ?, ?, ?)
       ON CONFLICT(month) DO UPDATE SET micro_usd = spend.micro_usd + excluded.micro_usd, ai_calls = spend.ai_calls + excluded.ai_calls, tts_calls = spend.tts_calls + excluded.tts_calls`,
      [this.month(), micro, kind === 'ai' ? 1 : 0, kind === 'tts' ? 1 : 0],
    );
  }
}
