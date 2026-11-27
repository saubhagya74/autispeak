import { Global, Module } from '@nestjs/common';
import { AiClient } from './ai.client.js';

@Global()
@Module({ providers: [AiClient], exports: [AiClient] })
export class AiModule {}
