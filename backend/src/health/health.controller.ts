import { Controller, Get, Inject } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { DatabaseService } from '../database/database.service.js';

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig, private readonly database: DatabaseService) {}

  @Get()
  get() {
    this.database.db.prepare('SELECT 1').get();
    return {
      ok: true,
      service: 'autispeak-api',
      ai: Boolean(this.config.foundryProjectEndpoint),
      speech: Boolean(this.config.speechRegion && this.config.speechResourceId),
      limits: { aiPerDevicePerDay: this.config.dailyAiLimitPerDevice, ttsPerDevicePerDay: this.config.dailyTtsLimitPerDevice },
    };
  }
}
