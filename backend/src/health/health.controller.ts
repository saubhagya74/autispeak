import { Controller, Get, Inject } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { AiClient } from '../ai/ai.client.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { DatabaseService } from '../database/database.service.js';
import { BudgetService } from '../quota/budget.service.js';
import { TtsService } from '../tts/tts.service.js';

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly database: DatabaseService,
    private readonly ai: AiClient,
    private readonly tts: TtsService,
    private readonly budget: BudgetService,
  ) {}

  @Get()
  async get() {
    await this.database.query('SELECT 1');
    const budget = await this.budget.get();
    return {
      ok: true,
      service: 'autispeak-api',
      ai: this.ai.enabled,
      model: this.ai.enabled ? this.config.aiModel : null,
      speech: this.tts.enabled,
      budget: { month: budget.month, limitUsd: budget.limitUsd, spentUsd: budget.spentUsd, exhausted: budget.exhausted },
      limits: { aiPerDevicePerDay: this.config.dailyAiLimitPerDevice, ttsPerDevicePerDay: this.config.dailyTtsLimitPerDevice },
    };
  }
}
