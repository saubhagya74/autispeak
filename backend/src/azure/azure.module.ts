import { Global, Module } from '@nestjs/common';
import { AzureTokenService } from './azure-token.service.js';

@Global()
@Module({ providers: [AzureTokenService], exports: [AzureTokenService] })
export class AzureModule {}
