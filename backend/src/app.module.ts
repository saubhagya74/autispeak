import { DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_CONFIG, type AppConfig } from './config/config.js';
import { AuthModule } from './auth/auth.module.js';
import { AzureModule } from './azure/azure.module.js';
import { DatabaseModule } from './database/database.module.js';
import { GuardianController } from './guardian/guardian.controller.js';
import { HealthController } from './health/health.controller.js';
import { MeController } from './me/me.controller.js';
import { MessagesModule } from './messages/messages.module.js';
import { PhrasesController } from './phrases/phrases.controller.js';
import { ProfileController } from './profile/profile.controller.js';
import { QuotaModule } from './quota/quota.module.js';
import { TelemetryModule } from './telemetry/telemetry.module.js';
import { TtsModule } from './tts/tts.module.js';

@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [
        ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 60 }]),
        TelemetryModule,
        DatabaseModule,
        AzureModule,
        QuotaModule,
        AuthModule,
        MessagesModule,
        TtsModule,
      ],
      controllers: [HealthController, ProfileController, PhrasesController, GuardianController, MeController],
      providers: [{ provide: APP_CONFIG, useValue: config }, { provide: APP_GUARD, useClass: ThrottlerGuard }],
      exports: [APP_CONFIG],
    };
  }
}
